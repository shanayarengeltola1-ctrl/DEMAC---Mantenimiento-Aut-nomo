import { EMPTY_DATABASE } from '../data/seedData';
import {
  AreaPlanta,
  DataOrigin,
  DemacDatabase,
  EquipoPlanta,
  EstandarLila,
  MejoraDemac,
  RegistroEjecucionLila,
  StorageMode,
  TarjetaDemac,
  TarjetaEstado,
  TarjetaTipo,
} from '../types/demac';
import {
  createSupabaseInstance,
  diagnoseSupabaseConfig,
  getSavedSupabaseConfig,
  isSupabaseConfigured,
  uploadImageToSupabase,
} from './supabaseClient';
import { isTestRecordId, isTestTarjeta } from '../utils/codeGenerator';

const DB_STORAGE_KEY = 'demac_ariztia_db_v2';
const LEGACY_STORAGE_KEY = 'demac_ariztia_db_v1';
const SYNC_META_STORAGE_KEY = 'demac_ariztia_sync_meta_v1';

export interface DemacSyncMeta {
  lastSupabaseSyncAt: string | null;
  hasSupabaseBackup: boolean;
}

export function getSyncMeta(): DemacSyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DemacSyncMeta>;
      return {
        lastSupabaseSyncAt:
          typeof parsed.lastSupabaseSyncAt === 'string' ? parsed.lastSupabaseSyncAt : null,
        hasSupabaseBackup: Boolean(parsed.hasSupabaseBackup),
      };
    }
  } catch {
    // Ignore malformed metadata
  }
  return { lastSupabaseSyncAt: null, hasSupabaseBackup: false };
}

function saveSyncMeta(meta: DemacSyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore quota errors
  }
}

const LEGACY_SEED_IDS = new Set([
  'area_faenadora',
  'area_trozado',
  'area_empaque',
  'area_frio',
  'area_servicios',
  'eq_01',
  'eq_02',
  'eq_03',
  'eq_04',
  'eq_05',
  'eq_06',
  'eq_07',
  'eq_08',
  'tar_fdc_001',
  'tar_lda_001',
  'tar_fdc_002',
  'tar_lda_002',
  'tar_fdc_003',
  'tar_lda_003',
  'mej_001',
  'mej_002',
  'mej_003',
  'lila_001',
  'lila_002',
  'lila_003',
  'lila_004',
  'lila_005',
  'lila_006',
  'ej_001',
  'ej_002',
  'ej_003',
  'ej_004',
  'ej_005',
]);

export interface SupabaseRawError {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}

export interface CloudWriteResult {
  ok: boolean;
  message?: string;
  isRlsError?: boolean;
  rawError?: SupabaseRawError;
}

export function isSupabaseRlsError(
  err: SupabaseRawError | null | undefined
): boolean {
  if (!err) return false;
  const code = err.code || '';
  const msg = (err.message || '').toLowerCase();
  return (
    code === '42501' ||
    msg.includes('row-level security') ||
    msg.includes('permission') ||
    msg.includes('permiso denegado')
  );
}

function buildRawSupabaseDiagnostic(err: SupabaseRawError): string {
  const parts: string[] = [];
  if (err.code) parts.push(`code=${err.code}`);
  if (err.message) parts.push(`message=${err.message}`);
  if (err.details) parts.push(`details=${err.details}`);
  if (err.hint) parts.push(`hint=${err.hint}`);
  return parts.join(' | ');
}

function isMissingEsPruebaColumnError(err: SupabaseRawError | null | undefined): boolean {
  if (!err) return false;
  return (
    (err.code === '42703' || err.code === 'PGRST204') &&
    (err.message || '').toLowerCase().includes('es_prueba')
  );
}

function formatSupabaseError(
  err: SupabaseRawError | null | undefined,
  context: string
): string {
  if (!err) return `Error desconocido al ${context}.`;
  const code = err.code || '';
  const msg = err.message || '';
  const details = err.details || '';
  const hint = err.hint || '';

  console.error(`[DEMAC Supabase Error] al ${context}:`, {
    code: code || null,
    message: msg || null,
    details: details || null,
    hint: hint || null,
    raw: err,
  });

  const rawDiag = buildRawSupabaseDiagnostic(err);
  const diagSuffix = rawDiag ? ` [${rawDiag}]` : '';

  if (code === '23502') {
    return `Falta un campo obligatorio (NOT NULL) en Supabase al ${context}${diagSuffix}.`;
  }
  if (code === '23503') {
    return `Referencia o clave foránea inválida en Supabase al ${context}${diagSuffix}.`;
  }
  if (code === '23505') {
    return `Ya existe un registro con el mismo código o identificador en Supabase al ${context}${diagSuffix}.`;
  }
  if (isSupabaseRlsError(err)) {
    const rlsHint = msg.toLowerCase().includes('row-level security')
      ? 'Política RLS bloqueando la operación'
      : 'Permiso denegado (42501 / GRANT o RLS)';
    return `${rlsHint} al ${context}${diagSuffix}.`;
  }
  if (code === '42P01' || code === 'PGRST205') {
    return `La tabla requerida no existe en Supabase al ${context}${diagSuffix}.`;
  }
  if (msg.toLowerCase().includes('invalid path specified in request url')) {
    return `La URL de Supabase contiene una ruta inválida (por ejemplo /rest/v1). Configure exclusivamente https://PROJECT_REF.supabase.co al ${context}${diagSuffix}.`;
  }
  if (code === '42703' || code === 'PGRST204') {
    return `Falta una columna en Supabase al ${context}${diagSuffix}.`;
  }
  return `Error en Supabase al ${context}${diagSuffix}.`;
}

export function normalizeTarjetaTipo(rawTipo?: string): TarjetaTipo {
  return String(rawTipo || '').trim().toUpperCase() === 'FDC' ? 'FDC' : 'LDA';
}

export function normalizeTarjetaEstado(rawEstado?: string): TarjetaEstado {
  const norm = String(rawEstado || '').trim().toLowerCase();
  if (
    norm === 'solucionado' ||
    norm === 'solucionada' ||
    norm === 'cerrada' ||
    norm === 'cerrado' ||
    norm === 'completado' ||
    norm === 'completada'
  ) {
    return 'Solucionado';
  }
  if (norm === 'en proceso' || norm === 'en_proceso' || norm === 'proceso') {
    return 'En proceso';
  }
  return 'Pendiente';
}

function normalizeDateOnly(rawDate: unknown): string | undefined {
  if (typeof rawDate !== 'string') return undefined;
  const trimmed = rawDate.trim();
  if (!trimmed) return undefined;
  return trimmed.length >= 10 ? trimmed.slice(0, 10) : trimmed;
}

function parseJsonField<T>(val: unknown): T | undefined {
  if (val === null || val === undefined) return undefined;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return undefined;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return undefined;
    }
  }
  if (typeof val === 'object') {
    return val as T;
  }
  return undefined;
}

function normalizeTarjeta(
  raw: Partial<TarjetaDemac> & { areaId?: string; equipoId?: string },
  areaNameById: Map<string, string>,
  equipoNameById: Map<string, string>
): TarjetaDemac {
  const tipo = normalizeTarjetaTipo(raw.tipo);
  const resolvedArea =
    typeof raw.area === 'string' && raw.area.trim() !== ''
      ? raw.area
      : (raw.areaId ? areaNameById.get(raw.areaId) : '') || '';
  const resolvedEquipo =
    typeof raw.equipo === 'string' && raw.equipo.trim() !== ''
      ? raw.equipo
      : (raw.equipoId ? equipoNameById.get(raw.equipoId) : '') || '';

  const resolvedUbicacion =
    typeof raw.ubicacion === 'string' && raw.ubicacion.trim() !== ''
      ? raw.ubicacion
      : tipo === 'FDC'
        ? raw.ubicacionFuente || ''
        : raw.lugarDificilAcceso || '';

  return {
    id: String(raw.id || ''),
    codigo: String(raw.codigo || ''),
    tipo,
    fecha: normalizeDateOnly(raw.fecha) || new Date().toISOString().slice(0, 10),
    area: resolvedArea,
    linea: String(raw.linea || ''),
    equipo: resolvedEquipo,
    ubicacion: resolvedUbicacion,
    areaId: raw.areaId || undefined,
    equipoId: raw.equipoId || undefined,
    lugarDificilAcceso: String(raw.lugarDificilAcceso || ''),
    actividadDificultad: String(raw.actividadDificultad || ''),
    ubicacionFuente: String(raw.ubicacionFuente || ''),
    tipoContaminacion: String(raw.tipoContaminacion || ''),
    descripcion: String(raw.descripcion || ''),
    contramedida: String(raw.contramedida || ''),
    responsable: String(raw.responsable || ''),
    fechaCompromiso: normalizeDateOnly(raw.fechaCompromiso),
    estado: normalizeTarjetaEstado(raw.estado),
    observaciones: String(raw.observaciones || ''),
    fotoAntes: raw.fotoAntes || undefined,
    fotoDespues: raw.fotoDespues || undefined,
    fechaCierre: normalizeDateOnly(raw.fechaCierre),
    lila: parseJsonField(raw.lila),
    epp: parseJsonField(raw.epp),
    herramientasMateriales: Array.isArray(raw.herramientasMateriales)
      ? raw.herramientasMateriales
      : parseJsonField(raw.herramientasMateriales),
    ecrs: parseJsonField(raw.ecrs),
    seguridad: parseJsonField(raw.seguridad),
    esPrueba: Boolean(raw.esPrueba) || isTestRecordId(raw.id),
    actualizadoEn: raw.actualizadoEn || new Date().toISOString(),
  };
}

function mapTarjetaToRow(t: TarjetaDemac) {
  return {
    id: t.id,
    codigo: t.codigo,
    tipo: t.tipo,
    fecha: t.fecha,
    area: t.area || '',
    linea: t.linea || '',
    equipo: t.equipo || '',
    ubicacion: t.ubicacion || '',
    area_id: t.areaId || null,
    equipo_id: t.equipoId || null,
    lugar_dificil_acceso: t.lugarDificilAcceso || '',
    actividad_dificultad: t.actividadDificultad || '',
    ubicacion_fuente: t.ubicacionFuente || '',
    tipo_contaminacion: t.tipoContaminacion || '',
    descripcion: t.descripcion,
    contramedida: t.contramedida || '',
    responsable: t.responsable || '',
    fecha_compromiso: t.fechaCompromiso || null,
    estado: t.estado,
    observaciones: t.observaciones || '',
    foto_antes: t.fotoAntes || null,
    foto_despues: t.fotoDespues || null,
    fecha_cierre: t.fechaCierre || null,
    lila: t.lila || null,
    epp: t.epp || null,
    herramientas_materiales: t.herramientasMateriales || null,
    ecrs: t.ecrs || null,
    seguridad: t.seguridad || null,
    es_prueba: isTestTarjeta(t),
    actualizado_en: t.actualizadoEn || new Date().toISOString(),
  };
}

function mapAreaToRow(a: AreaPlanta) {
  return {
    id: a.id,
    codigo: a.codigo,
    nombre: a.nombre,
    responsable_area: a.responsableArea,
    descripcion: a.descripcion || '',
    activa: a.activa,
    creado_en: a.creadoEn,
  };
}

function mapEquipoToRow(e: EquipoPlanta) {
  return {
    id: e.id,
    codigo: e.codigo,
    nombre: e.nombre,
    area_id: e.areaId || null,
    linea: e.linea,
    criticidad: e.criticidad,
    estado: e.estado,
    creado_en: e.creadoEn,
  };
}

function mapMejoraToRow(m: MejoraDemac) {
  return {
    id: m.id,
    codigo: m.codigo,
    titulo: m.titulo,
    tarjeta_relacionada_id: m.tarjetaRelacionadaId || null,
    area_id: m.areaId || null,
    equipo_id: m.equipoId || null,
    descripcion_problema: m.descripcionProblema,
    solucion_implementada: m.solucionImplementada,
    ahorro_tiempo_min: m.ahorroTiempoMin,
    ahorro_costo_mensual: m.ahorroCostoMensual,
    responsable: m.responsable,
    estado: m.estado,
    progreso: m.progreso,
    fecha_inicio: m.fechaInicio,
    fecha_objetivo: m.fechaObjetivo,
    foto_antes: m.fotoAntes || null,
    foto_despues: m.fotoDespues || null,
    actualizado_en: m.actualizadoEn,
  };
}

function mapEstandarLilaToRow(l: EstandarLila) {
  return {
    id: l.id,
    codigo: l.codigo,
    area_id: l.areaId || null,
    equipo_id: l.equipoId || null,
    categoria: l.categoria,
    actividad: l.actividad,
    criterio_estandar: l.criterioEstandar,
    metodo_herramienta: l.metodoHerramienta,
    frecuencia: l.frecuencia,
    tiempo_minutos: l.tiempoMinutos,
    seguridad_epp: l.seguridadEpp,
    activo: l.activo,
    creado_en: l.creadoEn,
  };
}

function mapEjecucionLilaToRow(ej: RegistroEjecucionLila) {
  return {
    id: ej.id,
    estandar_id: ej.estandarId,
    fecha: ej.fecha,
    turno: ej.turno,
    ejecutado_por: ej.ejecutadoPor,
    cumplido: ej.cumplido,
    observacion: ej.observacion || '',
  };
}

export function loadLocalDatabase(): DemacDatabase {
  try {
    const rawV2 = localStorage.getItem(DB_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<DemacDatabase>;
      if (parsed && Array.isArray(parsed.tarjetas)) {
        const areas = parsed.areas || [];
        const equipos = parsed.equipos || [];
        const areaMap = new Map(areas.map((a) => [a.id, a.nombre]));
        const eqMap = new Map(equipos.map((e) => [e.id, e.nombre]));
        return {
          areas,
          equipos,
          tarjetas: (parsed.tarjetas || []).map((t) => normalizeTarjeta(t, areaMap, eqMap)),
          mejoras: parsed.mejoras || [],
          estandaresLila: parsed.estandaresLila || [],
          ejecucionesLila: parsed.ejecucionesLila || [],
        };
      }
    }

    // Migrar solo registros creados por el usuario desde v1, descartando los datos ficticios iniciales
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<DemacDatabase>;
      const allAreas = parsed.areas || [];
      const allEquipos = parsed.equipos || [];
      const areaMap = new Map(allAreas.map((a) => [a.id, a.nombre]));
      const eqMap = new Map(allEquipos.map((e) => [e.id, e.nombre]));

      const migrated: DemacDatabase = {
        areas: allAreas.filter((a) => !LEGACY_SEED_IDS.has(a.id)),
        equipos: allEquipos.filter((e) => !LEGACY_SEED_IDS.has(e.id)),
        tarjetas: (parsed.tarjetas || [])
          .filter((t) => !LEGACY_SEED_IDS.has(t.id))
          .map((t) => normalizeTarjeta(t, areaMap, eqMap)),
        mejoras: (parsed.mejoras || []).filter((m) => !LEGACY_SEED_IDS.has(m.id)),
        estandaresLila: (parsed.estandaresLila || []).filter((l) => !LEGACY_SEED_IDS.has(l.id)),
        ejecucionesLila: (parsed.ejecucionesLila || []).filter((ej) => !LEGACY_SEED_IDS.has(ej.id)),
      };
      saveLocalDatabase(migrated);
      return migrated;
    }
  } catch {
    // Fallback to clean empty database
  }
  saveLocalDatabase(EMPTY_DATABASE);
  return EMPTY_DATABASE;
}

export function saveLocalDatabase(db: DemacDatabase): void {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Handle quota exceeded gracefully
  }
}

export function saveLocalBackup(db: DemacDatabase, fromSupabaseSync: boolean): string | null {
  saveLocalDatabase(db);
  if (fromSupabaseSync) {
    const now = new Date().toISOString();
    saveSyncMeta({ lastSupabaseSyncAt: now, hasSupabaseBackup: true });
    return now;
  }
  return getSyncMeta().lastSupabaseSyncAt;
}

export function clearLocalDatabase(): DemacDatabase {
  saveLocalDatabase(EMPTY_DATABASE);
  saveSyncMeta({ lastSupabaseSyncAt: null, hasSupabaseBackup: false });
  return EMPTY_DATABASE;
}

export function getActiveStorageMode(): StorageMode {
  return isSupabaseConfigured() ? 'supabase' : 'local';
}

export function mapRowToArea(a: Record<string, unknown>): AreaPlanta {
  return {
    id: String(a.id || ''),
    codigo: String(a.codigo || ''),
    nombre: String(a.nombre || ''),
    responsableArea: String(a.responsable_area || ''),
    descripcion: String(a.descripcion || ''),
    activa: a.activa !== false,
    creadoEn: String(a.creado_en || new Date().toISOString()),
  };
}

export function mapRowToEquipo(e: Record<string, unknown>): EquipoPlanta {
  return {
    id: String(e.id || ''),
    codigo: String(e.codigo || ''),
    nombre: String(e.nombre || ''),
    areaId: String(e.area_id || ''),
    linea: String(e.linea || ''),
    criticidad: (e.criticidad as EquipoPlanta['criticidad']) || 'Media',
    estado: (e.estado as EquipoPlanta['estado']) || 'Operativo',
    creadoEn: String(e.creado_en || new Date().toISOString()),
  };
}

export function mapRowToTarjeta(
  t: Record<string, unknown>,
  areaNameById: Map<string, string>,
  equipoNameById: Map<string, string>
): TarjetaDemac {
  const id = String(t.id || '');
  return normalizeTarjeta(
    {
      id,
      codigo: String(t.codigo || ''),
      tipo: t.tipo as TarjetaTipo,
      fecha: typeof t.fecha === 'string' ? t.fecha : undefined,
      area: typeof t.area === 'string' ? t.area : '',
      linea: typeof t.linea === 'string' ? t.linea : '',
      equipo: typeof t.equipo === 'string' ? t.equipo : '',
      ubicacion: typeof t.ubicacion === 'string' ? t.ubicacion : '',
      areaId: typeof t.area_id === 'string' && t.area_id ? t.area_id : undefined,
      equipoId: typeof t.equipo_id === 'string' && t.equipo_id ? t.equipo_id : undefined,
      lugarDificilAcceso:
        typeof t.lugar_dificil_acceso === 'string' ? t.lugar_dificil_acceso : '',
      actividadDificultad:
        typeof t.actividad_dificultad === 'string' ? t.actividad_dificultad : '',
      ubicacionFuente: typeof t.ubicacion_fuente === 'string' ? t.ubicacion_fuente : '',
      tipoContaminacion: typeof t.tipo_contaminacion === 'string' ? t.tipo_contaminacion : '',
      descripcion: String(t.descripcion || ''),
      contramedida: typeof t.contramedida === 'string' ? t.contramedida : '',
      responsable: typeof t.responsable === 'string' ? t.responsable : '',
      fechaCompromiso:
        typeof t.fecha_compromiso === 'string' ? t.fecha_compromiso : undefined,
      estado: normalizeTarjetaEstado(typeof t.estado === 'string' ? t.estado : undefined),
      observaciones: typeof t.observaciones === 'string' ? t.observaciones : '',
      fotoAntes: typeof t.foto_antes === 'string' ? t.foto_antes : undefined,
      fotoDespues: typeof t.foto_despues === 'string' ? t.foto_despues : undefined,
      fechaCierre: typeof t.fecha_cierre === 'string' ? t.fecha_cierre : undefined,
      lila: (t.lila as TarjetaDemac['lila']) ?? undefined,
      epp: (t.epp as TarjetaDemac['epp']) ?? undefined,
      herramientasMateriales:
        (t.herramientas_materiales as TarjetaDemac['herramientasMateriales']) ?? undefined,
      ecrs: (t.ecrs as TarjetaDemac['ecrs']) ?? undefined,
      seguridad: (t.seguridad as TarjetaDemac['seguridad']) ?? undefined,
      esPrueba: t.es_prueba === true || isTestRecordId(id),
      actualizadoEn: typeof t.actualizado_en === 'string' ? t.actualizado_en : undefined,
    },
    areaNameById,
    equipoNameById
  );
}

export function mapRowToMejora(
  m: Record<string, unknown>,
  areaMap: Map<string, string>,
  eqMap: Map<string, string>
): MejoraDemac {
  const areaId = typeof m.area_id === 'string' && m.area_id ? m.area_id : undefined;
  const equipoId = typeof m.equipo_id === 'string' && m.equipo_id ? m.equipo_id : undefined;
  return {
    id: String(m.id || ''),
    codigo: String(m.codigo || ''),
    titulo: String(m.titulo || ''),
    tarjetaRelacionadaId:
      typeof m.tarjeta_relacionada_id === 'string' ? m.tarjeta_relacionada_id : undefined,
    areaId,
    equipoId,
    area: areaId ? areaMap.get(areaId) : undefined,
    equipo: equipoId ? eqMap.get(equipoId) : undefined,
    descripcionProblema: String(m.descripcion_problema || ''),
    solucionImplementada: String(m.solucion_implementada || ''),
    ahorroTiempoMin: Number(m.ahorro_tiempo_min || 0),
    ahorroCostoMensual: Number(m.ahorro_costo_mensual || 0),
    responsable: String(m.responsable || ''),
    estado: (m.estado as MejoraDemac['estado']) || 'Planificada',
    progreso: Number(m.progreso || 0),
    fechaInicio: normalizeDateOnly(m.fecha_inicio) || new Date().toISOString().slice(0, 10),
    fechaObjetivo: normalizeDateOnly(m.fecha_objetivo) || new Date().toISOString().slice(0, 10),
    fotoAntes: typeof m.foto_antes === 'string' ? m.foto_antes : undefined,
    fotoDespues: typeof m.foto_despues === 'string' ? m.foto_despues : undefined,
    actualizadoEn: String(m.actualizado_en || new Date().toISOString()),
  };
}

export function mapRowToEstandarLila(
  l: Record<string, unknown>,
  areaMap: Map<string, string>,
  eqMap: Map<string, string>
): EstandarLila {
  const areaId = typeof l.area_id === 'string' && l.area_id ? l.area_id : undefined;
  const equipoId = typeof l.equipo_id === 'string' && l.equipo_id ? l.equipo_id : undefined;
  return {
    id: String(l.id || ''),
    codigo: String(l.codigo || ''),
    areaId,
    equipoId,
    area: areaId ? areaMap.get(areaId) : undefined,
    equipo: equipoId ? eqMap.get(equipoId) : undefined,
    categoria: (l.categoria as EstandarLila['categoria']) || 'Limpieza',
    actividad: String(l.actividad || ''),
    criterioEstandar: String(l.criterio_estandar || ''),
    metodoHerramienta: String(l.metodo_herramienta || ''),
    frecuencia: (l.frecuencia as EstandarLila['frecuencia']) || 'Diaria',
    tiempoMinutos: Number(l.tiempo_minutos || 5),
    seguridadEpp: String(l.seguridad_epp || ''),
    activo: l.activo !== false,
    creadoEn: String(l.creado_en || new Date().toISOString()),
  };
}

export function mapRowToEjecucionLila(ej: Record<string, unknown>): RegistroEjecucionLila {
  return {
    id: String(ej.id || ''),
    estandarId: String(ej.estandar_id || ''),
    fecha: normalizeDateOnly(ej.fecha) || new Date().toISOString().slice(0, 10),
    turno: (ej.turno as RegistroEjecucionLila['turno']) || 'Turno A',
    ejecutadoPor: String(ej.ejecutado_por || ''),
    cumplido: Boolean(ej.cumplido),
    observacion: typeof ej.observacion === 'string' && ej.observacion ? ej.observacion : undefined,
  };
}

export async function loadDatabase(): Promise<{
  db: DemacDatabase;
  mode: StorageMode;
  cloudError?: string;
  dataOrigin: DataOrigin;
  lastSyncedAt: string | null;
  offlineFallback?: boolean;
}> {
  const syncMeta = getSyncMeta();
  const diag = diagnoseSupabaseConfig();
  if (diag.blockingError) {
    return {
      db: loadLocalDatabase(),
      mode: diag.source === 'none' ? 'local' : 'supabase',
      cloudError: `${diag.blockingError} Mostrando último respaldo local disponible en este dispositivo.`,
      dataOrigin: diag.source === 'none' ? 'local-only' : 'local-backup',
      lastSyncedAt: syncMeta.lastSupabaseSyncAt,
      offlineFallback: diag.source !== 'none',
    };
  }

  const cfg = getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return {
      db: loadLocalDatabase(),
      mode: 'local',
      dataOrigin: 'local-only',
      lastSyncedAt: null,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      db: loadLocalDatabase(),
      mode: 'supabase',
      cloudError:
        'Sin conexión a Internet. Se conserva y muestra el respaldo local de contingencia sin modificar datos existentes.',
      dataOrigin: 'local-backup',
      lastSyncedAt: syncMeta.lastSupabaseSyncAt,
      offlineFallback: true,
    };
  }

  const client = createSupabaseInstance(cfg);
  if (!client) {
    return {
      db: loadLocalDatabase(),
      mode: 'supabase',
      cloudError:
        'La configuración de Supabase no es válida. Verifique que VITE_SUPABASE_URL sea https://PROJECT_REF.supabase.co y que la Publishable / Anon Key corresponda al mismo proyecto.',
      dataOrigin: 'local-backup',
      lastSyncedAt: syncMeta.lastSupabaseSyncAt,
      offlineFallback: true,
    };
  }

  try {
    const [areasRes, equiposRes, tarjetasRes, mejorasRes, estandaresRes, ejecucionesRes] =
      await Promise.all([
        client.from('demac_areas').select('*').order('codigo', { ascending: true }),
        client.from('demac_equipos').select('*').order('codigo', { ascending: true }),
        client.from('demac_tarjetas').select('*').order('fecha', { ascending: false }),
        client.from('demac_mejoras').select('*').order('codigo', { ascending: true }),
        client.from('demac_lila_estandares').select('*').order('codigo', { ascending: true }),
        client.from('demac_lila_ejecuciones').select('*').order('fecha', { ascending: false }),
      ]);

    const tableErrors: string[] = [];
    if (tarjetasRes.error) {
      tableErrors.push(formatSupabaseError(tarjetasRes.error, 'consultar demac_tarjetas'));
    }
    if (areasRes.error) {
      tableErrors.push(`demac_areas: ${areasRes.error.message}`);
    }
    if (equiposRes.error) {
      tableErrors.push(`demac_equipos: ${equiposRes.error.message}`);
    }
    if (mejorasRes.error) {
      tableErrors.push(`demac_mejoras: ${mejorasRes.error.message}`);
    }
    if (estandaresRes.error) {
      tableErrors.push(`demac_lila_estandares: ${estandaresRes.error.message}`);
    }
    if (ejecucionesRes.error) {
      tableErrors.push(`demac_lila_ejecuciones: ${ejecucionesRes.error.message}`);
    }

    // Si demac_tarjetas falló por completo, no sobrescribimos respaldo local ni ocultamos el error
    if (tarjetasRes.error) {
      return {
        db: loadLocalDatabase(),
        mode: 'supabase',
        cloudError: `${tableErrors.join(' · ')} Mostrando respaldo local de contingencia sin sobrescribir datos.`,
        dataOrigin: 'local-backup',
        lastSyncedAt: syncMeta.lastSupabaseSyncAt,
        offlineFallback: true,
      };
    }

    const localFallback = loadLocalDatabase();

    const areas: AreaPlanta[] = !areasRes.error
      ? (areasRes.data || []).map((a) => mapRowToArea(a as Record<string, unknown>))
      : localFallback.areas;

    const equipos: EquipoPlanta[] = !equiposRes.error
      ? (equiposRes.data || []).map((e) => mapRowToEquipo(e as Record<string, unknown>))
      : localFallback.equipos;

    const areaMap = new Map(areas.map((a) => [a.id, a.nombre]));
    const eqMap = new Map(equipos.map((e) => [e.id, e.nombre]));

    const tarjetas: TarjetaDemac[] = (tarjetasRes.data || []).map((t) =>
      mapRowToTarjeta(t as Record<string, unknown>, areaMap, eqMap)
    );

    const mejoras: MejoraDemac[] = !mejorasRes.error
      ? (mejorasRes.data || []).map((m) =>
          mapRowToMejora(m as Record<string, unknown>, areaMap, eqMap)
        )
      : localFallback.mejoras;

    const estandaresLila: EstandarLila[] = !estandaresRes.error
      ? (estandaresRes.data || []).map((l) =>
          mapRowToEstandarLila(l as Record<string, unknown>, areaMap, eqMap)
        )
      : localFallback.estandaresLila;

    const ejecucionesLila: RegistroEjecucionLila[] = !ejecucionesRes.error
      ? (ejecucionesRes.data || []).map((ej) =>
          mapRowToEjecucionLila(ej as Record<string, unknown>)
        )
      : localFallback.ejecucionesLila;

    const db: DemacDatabase = {
      areas,
      equipos,
      tarjetas,
      mejoras,
      estandaresLila,
      ejecucionesLila,
    };

    const syncedAt = saveLocalBackup(db, true);
    const notices: string[] = [];
    if (diag.source === 'env' && diag.startupWarning) {
      notices.push(diag.startupWarning);
    }
    if (tableErrors.length > 0) {
      notices.push(
        `Tarjetas cargadas desde Supabase, pero hubo advertencias en tablas secundarias: ${tableErrors.join(' · ')}`
      );
    }
    return {
      db,
      mode: 'supabase',
      cloudError: notices.length > 0 ? notices.join(' · ') : undefined,
      dataOrigin: 'supabase-synced',
      lastSyncedAt: syncedAt,
      offlineFallback: false,
    };
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Error de red';
    return {
      db: loadLocalDatabase(),
      mode: 'supabase',
      cloudError: `No se pudo conectar con Supabase (${detail}). Se conserva y muestra el respaldo local de contingencia.`,
      dataOrigin: 'local-backup',
      lastSyncedAt: syncMeta.lastSupabaseSyncAt,
      offlineFallback: true,
    };
  }
}

export async function saveTarjetaToSupabase(
  tarjeta: TarjetaDemac,
  options?: { isNew?: boolean }
): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) {
    return { ok: false, message: 'Supabase no está configurado en este navegador.' };
  }
  const row = mapTarjetaToRow(tarjeta);
  const { es_prueba: _omitEsPrueba, ...legacyRow } = row;
  const toRaw = (e: SupabaseRawError): SupabaseRawError => ({
    code: e.code,
    message: e.message,
    details: e.details,
    hint: e.hint,
  });

  try {
    if (options?.isNew === true) {
      let { error } = await client.from('demac_tarjetas').insert(row);
      if (isMissingEsPruebaColumnError(error)) {
        const retry = await client.from('demac_tarjetas').insert(legacyRow);
        error = retry.error;
      }
      if (error) {
        console.error('[DEMAC saveTarjetaToSupabase INSERT failed]', {
          id: row.id,
          codigo: row.codigo,
          tipo: row.tipo,
          fecha: row.fecha,
          estado: row.estado,
          error: toRaw(error),
        });
        return {
          ok: false,
          message: formatSupabaseError(error, 'guardar la tarjeta en demac_tarjetas'),
          isRlsError: isSupabaseRlsError(error),
          rawError: toRaw(error),
        };
      }
      return { ok: true };
    }

    if (options?.isNew === false) {
      let { data, error } = await client
        .from('demac_tarjetas')
        .update(row)
        .eq('id', tarjeta.id)
        .select('id');
      if (isMissingEsPruebaColumnError(error)) {
        const retry = await client
          .from('demac_tarjetas')
          .update(legacyRow)
          .eq('id', tarjeta.id)
          .select('id');
        data = retry.data;
        error = retry.error;
      }
      if (error) {
        console.error('[DEMAC saveTarjetaToSupabase UPDATE failed]', {
          id: row.id,
          codigo: row.codigo,
          error: toRaw(error),
        });
        return {
          ok: false,
          message: formatSupabaseError(error, 'actualizar la tarjeta en demac_tarjetas'),
          isRlsError: isSupabaseRlsError(error),
          rawError: toRaw(error),
        };
      }
      if (data && data.length > 0) {
        return { ok: true };
      }
    }

    let { error } = await client
      .from('demac_tarjetas')
      .upsert(row, { onConflict: 'id' });
    if (isMissingEsPruebaColumnError(error)) {
      const retry = await client
        .from('demac_tarjetas')
        .upsert(legacyRow, { onConflict: 'id' });
      error = retry.error;
    }
    if (error) {
      console.error('[DEMAC saveTarjetaToSupabase UPSERT failed]', {
        id: row.id,
        codigo: row.codigo,
        error: toRaw(error),
      });
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar la tarjeta en demac_tarjetas'),
        isRlsError: isSupabaseRlsError(error),
        rawError: toRaw(error),
      };
    }
    return { ok: true };
  } catch (err) {
    console.error('[DEMAC saveTarjetaToSupabase Network/Exception]', err);
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Error de red al guardar la tarjeta en Supabase: ${err.message}`
          : 'Error de red al guardar la tarjeta en Supabase.',
    };
  }
}

export async function saveAreaToSupabase(area: AreaPlanta): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) return { ok: false, message: 'Supabase no está configurado.' };
  try {
    const { error } = await client
      .from('demac_areas')
      .upsert(mapAreaToRow(area), { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar el área'),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al guardar el área.',
    };
  }
}

export async function saveEquipoToSupabase(equipo: EquipoPlanta): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) return { ok: false, message: 'Supabase no está configurado.' };
  try {
    const { error } = await client
      .from('demac_equipos')
      .upsert(mapEquipoToRow(equipo), { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar el equipo'),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al guardar el equipo.',
    };
  }
}

export async function saveMejoraToSupabase(mejora: MejoraDemac): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) return { ok: false, message: 'Supabase no está configurado.' };
  try {
    const { error } = await client
      .from('demac_mejoras')
      .upsert(mapMejoraToRow(mejora), { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar la mejora'),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al guardar la mejora.',
    };
  }
}

export async function saveEstandarLilaToSupabase(estandar: EstandarLila): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) return { ok: false, message: 'Supabase no está configurado.' };
  try {
    const { error } = await client
      .from('demac_lila_estandares')
      .upsert(mapEstandarLilaToRow(estandar), { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar el estándar LILA'),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al guardar el estándar LILA.',
    };
  }
}

export async function saveEjecucionLilaToSupabase(
  ejecucion: RegistroEjecucionLila
): Promise<CloudWriteResult> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) return { ok: false, message: 'Supabase no está configurado.' };
  try {
    const { error } = await client
      .from('demac_lila_ejecuciones')
      .upsert(mapEjecucionLilaToRow(ejecucion), { onConflict: 'id' });
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, 'guardar la ejecución LILA'),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error de red al guardar la ejecución LILA.',
    };
  }
}

export async function syncFullDatabaseToSupabase(db: DemacDatabase): Promise<{ ok: boolean; message: string }> {
  const cfg = getSavedSupabaseConfig();
  const client = createSupabaseInstance(cfg);
  if (!client) {
    return { ok: false, message: 'Supabase no está configurado.' };
  }

  try {
    if (db.areas.length > 0) {
      const { error } = await client
        .from('demac_areas')
        .upsert(db.areas.map(mapAreaToRow), { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
    }

    if (db.equipos.length > 0) {
      const { error } = await client
        .from('demac_equipos')
        .upsert(db.equipos.map(mapEquipoToRow), { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
    }

    if (db.tarjetas.length > 0) {
      const rows = db.tarjetas.map(mapTarjetaToRow);
      let { error } = await client
        .from('demac_tarjetas')
        .upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
      if (isMissingEsPruebaColumnError(error)) {
        const legacyRows = rows.map(({ es_prueba: _omit, ...rest }) => rest);
        const retry = await client
          .from('demac_tarjetas')
          .upsert(legacyRows, { onConflict: 'id', ignoreDuplicates: true });
        error = retry.error;
      }
      if (error) throw error;
    }

    if (db.mejoras.length > 0) {
      const { error } = await client
        .from('demac_mejoras')
        .upsert(db.mejoras.map(mapMejoraToRow), { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;
    }

    if (db.estandaresLila.length > 0) {
      const { error } = await client
        .from('demac_lila_estandares')
        .upsert(db.estandaresLila.map(mapEstandarLilaToRow), {
          onConflict: 'id',
          ignoreDuplicates: true,
        });
      if (error) throw error;
    }

    if (db.ejecucionesLila.length > 0) {
      const { error } = await client
        .from('demac_lila_ejecuciones')
        .upsert(db.ejecucionesLila.map(mapEjecucionLilaToRow), {
          onConflict: 'id',
          ignoreDuplicates: true,
        });
      if (error) throw error;
    }

    return {
      ok: true,
      message: 'Registros nuevos sincronizados con Supabase sin sobrescribir los existentes.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Error al sincronizar con Supabase.',
    };
  }
}

export async function deleteTestTarjetaFromSupabase(
  tarjeta: {
    id: string;
    esPrueba?: boolean | null;
  },
  options?: { legacyAdminConfirmed?: boolean }
): Promise<CloudWriteResult> {
  const isMarkedTest = isTestTarjeta(tarjeta);
  const legacyConfirmed = Boolean(options?.legacyAdminConfirmed);

  if (!isMarkedTest && !legacyConfirmed) {
    return {
      ok: false,
      message:
        'Solo se permite eliminar tarjetas identificadas como prueba o confirmadas individualmente por el administrador. Las tarjetas reales LDA y FDC están protegidas.',
    };
  }

  const cfg = getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return { ok: false, message: 'Supabase no está configurado.' };
  }
  const client = createSupabaseInstance(cfg);
  if (!client) {
    return { ok: false, message: 'No se pudo inicializar el cliente Supabase.' };
  }

  const toRaw = (e: SupabaseRawError): SupabaseRawError => ({
    code: e.code,
    message: e.message,
    details: e.details,
    hint: e.hint,
  });

  try {
    let missingEsPruebaColumn = false;

    // Si es un registro antiguo sin es_prueba = true confirmado individualmente por el administrador,
    // marcamos primero ese ID específico como es_prueba = true para cumplir la política RLS DELETE.
    if (legacyConfirmed) {
      const { error: markErr } = await client
        .from('demac_tarjetas')
        .update({ es_prueba: true })
        .eq('id', tarjeta.id);

      if (isMissingEsPruebaColumnError(markErr)) {
        missingEsPruebaColumn = true;
      } else if (markErr) {
        return {
          ok: false,
          message: formatSupabaseError(markErr, 'identificar el registro para eliminación en demac_tarjetas'),
          isRlsError: isSupabaseRlsError(markErr),
          rawError: toRaw(markErr),
        };
      }
    }

    let deleteRes = missingEsPruebaColumn
      ? await client.from('demac_tarjetas').delete().eq('id', tarjeta.id).select('id')
      : await client
          .from('demac_tarjetas')
          .delete()
          .eq('id', tarjeta.id)
          .eq('es_prueba', true)
          .select('id');

    if (isMissingEsPruebaColumnError(deleteRes.error)) {
      missingEsPruebaColumn = true;
      deleteRes = await client
        .from('demac_tarjetas')
        .delete()
        .eq('id', tarjeta.id)
        .select('id');
    }

    // Si el registro ya era detectado como prueba (p.ej. id test_*) pero en BD seguía con es_prueba = false,
    // actualizamos es_prueba = true en ese único ID y reintentamos el DELETE.
    if (
      !deleteRes.error &&
      (!deleteRes.data || deleteRes.data.length === 0) &&
      !missingEsPruebaColumn &&
      isMarkedTest &&
      !legacyConfirmed
    ) {
      const { error: backfillErr } = await client
        .from('demac_tarjetas')
        .update({ es_prueba: true })
        .eq('id', tarjeta.id);

      if (!backfillErr) {
        deleteRes = await client
          .from('demac_tarjetas')
          .delete()
          .eq('id', tarjeta.id)
          .eq('es_prueba', true)
          .select('id');
      }
    }

    if (deleteRes.error) {
      return {
        ok: false,
        message: formatSupabaseError(deleteRes.error, 'eliminar la tarjeta en demac_tarjetas'),
        isRlsError: isSupabaseRlsError(deleteRes.error),
        rawError: toRaw(deleteRes.error),
      };
    }

    if (!deleteRes.data || deleteRes.data.length === 0) {
      const checkRes = await client
        .from('demac_tarjetas')
        .select(missingEsPruebaColumn ? 'id' : 'id, es_prueba')
        .eq('id', tarjeta.id)
        .maybeSingle();

      if (checkRes.error) {
        return {
          ok: false,
          isRlsError: true,
          message: formatSupabaseError(
            checkRes.error,
            'verificar la eliminación en demac_tarjetas'
          ),
          rawError: toRaw(checkRes.error),
        };
      }

      if (!checkRes.data) {
        // El registro ya no existe en Supabase
        return { ok: true };
      }

      const rowCheck = checkRes.data as { id?: string; es_prueba?: boolean };
      const diagCause =
        !missingEsPruebaColumn && rowCheck.es_prueba !== true
          ? `el registro id=${tarjeta.id} permanece con es_prueba = false en Supabase`
          : `la política RLS FOR DELETE en public.demac_tarjetas bloqueó la eliminación para el rol anon (0 filas afectadas para id=${tarjeta.id})`;

      return {
        ok: false,
        isRlsError: true,
        message: `Supabase rechazó la eliminación (DELETE): ${diagCause}. Ejecute el script SQL de políticas RLS en Base de Datos.`,
      };
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Error de red al eliminar la tarjeta en Supabase: ${err.message}`
          : 'Error de red al eliminar la tarjeta en Supabase.',
    };
  }
}

export async function deleteRecordFromSupabase(
  table:
    | 'demac_areas'
    | 'demac_equipos'
    | 'demac_tarjetas'
    | 'demac_mejoras'
    | 'demac_lila_estandares'
    | 'demac_lila_ejecuciones',
  id: string
): Promise<CloudWriteResult> {
  if (table === 'demac_tarjetas') {
    return deleteTestTarjetaFromSupabase({ id });
  }
  const cfg = getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return { ok: false, message: 'Supabase no está configurado.' };
  }
  const client = createSupabaseInstance(cfg);
  if (!client) {
    return { ok: false, message: 'No se pudo inicializar el cliente Supabase.' };
  }
  try {
    const { error } = await client.from(table).delete().eq('id', id);
    if (error) {
      return {
        ok: false,
        message: formatSupabaseError(error, `eliminar el registro en ${table}`),
        isRlsError: isSupabaseRlsError(error),
      };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      message:
        err instanceof Error
          ? `Error de red al eliminar en Supabase: ${err.message}`
          : 'Error de red al eliminar en Supabase.',
    };
  }
}
export interface TestRecordsBatchDeletePayload {
  tarjetas: string[];
  tarjetaFlags?: Record<string, boolean>;
  mejoras: string[];
  estandaresLila: string[];
  ejecucionesLila: string[];
}

export async function deleteTestRecordsBatchFromSupabase(
  payload: TestRecordsBatchDeletePayload
): Promise<CloudWriteResult & { deletedCount: number }> {
  const safeEjecuciones = payload.ejecucionesLila.filter((id) => isTestRecordId(id));
  const safeEstandares = payload.estandaresLila.filter((id) => isTestRecordId(id));
  const safeMejoras = payload.mejoras.filter((id) => isTestRecordId(id));
  const safeTarjetas = payload.tarjetas.filter(
    (id) => isTestRecordId(id) || Boolean(payload.tarjetaFlags?.[id])
  );

  const totalCount =
    safeEjecuciones.length + safeEstandares.length + safeMejoras.length + safeTarjetas.length;

  if (totalCount === 0) {
    return {
      ok: false,
      deletedCount: 0,
      message: 'No se seleccionaron registros de prueba válidos para eliminar.',
    };
  }

  const cfg = getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    return {
      ok: false,
      deletedCount: 0,
      message: 'Supabase no está configurado.',
    };
  }

  const client = createSupabaseInstance(cfg);
  if (!client) {
    return {
      ok: false,
      deletedCount: 0,
      message: 'No se pudo inicializar el cliente Supabase.',
    };
  }

  try {
    if (safeEjecuciones.length > 0) {
      const { error } = await client
        .from('demac_lila_ejecuciones')
        .delete()
        .in('id', safeEjecuciones);
      if (error) {
        return {
          ok: false,
          deletedCount: 0,
          message: formatSupabaseError(error, 'eliminar ejecuciones LILA de prueba'),
        };
      }
    }

    if (safeEstandares.length > 0) {
      const { error } = await client
        .from('demac_lila_estandares')
        .delete()
        .in('id', safeEstandares);
      if (error) {
        return {
          ok: false,
          deletedCount: 0,
          message: formatSupabaseError(error, 'eliminar estándares LILA de prueba'),
        };
      }
    }

    if (safeMejoras.length > 0) {
      const { error } = await client.from('demac_mejoras').delete().in('id', safeMejoras);
      if (error) {
        return {
          ok: false,
          deletedCount: 0,
          message: formatSupabaseError(error, 'eliminar mejoras de prueba'),
        };
      }
    }

    if (safeTarjetas.length > 0) {
      let { data, error } = await client
        .from('demac_tarjetas')
        .delete()
        .in('id', safeTarjetas)
        .eq('es_prueba', true)
        .select('id');

      if (isMissingEsPruebaColumnError(error)) {
        const legacyIds = safeTarjetas.filter((id) => isTestRecordId(id));
        if (legacyIds.length !== safeTarjetas.length) {
          return {
            ok: false,
            deletedCount: 0,
            message:
              'Falta la columna es_prueba en public.demac_tarjetas. Ejecute la migración SQL en Base de Datos antes de eliminar tarjetas de prueba.',
          };
        }
        const fallback = await client
          .from('demac_tarjetas')
          .delete()
          .in('id', legacyIds)
          .like('id', 'test\\_%')
          .select('id');
        data = fallback.data;
        error = fallback.error;
      }

      if (error) {
        return {
          ok: false,
          deletedCount: 0,
          isRlsError: isSupabaseRlsError(error),
          message: formatSupabaseError(error, 'eliminar tarjetas de prueba'),
        };
      }
      if (!data || data.length === 0) {
        return {
          ok: false,
          deletedCount: 0,
          isRlsError: true,
          message:
            'No se confirmó la eliminación de las tarjetas de prueba en Supabase (verifique es_prueba = true y la política RLS DELETE).',
        };
      }
    }

    return { ok: true, deletedCount: totalCount };
  } catch (err) {
    return {
      ok: false,
      deletedCount: 0,
      message:
        err instanceof Error
          ? `Error de red al eliminar registros de prueba en Supabase: ${err.message}`
          : 'Error de red al eliminar registros de prueba en Supabase.',
    };
  }
}
export async function uploadDemacPhoto(
  blob: Blob,
  dataUrl: string,
  folder: string,
  fileName: string
): Promise<string> {
  const cfg = getSavedSupabaseConfig();
  if (isSupabaseConfigured(cfg)) {
    const client = createSupabaseInstance(cfg);
    if (client) {
      const uploadedUrl = await uploadImageToSupabase(client, cfg.bucket, folder, fileName, blob);
      if (uploadedUrl) return uploadedUrl;
    }
  }
  return dataUrl;
}
