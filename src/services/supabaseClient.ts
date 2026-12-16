import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseConfig } from '../types/demac';

const CONFIG_STORAGE_KEY = 'demac_ariztia_supabase_config_v1';

const SUPABASE_TABLES_SQL = `-- Esquema SQL para DEMAC – Mantenimiento Autónomo Ariztía
-- Base de datos compartida de acceso directo (sin Supabase Auth / sin login)
-- Ejecutar en Supabase SQL Editor

create table if not exists public.demac_areas (
  id text primary key,
  codigo text not null unique,
  nombre text not null,
  responsable_area text not null,
  descripcion text default '',
  activa boolean default true,
  creado_en timestamptz default now()
);

create table if not exists public.demac_equipos (
  id text primary key,
  codigo text not null unique,
  nombre text not null,
  area_id text references public.demac_areas(id) on delete cascade,
  linea text not null,
  criticidad text not null,
  estado text not null,
  creado_en timestamptz default now()
);

create table if not exists public.demac_tarjetas (
  id text primary key,
  codigo text not null unique,
  tipo text not null check (tipo in ('LDA', 'FDC')),
  fecha date not null,
  area text default '',
  linea text default '',
  equipo text default '',
  ubicacion text default '',
  area_id text,
  equipo_id text,
  lugar_dificil_acceso text default '',
  actividad_dificultad text default '',
  ubicacion_fuente text default '',
  tipo_contaminacion text default '',
  descripcion text not null,
  contramedida text default '',
  responsable text default '',
  fecha_compromiso date,
  estado text not null check (estado in ('Pendiente', 'En proceso', 'Solucionado')),
  observaciones text default '',
  foto_antes text,
  foto_despues text,
  fecha_cierre date,
  lila jsonb,
  epp jsonb,
  herramientas_materiales jsonb,
  ecrs jsonb,
  seguridad jsonb,
  es_prueba boolean not null default false,
  actualizado_en timestamptz default now()
);

-- Si la tabla demac_tarjetas ya existía, agregar las nuevas columnas sin perder datos:
alter table public.demac_tarjetas add column if not exists linea text default '';
alter table public.demac_tarjetas add column if not exists ubicacion text default '';
alter table public.demac_tarjetas add column if not exists fecha_compromiso date;
alter table public.demac_tarjetas add column if not exists lila jsonb;
alter table public.demac_tarjetas add column if not exists epp jsonb;
alter table public.demac_tarjetas add column if not exists herramientas_materiales jsonb;
alter table public.demac_tarjetas add column if not exists ecrs jsonb;
alter table public.demac_tarjetas add column if not exists seguridad jsonb;
alter table public.demac_tarjetas add column if not exists es_prueba boolean not null default false;

create table if not exists public.demac_mejoras (
  id text primary key,
  codigo text not null unique,
  titulo text not null,
  tarjeta_relacionada_id text,
  area_id text references public.demac_areas(id) on delete set null,
  equipo_id text references public.demac_equipos(id) on delete set null,
  descripcion_problema text not null,
  solucion_implementada text not null,
  ahorro_tiempo_min integer default 0,
  ahorro_costo_mensual numeric default 0,
  responsable text not null,
  estado text not null,
  progreso integer default 0,
  fecha_inicio date not null,
  fecha_objetivo date not null,
  foto_antes text,
  foto_despues text,
  actualizado_en timestamptz default now()
);

create table if not exists public.demac_lila_estandares (
  id text primary key,
  codigo text not null unique,
  area_id text references public.demac_areas(id) on delete set null,
  equipo_id text references public.demac_equipos(id) on delete set null,
  categoria text not null,
  actividad text not null,
  criterio_estandar text not null,
  metodo_herramienta text not null,
  frecuencia text not null,
  tiempo_minutos integer default 5,
  seguridad_epp text default '',
  activo boolean default true,
  creado_en timestamptz default now()
);

create table if not exists public.demac_lila_ejecuciones (
  id text primary key,
  estandar_id text references public.demac_lila_estandares(id) on delete cascade,
  fecha date not null,
  turno text not null,
  ejecutado_por text not null,
  cumplido boolean default true,
  observacion text default ''
);
`;

export const SUPABASE_RLS_FIX_SQL = `-- Migración compatible + Políticas RLS + Supabase Realtime para DEMAC (roles anon y authenticated)
-- Mantiene RLS activado, no elimina registros reales y evita duplicar políticas existentes.
-- En demac_tarjetas, DELETE se restringe únicamente a registros de prueba (es_prueba = true).
-- Habilita REPLICA IDENTITY FULL y publicación supabase_realtime para las 6 tablas DEMAC.
-- Ejecutar en Supabase -> SQL Editor

alter table public.demac_tarjetas add column if not exists es_prueba boolean not null default false;

update public.demac_tarjetas
set es_prueba = true
where es_prueba = false
  and (
    id like 'test\\_%' escape '\\'
    or id like 'diag\\_probe\\_%' escape '\\'
    or codigo ilike 'TEST-DIAG-%'
  );

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table
  public.demac_areas,
  public.demac_equipos,
  public.demac_tarjetas,
  public.demac_mejoras,
  public.demac_lila_estandares,
  public.demac_lila_ejecuciones
to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

do $$
declare
  tbl text;
  op text;
  policy_name text;
  other_tables text[] := array[
    'demac_areas',
    'demac_equipos',
    'demac_mejoras',
    'demac_lila_estandares',
    'demac_lila_ejecuciones'
  ];
begin
  -- 1) Políticas para demac_tarjetas: SELECT/INSERT/UPDATE abiertos, DELETE solo si es_prueba = true
  alter table public.demac_tarjetas enable row level security;

  -- Retirar políticas previas de DELETE irrestricto o FOR ALL en demac_tarjetas para proteger tarjetas reales
  drop policy if exists "demac_tarjetas_acceso_directo" on public.demac_tarjetas;
  drop policy if exists "demac_tarjetas_acceso_delete" on public.demac_tarjetas;
  drop policy if exists "Permitir eliminar tarjetas" on public.demac_tarjetas;

  foreach op in array array['SELECT', 'INSERT', 'UPDATE'] loop
    if not exists (
      select 1
      from pg_policies
      where schemaname = 'public'
        and tablename = 'demac_tarjetas'
        and permissive = 'PERMISSIVE'
        and cmd = op
        and (
          ('anon' = any(roles) and 'authenticated' = any(roles))
          or 'public' = any(roles)
        )
    ) then
      policy_name := format('demac_tarjetas_acceso_%s', lower(op));
      execute format('drop policy if exists %I on public.demac_tarjetas;', policy_name);
      if op = 'SELECT' then
        execute format(
          'create policy %I on public.demac_tarjetas as permissive for select to anon, authenticated using (true);',
          policy_name
        );
      elsif op = 'INSERT' then
        execute format(
          'create policy %I on public.demac_tarjetas as permissive for insert to anon, authenticated with check (true);',
          policy_name
        );
      elsif op = 'UPDATE' then
        execute format(
          'create policy %I on public.demac_tarjetas as permissive for update to anon, authenticated using (true) with check (true);',
          policy_name
        );
      end if;
    end if;
  end loop;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'demac_tarjetas'
      and permissive = 'PERMISSIVE'
      and cmd = 'DELETE'
      and coalesce(qual, '') ilike '%es_prueba%'
      and (
        ('anon' = any(roles) and 'authenticated' = any(roles))
        or 'public' = any(roles)
      )
  ) then
    drop policy if exists "demac_tarjetas_eliminar_solo_pruebas" on public.demac_tarjetas;
    create policy "demac_tarjetas_eliminar_solo_pruebas"
      on public.demac_tarjetas as permissive for delete
      to anon, authenticated
      using (es_prueba = true);
  end if;

  -- 2) Políticas para las demás tablas DEMAC (sin duplicar)
  foreach tbl in array other_tables loop
    execute format('alter table public.%I enable row level security;', tbl);

    foreach op in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE'] loop
      if not exists (
        select 1
        from pg_policies
        where schemaname = 'public'
          and tablename = tbl
          and permissive = 'PERMISSIVE'
          and cmd in (op, 'ALL')
          and (
            ('anon' = any(roles) and 'authenticated' = any(roles))
            or 'public' = any(roles)
          )
      ) then
        policy_name := format('%s_acceso_%s', tbl, lower(op));
        execute format('drop policy if exists %I on public.%I;', policy_name, tbl);

        if op = 'SELECT' then
          execute format(
            'create policy %I on public.%I as permissive for select to anon, authenticated using (true);',
            policy_name,
            tbl
          );
        elsif op = 'INSERT' then
          execute format(
            'create policy %I on public.%I as permissive for insert to anon, authenticated with check (true);',
            policy_name,
            tbl
          );
        elsif op = 'UPDATE' then
          execute format(
            'create policy %I on public.%I as permissive for update to anon, authenticated using (true) with check (true);',
            policy_name,
            tbl
          );
        elsif op = 'DELETE' then
          execute format(
            'create policy %I on public.%I as permissive for delete to anon, authenticated using (true);',
            policy_name,
            tbl
          );
        end if;
      end if;
    end loop;
  end loop;
end $$;

-- Habilitar Supabase Realtime y REPLICA IDENTITY FULL en las 6 tablas DEMAC (idempotente)
do $$
declare
  tbl text;
  rt_tables text[] := array[
    'demac_areas',
    'demac_equipos',
    'demac_tarjetas',
    'demac_mejoras',
    'demac_lila_estandares',
    'demac_lila_ejecuciones'
  ];
begin
  foreach tbl in array rt_tables loop
    execute format('alter table public.%I replica identity full;', tbl);
    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (
         select 1
         from pg_publication_tables
         where pubname = 'supabase_realtime'
           and schemaname = 'public'
           and tablename = tbl
       ) then
      execute format('alter publication supabase_realtime add table public.%I;', tbl);
    end if;
  end loop;
end $$;

-- Políticas para fotografías en Storage bucket 'demac-fotos' (sin duplicar)
do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'demac_fotos_acceso_directo'
  ) then
    create policy "demac_fotos_acceso_directo"
      on storage.objects as permissive for all
      to anon, authenticated
      using (bucket_id = 'demac-fotos')
      with check (bucket_id = 'demac-fotos');
  end if;
end $$;
`;

export const SUPABASE_SQL_SCHEMA = `${SUPABASE_TABLES_SQL}
${SUPABASE_RLS_FIX_SQL}`;

export interface SupabaseUrlInspection {
  rawUrl: string;
  normalizedUrl: string;
  projectRef: string | null;
  isValid: boolean;
  hadExtraPath: boolean;
  strippedSuffix: string;
  error?: string;
}

export interface SupabaseTableCheckResult {
  table: string;
  ok: boolean;
  detail: string;
}

const SUPABASE_KNOWN_TABLES = [
  'demac_tarjetas',
  'demac_areas',
  'demac_equipos',
  'demac_mejoras',
  'demac_lila_estandares',
  'demac_lila_ejecuciones',
] as const;

export function inspectSupabaseUrl(rawInput: string): SupabaseUrlInspection {
  const cleaned = rawInput.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!cleaned) {
    return {
      rawUrl: rawInput,
      normalizedUrl: '',
      projectRef: null,
      isValid: false,
      hadExtraPath: false,
      strippedSuffix: '',
      error: 'No se ha configurado la URL del proyecto Supabase (VITE_SUPABASE_URL).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      rawUrl: rawInput,
      normalizedUrl: '',
      projectRef: null,
      isValid: false,
      hadExtraPath: false,
      strippedSuffix: '',
      error:
        'La URL de Supabase no es válida. Debe tener el formato exacto https://PROJECT_REF.supabase.co',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      rawUrl: rawInput,
      normalizedUrl: '',
      projectRef: null,
      isValid: false,
      hadExtraPath: false,
      strippedSuffix: '',
      error: 'La URL de Supabase debe comenzar con https:// (formato https://PROJECT_REF.supabase.co).',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'supabase.com' || host === 'app.supabase.com' || host.endsWith('.supabase.com')) {
    return {
      rawUrl: rawInput,
      normalizedUrl: '',
      projectRef: null,
      isValid: false,
      hadExtraPath: false,
      strippedSuffix: '',
      error:
        'Ingresó la URL del panel web de Supabase. Use la Project URL de la API: https://PROJECT_REF.supabase.co',
    };
  }

  const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
  if (!match) {
    return {
      rawUrl: rawInput,
      normalizedUrl: '',
      projectRef: null,
      isValid: false,
      hadExtraPath: false,
      strippedSuffix: '',
      error:
        'La URL de Supabase debe corresponder exclusivamente a https://PROJECT_REF.supabase.co.',
    };
  }

  const rawSuffix = `${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}${parsed.hash}`;
  const hadExtraPath = Boolean(rawSuffix);
  const normalizedUrl = parsed.origin;

  return {
    rawUrl: rawInput,
    normalizedUrl,
    projectRef: match[1],
    isValid: true,
    hadExtraPath,
    strippedSuffix: rawSuffix,
  };
}

export function extractJwtProjectRef(key: string): string | null {
  const clean = key.trim().replace(/^["']+|["']+$/g, '').trim();
  const parts = clean.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = JSON.parse(atob(padded)) as { ref?: string };
    return typeof json.ref === 'string' && json.ref.trim() ? json.ref.trim() : null;
  } catch {
    return null;
  }
}

export function isForbiddenSecretSupabaseKey(key: string): boolean {
  const clean = key.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!clean) return false;
  if (clean.startsWith('sb_secret_')) return true;
  const parts = clean.split('.');
  if (parts.length === 3) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
      const json = JSON.parse(atob(padded)) as { role?: string };
      if (json.role === 'service_role') return true;
    } catch {
      // Non-JWT or malformed token, not a service_role JWT
    }
  }
  return false;
}

export function getRawEnvSupabaseValues(): {
  envUrl: string;
  envKey: string;
  envBucket: string;
} {
  const envUrl = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  const envKey = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
  const envBucket =
    ((import.meta.env.VITE_SUPABASE_BUCKET as string | undefined) || 'demac-fotos').trim() ||
    'demac-fotos';
  return { envUrl, envKey, envBucket };
}

export function hasEnvSupabaseConfig(): boolean {
  const { envUrl, envKey } = getRawEnvSupabaseValues();
  return Boolean(envUrl && envKey);
}

export interface SupabaseConfigDiagnostic {
  source: 'env' | 'localStorage' | 'none';
  hasPartialEnv: boolean;
  urlInspection: SupabaseUrlInspection;
  projectMismatch: boolean;
  secretKeyBlocked: boolean;
  startupWarning?: string;
  blockingError?: string;
}

export function diagnoseSupabaseConfig(overrideConfig?: SupabaseConfig): SupabaseConfigDiagnostic {
  if (!overrideConfig) {
    const { envUrl, envKey } = getRawEnvSupabaseValues();
    if (Boolean(envUrl) !== Boolean(envKey)) {
      return {
        source: 'env',
        hasPartialEnv: true,
        urlInspection: inspectSupabaseUrl(envUrl),
        projectMismatch: false,
        secretKeyBlocked: isForbiddenSecretSupabaseKey(envKey),
        blockingError:
          'Configuración incompleta en variables de entorno: configure tanto VITE_SUPABASE_URL como VITE_SUPABASE_ANON_KEY en Google AI Studio (Settings > Secrets).',
      };
    }
  }

  const { envUrl, envKey } = getRawEnvSupabaseValues();
  const source: 'env' | 'localStorage' | 'none' = overrideConfig
    ? 'localStorage'
    : envUrl && envKey
      ? 'env'
      : (() => {
          try {
            return localStorage.getItem(CONFIG_STORAGE_KEY) ? 'localStorage' : 'none';
          } catch {
            return 'none';
          }
        })();

  let rawUrl = '';
  let rawKey = '';
  if (overrideConfig) {
    rawUrl = overrideConfig.url;
    rawKey = overrideConfig.anonKey;
  } else if (envUrl && envKey) {
    rawUrl = envUrl;
    rawKey = envKey;
  } else {
    try {
      const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
        rawUrl = parsed.url || '';
        rawKey = parsed.anonKey || '';
      }
    } catch {
      // Ignore malformed localStorage
    }
  }

  const urlInspection = inspectSupabaseUrl(rawUrl);
  const secretKeyBlocked = isForbiddenSecretSupabaseKey(rawKey);

  if (secretKeyBlocked) {
    return {
      source,
      hasPartialEnv: false,
      urlInspection,
      projectMismatch: false,
      secretKeyBlocked: true,
      blockingError:
        'Por seguridad, no utilice la clave secreta (service_role o sb_secret_) en el frontend. Configure VITE_SUPABASE_ANON_KEY con su clave pública Publishable / Anon Key.',
    };
  }

  if ((rawUrl.trim() || rawKey.trim()) && !urlInspection.isValid) {
    const sourceHint =
      source === 'env'
        ? ' Revise y vuelva a sincronizar VITE_SUPABASE_URL en Google AI Studio (Settings > Secrets).'
        : ' Corrija la URL en Base de Datos.';
    return {
      source,
      hasPartialEnv: false,
      urlInspection,
      projectMismatch: false,
      secretKeyBlocked: false,
      blockingError: `${urlInspection.error || 'URL de Supabase inválida.'}${sourceHint}`,
    };
  }

  const jwtRef = extractJwtProjectRef(rawKey);
  const projectMismatch = Boolean(
    urlInspection.isValid &&
      urlInspection.projectRef &&
      jwtRef &&
      jwtRef.toLowerCase() !== urlInspection.projectRef.toLowerCase()
  );

  if (projectMismatch) {
    return {
      source,
      hasPartialEnv: false,
      urlInspection,
      projectMismatch: true,
      secretKeyBlocked: false,
      blockingError: `La URL de Supabase (${urlInspection.projectRef}) y la clave Anon Key (${jwtRef}) pertenecen a proyectos distintos. Verifique VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.`,
    };
  }

  const startupWarning =
    urlInspection.isValid && urlInspection.hadExtraPath
      ? source === 'env'
        ? `La variable VITE_SUPABASE_URL contenía una ruta adicional ("${urlInspection.strippedSuffix}") que fue limpiada automáticamente a ${urlInspection.normalizedUrl}. Se recomienda actualizar VITE_SUPABASE_URL en Google AI Studio (Settings > Secrets).`
        : `La URL guardada contenía una ruta adicional ("${urlInspection.strippedSuffix}") que fue limpiada automáticamente a ${urlInspection.normalizedUrl}.`
      : undefined;

  return {
    source,
    hasPartialEnv: false,
    urlInspection,
    projectMismatch: false,
    secretKeyBlocked: false,
    startupWarning,
  };
}

export function getSavedSupabaseConfig(): SupabaseConfig {
  const { envUrl, envKey, envBucket } = getRawEnvSupabaseValues();

  if (envUrl && envKey) {
    const inspected = inspectSupabaseUrl(envUrl);
    return {
      url: inspected.isValid ? inspected.normalizedUrl : envUrl,
      anonKey: envKey,
      bucket: envBucket,
    };
  }

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      const rawStoredUrl = (parsed.url || '').trim();
      const inspected = inspectSupabaseUrl(rawStoredUrl);
      const cleanUrl = inspected.isValid ? inspected.normalizedUrl : rawStoredUrl;
      const cleanKey = (parsed.anonKey || '').trim().replace(/^["']+|["']+$/g, '').trim();
      const cleanBucket = (parsed.bucket || 'demac-fotos').trim() || 'demac-fotos';

      // Auto-sanitize legacy stored URL with /rest/v1 etc. without deleting config
      if (inspected.isValid && inspected.hadExtraPath) {
        try {
          localStorage.setItem(
            CONFIG_STORAGE_KEY,
            JSON.stringify({ url: cleanUrl, anonKey: cleanKey, bucket: cleanBucket })
          );
        } catch {
          // Ignore storage quota errors
        }
      }

      return {
        url: cleanUrl,
        anonKey: cleanKey,
        bucket: cleanBucket,
      };
    }
  } catch {
    // Ignore malformed localStorage
  }

  return { url: '', anonKey: '', bucket: 'demac-fotos' };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  const inspected = inspectSupabaseUrl(config.url);
  localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({
      url: inspected.isValid ? inspected.normalizedUrl : config.url.trim().replace(/\/+$/, ''),
      anonKey: config.anonKey.trim().replace(/^["']+|["']+$/g, '').trim(),
      bucket: (config.bucket || 'demac-fotos').trim() || 'demac-fotos',
    })
  );
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
}

export function isSupabaseConfigured(config?: SupabaseConfig): boolean {
  const cfg = config || getSavedSupabaseConfig();
  const inspected = inspectSupabaseUrl(cfg.url);
  return Boolean(
    inspected.isValid &&
      cfg.anonKey.trim() &&
      !isForbiddenSecretSupabaseKey(cfg.anonKey)
  );
}

export function createSupabaseInstance(config?: SupabaseConfig): SupabaseClient | null {
  const cfg = config || getSavedSupabaseConfig();
  const inspected = inspectSupabaseUrl(cfg.url);
  if (!inspected.isValid || !cfg.anonKey.trim() || isForbiddenSecretSupabaseKey(cfg.anonKey)) {
    return null;
  }
  const jwtRef = extractJwtProjectRef(cfg.anonKey);
  if (
    jwtRef &&
    inspected.projectRef &&
    jwtRef.toLowerCase() !== inspected.projectRef.toLowerCase()
  ) {
    return null;
  }
  try {
    return createClient(inspected.normalizedUrl, cfg.anonKey.trim(), {
      db: { schema: 'public' },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  } catch {
    return null;
  }
}

export async function testSupabaseRealtimeSubscription(
  client: SupabaseClient
): Promise<{ ok: boolean; detail: string }> {
  return new Promise((resolve) => {
    let settled = false;
    const channelName = `demac_rt_probe_${Date.now()}`;
    const channel = client.channel(channelName);

    const finish = (ok: boolean, detail: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void client.removeChannel(channel);
      resolve({ ok, detail });
    };

    const timer = setTimeout(() => {
      finish(false, 'Tiempo de espera agotado al conectar canal Supabase Realtime.');
    }, 4500);

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'demac_tarjetas' },
        () => {
          // Listener only used to verify subscription readiness
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          finish(true, 'Canal Supabase Realtime conectado (SUBSCRIBED).');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          finish(false, `Canal Realtime devolvió estado ${status}.`);
        }
      });
  });
}

export async function testSupabaseConnection(
  config: SupabaseConfig
): Promise<{
  ok: boolean;
  message: string;
  tableResults?: SupabaseTableCheckResult[];
  realtimeOk?: boolean;
  realtimeDetail?: string;
}> {
  const diag = diagnoseSupabaseConfig(config);
  if (diag.blockingError) {
    return { ok: false, message: diag.blockingError };
  }
  if (!config.url.trim() || !config.anonKey.trim()) {
    return {
      ok: false,
      message: 'Debe ingresar la URL del proyecto y la clave pública (Publishable / Anon Key) de Supabase.',
    };
  }

  const client = createSupabaseInstance(config);
  if (!client) {
    return {
      ok: false,
      message: 'No se pudo inicializar el cliente Supabase. Verifique que la URL sea https://PROJECT_REF.supabase.co.',
    };
  }

  try {
    const checks = await Promise.all(
      SUPABASE_KNOWN_TABLES.map(async (tableName): Promise<SupabaseTableCheckResult> => {
        const { error } = await client.from(tableName).select('id').limit(1);
        if (!error) {
          return { table: `public.${tableName}`, ok: true, detail: 'SELECT OK' };
        }
        if (
          error.message.includes('relation') ||
          error.message.includes('does not exist') ||
          error.code === '42P01' ||
          error.code === 'PGRST205'
        ) {
          return { table: `public.${tableName}`, ok: false, detail: 'Tabla no encontrada' };
        }
        if (error.code === '42501' || error.message.toLowerCase().includes('row-level security')) {
          return { table: `public.${tableName}`, ok: false, detail: 'Permiso RLS denegado' };
        }
        return { table: `public.${tableName}`, ok: false, detail: error.message };
      })
    );

    const failed = checks.filter((c) => !c.ok);
    if (failed.length > 0) {
      return {
        ok: false,
        message: `Conexión alcanzada, pero falló la consulta SELECT en ${failed.length} tabla(s): ${failed
          .map((f) => `${f.table} (${f.detail})`)
          .join(', ')}.`,
        tableResults: checks,
      };
    }

    const rtCheck = await testSupabaseRealtimeSubscription(client);

    const baseMsg = diag.startupWarning
      ? `Conexión verificada en las 6 tablas. ${diag.startupWarning}`
      : 'Conexión y consultas SELECT verificadas correctamente en las 6 tablas de Supabase.';

    return {
      ok: true,
      message: rtCheck.ok
        ? `${baseMsg} Realtime multiusuario activo.`
        : `${baseMsg} Aviso Realtime: ${rtCheck.detail}`,
      tableResults: checks,
      realtimeOk: rtCheck.ok,
      realtimeDetail: rtCheck.detail,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al conectar con Supabase.',
    };
  }
}

export interface WriteReadDiagnosticResult {
  ok: boolean;
  message: string;
  reportText: string;
  probeId?: string;
  probeCode?: string;
  insertOk: boolean;
  selectOk: boolean;
  cleanupOk?: boolean;
  rawError?: {
    step: 'INIT' | 'INSERT' | 'SELECT' | 'DELETE';
    code?: string;
    message?: string;
    details?: string;
    hint?: string;
  };
}

export async function testTarjetaWriteAndRead(
  config: SupabaseConfig
): Promise<WriteReadDiagnosticResult> {
  const timestamp = new Date().toISOString();
  const diag = diagnoseSupabaseConfig(config);
  const projectLabel = diag.urlInspection.normalizedUrl || '(URL inválida o vacía)';

  const formatReport = (lines: string[]) =>
    [
      `=== DIAGNÓSTICO DEMAC · public.demac_tarjetas ===`,
      `Fecha/Hora: ${timestamp}`,
      `Proyecto: ${projectLabel}`,
      `Origen config: ${diag.source}`,
      ...lines,
    ].join('\n');

  if (diag.blockingError) {
    return {
      ok: false,
      insertOk: false,
      selectOk: false,
      message: diag.blockingError,
      rawError: { step: 'INIT', message: diag.blockingError },
      reportText: formatReport([`Resultado: ERROR DE CONFIGURACIÓN`, `Detalle: ${diag.blockingError}`]),
    };
  }

  const client = createSupabaseInstance(config);
  if (!client) {
    const msg = 'No se pudo inicializar el cliente Supabase. Verifique URL y Publishable / Anon Key.';
    return {
      ok: false,
      insertOk: false,
      selectOk: false,
      message: msg,
      rawError: { step: 'INIT', message: msg },
      reportText: formatReport([`Resultado: ERROR DE INICIALIZACIÓN`, `Detalle: ${msg}`]),
    };
  }

  const probeId = `test_diag_demac_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const probeCode = `TEST-DIAG-${Date.now().toString().slice(-6)}`;
  const probeRow = {
    id: probeId,
    codigo: probeCode,
    tipo: 'LDA',
    fecha: timestamp.slice(0, 10),
    area: 'Diagnóstico',
    linea: '',
    equipo: 'Prueba conexión',
    ubicacion: 'Verificación técnica INSERT + SELECT',
    area_id: null,
    equipo_id: null,
    lugar_dificil_acceso: 'Verificación técnica INSERT + SELECT',
    actividad_dificultad: '',
    ubicacion_fuente: '',
    tipo_contaminacion: '',
    descripcion: 'Registro de prueba diagnóstica DEMAC (INSERT + SELECT)',
    contramedida: '',
    responsable: 'Admin',
    fecha_compromiso: null,
    estado: 'Pendiente',
    observaciones: '',
    foto_antes: null,
    foto_despues: null,
    fecha_cierre: null,
    lila: null,
    epp: null,
    herramientas_materiales: null,
    ecrs: null,
    seguridad: null,
    es_prueba: true,
    actualizado_en: timestamp,
  };

  try {
    let usedEsPruebaColumn = true;
    let insertRes = await client.from('demac_tarjetas').insert(probeRow);
    if (
      insertRes.error &&
      (insertRes.error.code === '42703' || insertRes.error.code === 'PGRST204') &&
      (insertRes.error.message || '').toLowerCase().includes('es_prueba')
    ) {
      usedEsPruebaColumn = false;
      const { es_prueba: _omit, ...fallbackRow } = probeRow;
      insertRes = await client.from('demac_tarjetas').insert(fallbackRow);
    }
    if (insertRes.error) {
      const e = insertRes.error;
      console.error('[DEMAC Diag INSERT error]', {
        code: e.code,
        message: e.message,
        details: e.details,
        hint: e.hint,
      });
      const msg = `Falló INSERT en public.demac_tarjetas [code=${e.code || 'N/A'} | message=${e.message}${
        e.details ? ` | details=${e.details}` : ''
      }${e.hint ? ` | hint=${e.hint}` : ''}].`;
      return {
        ok: false,
        insertOk: false,
        selectOk: false,
        probeId,
        probeCode,
        message: msg,
        rawError: {
          step: 'INSERT',
          code: e.code,
          message: e.message,
          details: e.details,
          hint: e.hint,
        },
        reportText: formatReport([
          `Registro prueba: ${probeCode} (${probeId})`,
          `Marca de prueba solicitada: es_prueba=true`,
          `Paso 1 (INSERT): FALLÓ`,
          `  code: ${e.code || 'N/A'}`,
          `  message: ${e.message || 'N/A'}`,
          `  details: ${e.details || 'N/A'}`,
          `  hint: ${e.hint || 'N/A'}`,
          `Paso 2 (SELECT): NO EJECUTADO`,
          `Limpieza (DELETE): NO EJECUTADA`,
        ]),
      };
    }

    const selectRes = await client
      .from('demac_tarjetas')
      .select(
        usedEsPruebaColumn
          ? 'id, codigo, tipo, fecha, estado, es_prueba'
          : 'id, codigo, tipo, fecha, estado'
      )
      .eq('id', probeId)
      .maybeSingle();

    const selectedRow = selectRes.data as
      | { id?: string; codigo?: string; es_prueba?: boolean }
      | null;

    const confirmedCreated =
      !selectRes.error &&
      Boolean(selectedRow) &&
      selectedRow?.id === probeId &&
      selectedRow?.codigo === probeCode;

    if (!confirmedCreated) {
      const e = selectRes.error;
      if (e) {
        console.error('[DEMAC Diag SELECT error]', {
          code: e.code,
          message: e.message,
          details: e.details,
          hint: e.hint,
        });
      }
      const msg = e
        ? `INSERT no devolvió error, pero falló el SELECT posterior [code=${e.code || 'N/A'} | message=${e.message}${
            e.details ? ` | details=${e.details}` : ''
          }${e.hint ? ` | hint=${e.hint}` : ''}].`
        : 'INSERT no devolvió error, pero no se pudo confirmar el registro al consultarlo con SELECT (no se eliminó por seguridad).';
      return {
        ok: false,
        insertOk: true,
        selectOk: false,
        probeId,
        probeCode,
        message: msg,
        rawError: e
          ? {
              step: 'SELECT',
              code: e.code,
              message: e.message,
              details: e.details,
              hint: e.hint,
            }
          : {
              step: 'SELECT',
              message: 'Registro no encontrado en la consulta SELECT posterior.',
            },
        reportText: formatReport([
          `Registro prueba: ${probeCode} (${probeId})`,
          `Marca de prueba: ${usedEsPruebaColumn ? 'es_prueba=true' : 'pendiente migración es_prueba'}`,
          `Paso 1 (INSERT): OK`,
          `Paso 2 (SELECT): FALLÓ`,
          `  code: ${e?.code || 'N/A'}`,
          `  message: ${e?.message || 'Registro no encontrado tras INSERT'}`,
          `  details: ${e?.details || 'N/A'}`,
          `  hint: ${e?.hint || 'N/A'}`,
          `Limpieza (DELETE): NO EJECUTADA (no se confirmó creación por SELECT)`,
        ]),
      };
    }

    const esPruebaConfirmed = usedEsPruebaColumn && selectedRow?.es_prueba === true;

    // Eliminar únicamente después de confirmar por SELECT que fue creado por esta prueba
    const deleteRes = await client.from('demac_tarjetas').delete().eq('id', probeId);
    if (deleteRes.error) {
      const de = deleteRes.error;
      const msg = `INSERT y SELECT confirmados en public.demac_tarjetas (${probeCode}${
        esPruebaConfirmed ? ', es_prueba = true' : ''
      }). Limpieza automática bloqueada [code=${de.code || 'N/A'} | message=${de.message}].`;
      return {
        ok: true,
        insertOk: true,
        selectOk: true,
        cleanupOk: false,
        probeId,
        probeCode,
        message: msg,
        rawError: {
          step: 'DELETE',
          code: de.code,
          message: de.message,
          details: de.details,
          hint: de.hint,
        },
        reportText: formatReport([
          `Registro prueba: ${probeCode} (${probeId})`,
          `Identificado en BD: ${esPruebaConfirmed ? 'es_prueba = true' : 'falta columna es_prueba (ejecute migración SQL)'}`,
          `Paso 1 (INSERT): OK`,
          `Paso 2 (SELECT): OK (confirmado id=${probeId}, codigo=${probeCode})`,
          `Limpieza (DELETE): PENDIENTE / SIN PERMISO`,
          `  code: ${de.code || 'N/A'}`,
          `  message: ${de.message || 'N/A'}`,
        ]),
      };
    }

    return {
      ok: true,
      insertOk: true,
      selectOk: true,
      cleanupOk: true,
      probeId,
      probeCode,
      message: usedEsPruebaColumn
        ? `INSERT y SELECT verificados correctamente en public.demac_tarjetas (${probeCode}, es_prueba = true) y registro de prueba eliminado tras confirmar su creación.`
        : `INSERT y SELECT verificados (${probeCode}), pero falta la columna es_prueba en Supabase. Ejecute el SQL de políticas RLS y migración en SQL Editor.`,
      reportText: formatReport([
        `Registro prueba: ${probeCode} (${probeId})`,
        `Identificado en BD: ${esPruebaConfirmed ? 'es_prueba = true' : 'falta columna es_prueba (ejecute migración SQL)'}`,
        `Paso 1 (INSERT): OK`,
        `Paso 2 (SELECT): OK (confirmado id=${probeId}, codigo=${probeCode})`,
        `Limpieza (DELETE): OK (eliminado tras confirmar creación)`,
      ]),
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Error de red durante la prueba de inserción.';
    return {
      ok: false,
      insertOk: false,
      selectOk: false,
      probeId,
      probeCode,
      message: detail,
      rawError: { step: 'INSERT', message: detail },
      reportText: formatReport([`Resultado: EXCEPCIÓN DE RED`, `Detalle: ${detail}`]),
    };
  }
}

export async function uploadImageToSupabase(
  client: SupabaseClient,
  bucket: string,
  folder: string,
  fileName: string,
  blob: Blob
): Promise<string | null> {
  try {
    const cleanName = `${folder}/${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}.jpg`;
    const { error } = await client.storage.from(bucket).upload(cleanName, blob, {
      contentType: 'image/jpeg',
      upsert: true,
    });
    if (error) return null;
    const { data } = client.storage.from(bucket).getPublicUrl(cleanName);
    return data.publicUrl || null;
  } catch {
    return null;
  }
}
