export type ModuleKey =
  | 'dashboard'
  | 'lda'
  | 'fdc'
  | 'registro-general'
  | 'mejoras'
  | 'lila'
  | 'areas-equipos'
  | 'informes';

export type TarjetaTipo = 'LDA' | 'FDC';
export type TarjetaEstado = 'Pendiente' | 'En proceso' | 'Solucionado';
export type NivelCriticidad = 'Baja' | 'Media' | 'Alta';
export type TurnoPlanta = 'Turno A (Mañana)' | 'Turno B (Tarde)' | 'Turno C (Noche)';

export type EstadoEquipo = 'Operativo' | 'En Mantención' | 'Detenido';

export interface AreaPlanta {
  id: string;
  codigo: string;
  nombre: string;
  responsableArea: string;
  descripcion: string;
  activa: boolean;
  creadoEn: string;
}

export interface EquipoPlanta {
  id: string;
  codigo: string;
  nombre: string;
  areaId: string;
  linea: string;
  criticidad: NivelCriticidad;
  estado: EstadoEquipo;
  creadoEn: string;
}

// ==========================================
// 2. LILA INTEGRADO EN TARJETAS LDA Y FDC
// ==========================================

export type LilaApartadoKey = 'limpieza' | 'inspeccion' | 'lubricacion' | 'ajuste';

export interface LilaLimpiezaActividad {
  id: string;
  actividadLimpieza: string;
  lugarPunto: string;
  procedimiento: string;
  herramientasNecesarias: string;
  productosMateriales: string;
  frecuencia: string;
  tiempoEstimado: string;
}

export interface LilaInspeccionActividad {
  id: string;
  elementoInspeccionar: string;
  puntoInspeccion: string;
  condicionVerificar: string;
  metodoInspeccion: string;
  frecuencia: string;
  tiempoEstimado: string;
}

export interface LilaLubricacionActividad {
  id: string;
  equipoComponente: string;
  puntoLubricacion: string;
  tipoLubricante: string;
  cantidadRequerida: string;
  frecuencia: string;
  herramientasNecesarias: string;
}

export interface LilaAjusteActividad {
  id: string;
  elementoAjuste: string;
  tipoAjuste: string;
  procedimiento: string;
  herramientasNecesarias: string;
  frecuenciaRevision: string;
}

export type FdcLilaActividadOpcion =
  | 'Fuga de producto'
  | 'Derrame de producto'
  | 'Acumulación de polvo'
  | 'Otro';

export interface TarjetaLilaData {
  seleccionados: LilaApartadoKey[];
  limpieza: LilaLimpiezaActividad[];
  inspeccion: LilaInspeccionActividad[];
  lubricacion: LilaLubricacionActividad[];
  ajuste: LilaAjusteActividad[];
  // Actividades LILA integradas exclusivas para tarjeta FDC
  fdcActividades?: FdcLilaActividadOpcion[];
  fdcOtraActividad?: string;
}

// ==========================================
// 3. ELEMENTOS DE PROTECCIÓN PERSONAL (EPP)
// ==========================================

export type EppOpcion =
  | 'Casco'
  | 'Lentes de seguridad'
  | 'Guantes de seguridad'
  | 'Guantes de protección química'
  | 'Protección auditiva'
  | 'Mascarilla'
  | 'Respirador'
  | 'Calzado de seguridad'
  | 'Ropa de trabajo'
  | 'Protección facial'
  | 'Arnés'
  | 'Otros';

export interface TarjetaEppData {
  seleccionados: EppOpcion[];
  otrosEpp: string;
  observaciones: string;
}

// ==========================================
// 4. HERRAMIENTAS Y MATERIALES
// ==========================================

export interface HerramientaMaterialItem {
  id: string;
  nombre: string;
  tipo: string;
  cantidad: string;
  observaciones: string;
}

// ==========================================
// 5. METODOLOGÍA ECRS INTEGRADA
// ==========================================

export type EcrsTipo = 'E' | 'C' | 'R' | 'S';

export type EcrsEstadoMejora =
  | 'Propuesta'
  | 'Pendiente de aprobación'
  | 'En ejecución'
  | 'Implementada';

export interface EcrsStrategyItem {
  problemaResolver: string;
  accionMejora: string;
  materialesNecesarios: string;
  responsable: string;
  tiempoEstimado: string;
  estado: EcrsEstadoMejora;
  resultado: string;
  fotoAntes?: string;
  fotoDespues?: string;
}

// Estructuras previas mantenidas como opcionales para retrocompatibilidad
export interface EcrsEliminarData {
  problemaEliminar: string;
  elementoCausaEliminar: string;
  accionPropuesta: string;
  descripcionMejora: string;
  fotoReferencia?: string;
}

export interface EcrsContenerData {
  comoEvitarExtension: string;
  medidaContencion: string;
  alcanceAccion: '' | 'Temporal' | 'Permanente';
  descripcionMejora: string;
  fotoReferencia?: string;
}

export interface EcrsReemplazarData {
  elementoReemplazar: string;
  motivoReemplazo: string;
  alternativa: string;
  descripcionMejora: string;
  fotoReferencia?: string;
}

export interface EcrsSimplificarData {
  comoFacilitarActividad: string;
  comoReducirTiempo: string;
  comoMejorarAcceso: string;
  modificacionSimplificacion: string;
  descripcionMejora: string;
  fotoReferencia?: string;
}

export interface EcrsEvaluacionMejora {
  problemaInicial: string;
  solucionPropuesta: string;
  clasificacionEcrs: string;
  materialesNecesarios: string;
  herramientasNecesarias: string;
  eppRequerido: string;
  tiempoEstimado: string;
  responsable: string;
  estado: EcrsEstadoMejora;
  fechaImplementacion: string;
  resultadoObtenido: string;
  fotoAntes?: string;
  fotoDespues?: string;
}

export interface EcrsAnalysis {
  seleccionadas: EcrsTipo[];
  estrategias?: Partial<Record<EcrsTipo, EcrsStrategyItem>>;
  // Campos legados opcionales
  eliminar?: EcrsEliminarData;
  contener?: EcrsContenerData;
  reemplazar?: EcrsReemplazarData;
  simplificar?: EcrsSimplificarData;
  evaluacion?: EcrsEvaluacionMejora;
}

// ==========================================
// 6. SEGURIDAD OPERATIVA EN LA TARJETA
// ==========================================

export interface TarjetaSeguridadData {
  bloqueoLoto: boolean;
  equipoDetenido: boolean;
  medidasSeguridad: string;
}

// ==========================================
// TARJETA DIGITAL COMPLETA (LDA / FDC)
// ==========================================

export interface TarjetaDemac {
  id: string;
  codigo: string;
  tipo: TarjetaTipo;
  fecha: string;
  area: string;
  linea?: string;
  equipo: string;
  ubicacion?: string;
  areaId?: string;
  equipoId?: string;
  // Campos específicos LDA
  lugarDificilAcceso?: string;
  actividadDificultad?: string;
  // Campos específicos FDC
  ubicacionFuente?: string;
  tipoContaminacion?: string;
  // Problema y fotografía inicial
  descripcion: string;
  contramedida?: string;
  fotoAntes?: string;
  fotoDespues?: string;
  // Secciones integradas
  lila?: TarjetaLilaData;
  epp?: TarjetaEppData;
  herramientasMateriales?: HerramientaMaterialItem[];
  ecrs?: EcrsAnalysis;
  seguridad?: TarjetaSeguridadData;
  // Seguimiento de la tarjeta
  responsable?: string;
  fechaCompromiso?: string;
  estado: TarjetaEstado;
  fechaCierre?: string;
  observaciones?: string;
  esPrueba?: boolean;
  actualizadoEn: string;
}

export type MejoraEstado = 'Planificada' | 'En Ejecución' | 'Validada' | 'Estandarizada';

export interface MejoraDemac {
  id: string;
  codigo: string;
  titulo: string;
  tarjetaRelacionadaId?: string;
  areaId?: string;
  equipoId?: string;
  area?: string;
  equipo?: string;
  descripcionProblema: string;
  solucionImplementada: string;
  ahorroTiempoMin: number;
  ahorroCostoMensual: number;
  responsable: string;
  estado: MejoraEstado;
  progreso: number;
  fechaInicio: string;
  fechaObjetivo: string;
  fotoAntes?: string;
  fotoDespues?: string;
  actualizadoEn: string;
}

export type CategoriaLila = 'Limpieza' | 'Inspección' | 'Lubricación' | 'Ajuste';
export type FrecuenciaLila = 'Diaria' | 'Semanal' | 'Quincenal' | 'Mensual';

export interface EstandarLila {
  id: string;
  codigo: string;
  areaId?: string;
  equipoId?: string;
  area?: string;
  equipo?: string;
  categoria: CategoriaLila;
  actividad: string;
  criterioEstandar: string;
  metodoHerramienta: string;
  frecuencia: FrecuenciaLila;
  tiempoMinutos: number;
  seguridadEpp: string;
  activo: boolean;
  creadoEn: string;
}

export interface RegistroEjecucionLila {
  id: string;
  estandarId: string;
  fecha: string;
  turno: TurnoPlanta;
  ejecutadoPor: string;
  cumplido: boolean;
  observacion?: string;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  bucket: string;
}

export type StorageMode = 'local' | 'supabase';
export type SyncConnectionStatus = 'connected' | 'syncing' | 'offline' | 'local';
export type DataOrigin = 'supabase-synced' | 'local-backup' | 'local-only';

export interface DemacDatabase {
  areas: AreaPlanta[];
  equipos: EquipoPlanta[];
  tarjetas: TarjetaDemac[];
  mejoras: MejoraDemac[];
  estandaresLila: EstandarLila[];
  ejecucionesLila: RegistroEjecucionLila[];
}
