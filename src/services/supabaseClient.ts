import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SupabaseConfig } from '../types/demac';

const CONFIG_STORAGE_KEY = 'demac_ariztia_supabase_config_v1';

export const SUPABASE_SQL_SCHEMA = `-- Esquema SQL para DEMAC – Mantenimiento Autónomo Ariztía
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

-- Storage bucket recomendado: 'demac-fotos' (público o con políticas autenticadas).
`;

export function getSavedSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  const envBucket = (import.meta.env.VITE_SUPABASE_BUCKET as string | undefined) || 'demac-fotos';

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, bucket: envBucket };
  }

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: parsed.url || '',
        anonKey: parsed.anonKey || '',
        bucket: parsed.bucket || 'demac-fotos',
      };
    }
  } catch {
    // Ignore malformed localStorage
  }

  return { url: '', anonKey: '', bucket: 'demac-fotos' };
}

export function saveSupabaseConfig(config: SupabaseConfig): void {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
}

export function clearSupabaseConfig(): void {
  localStorage.removeItem(CONFIG_STORAGE_KEY);
}

export function isSupabaseConfigured(config?: SupabaseConfig): boolean {
  const cfg = config || getSavedSupabaseConfig();
  return Boolean(cfg.url.trim() && cfg.anonKey.trim());
}

export function createSupabaseInstance(config?: SupabaseConfig): SupabaseClient | null {
  const cfg = config || getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) return null;
  try {
    return createClient(cfg.url.trim(), cfg.anonKey.trim());
  } catch {
    return null;
  }
}

export async function testSupabaseConnection(
  config: SupabaseConfig
): Promise<{ ok: boolean; message: string }> {
  if (!isSupabaseConfigured(config)) {
    return { ok: false, message: 'Debe ingresar la URL del proyecto y la clave Anon Key de Supabase.' };
  }

  const client = createSupabaseInstance(config);
  if (!client) {
    return { ok: false, message: 'No se pudo inicializar el cliente Supabase con los datos ingresados.' };
  }

  try {
    const [tarjetasCheck, areasCheck] = await Promise.all([
      client.from('demac_tarjetas').select('id').limit(1),
      client.from('demac_areas').select('id').limit(1),
    ]);

    const checkError = tarjetasCheck.error || areasCheck.error;
    if (checkError) {
      if (
        checkError.message.includes('relation') ||
        checkError.message.includes('does not exist') ||
        checkError.code === '42P01' ||
        checkError.code === 'PGRST205'
      ) {
        return {
          ok: false,
          message:
            'Conexión alcanzada, pero aún faltan tablas DEMAC en Supabase (verifique demac_tarjetas y demac_areas).',
        };
      }
      return { ok: false, message: `Error de Supabase: ${checkError.message}` };
    }
    return { ok: true, message: 'Conexión verificada correctamente con Supabase.' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al conectar con Supabase.',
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
