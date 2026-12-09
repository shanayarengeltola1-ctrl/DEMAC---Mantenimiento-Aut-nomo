import { FdcLilaActividadOpcion, TarjetaDemac } from '../types/demac';

export const FDC_LILA_OPCIONES: readonly FdcLilaActividadOpcion[] = [
  'Fuga de producto',
  'Derrame de producto',
  'Acumulación de polvo',
  'Otro',
] as const;

// Alias de compatibilidad para módulos de estadísticas e informes
export const FUENTES_CONTAMINACION = FDC_LILA_OPCIONES;
export type FuenteContaminacionOption = FdcLilaActividadOpcion;

const FIXED_OPTIONS: Exclude<FdcLilaActividadOpcion, 'Otro'>[] = [
  'Fuga de producto',
  'Derrame de producto',
  'Acumulación de polvo',
];

function stripTrailingDot(value: string): string {
  return value.trim().replace(/\.+$/, '').trim();
}

export function parseLegacyFdcTexto(raw?: string): {
  actividades: FdcLilaActividadOpcion[];
  otraActividad: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { actividades: [], otraActividad: '' };
  }

  // Puede venir separado por coma si fue guardado desde múltiples selecciones
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const actividades: FdcLilaActividadOpcion[] = [];
  const extras: string[] = [];

  for (const part of parts.length > 0 ? parts : [trimmed]) {
    const normalized = stripTrailingDot(part).toLowerCase();
    const matchedFixed = FIXED_OPTIONS.find((opt) => opt.toLowerCase() === normalized);
    if (matchedFixed) {
      if (!actividades.includes(matchedFixed)) actividades.push(matchedFixed);
      continue;
    }

    if (normalized === 'otro') {
      if (!actividades.includes('Otro')) actividades.push('Otro');
      continue;
    }

    if (/^otro\s*[:\-–]/i.test(part)) {
      if (!actividades.includes('Otro')) actividades.push('Otro');
      const extra = part.replace(/^otro\s*[:\-–]\s*/i, '').trim();
      if (extra) extras.push(extra);
      continue;
    }

    // Valor histórico personalizado
    if (!actividades.includes('Otro')) actividades.push('Otro');
    extras.push(part);
  }

  return {
    actividades,
    otraActividad: extras.join(', '),
  };
}

export function getFdcCardLilaState(card: Pick<TarjetaDemac, 'tipo' | 'lila' | 'tipoContaminacion'>): {
  actividades: FdcLilaActividadOpcion[];
  otraActividad: string;
} {
  if (card.tipo !== 'FDC') {
    return { actividades: [], otraActividad: '' };
  }
  const fromLila = card.lila?.fdcActividades;
  if (Array.isArray(fromLila) && fromLila.length > 0) {
    return {
      actividades: fromLila,
      otraActividad: (card.lila?.fdcOtraActividad || '').trim(),
    };
  }
  if (card.lila?.fdcOtraActividad?.trim()) {
    return {
      actividades: ['Otro'],
      otraActividad: card.lila.fdcOtraActividad.trim(),
    };
  }
  return parseLegacyFdcTexto(card.tipoContaminacion);
}

export function formatFdcLilaList(
  actividades: FdcLilaActividadOpcion[],
  otraActividad?: string
): string[] {
  const cleanExtra = (otraActividad || '').trim();
  return actividades.map((op) => {
    if (op === 'Otro' && cleanExtra) {
      return `Otro: ${cleanExtra}`;
    }
    return op;
  });
}

export function formatFdcLilaSummaryText(
  actividades: FdcLilaActividadOpcion[],
  otraActividad?: string
): string {
  return formatFdcLilaList(actividades, otraActividad).join(', ');
}

export function getFdcCardLilaDisplayList(
  card: Pick<TarjetaDemac, 'tipo' | 'lila' | 'tipoContaminacion'>
): string[] {
  const state = getFdcCardLilaState(card);
  return formatFdcLilaList(state.actividades, state.otraActividad);
}

export function getFdcCardLilaSummaryText(
  card: Pick<TarjetaDemac, 'tipo' | 'lila' | 'tipoContaminacion'>
): string {
  return getFdcCardLilaDisplayList(card).join(', ');
}

export function getFdcCardLilaCategorias(
  card: Pick<TarjetaDemac, 'tipo' | 'lila' | 'tipoContaminacion'>
): FdcLilaActividadOpcion[] {
  return getFdcCardLilaState(card).actividades;
}
