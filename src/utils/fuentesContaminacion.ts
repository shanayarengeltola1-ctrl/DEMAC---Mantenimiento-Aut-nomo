export const FUENTES_CONTAMINACION = [
  'Fuga de producto',
  'Derrame de producto',
  'Acumulación de polvo',
  'Otro',
] as const;

export type FuenteContaminacionOption = (typeof FUENTES_CONTAMINACION)[number];

const FIXED_OPTIONS: Exclude<FuenteContaminacionOption, 'Otro'>[] = [
  'Fuga de producto',
  'Derrame de producto',
  'Acumulación de polvo',
];

function stripTrailingDot(value: string): string {
  return value.trim().replace(/\.+$/, '').trim();
}

export function parseFuenteContaminacion(raw?: string): {
  seleccion: '' | FuenteContaminacionOption;
  otroTexto: string;
} {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { seleccion: '', otroTexto: '' };
  }

  const normalized = stripTrailingDot(trimmed).toLowerCase();
  const matchedFixed = FIXED_OPTIONS.find((opt) => opt.toLowerCase() === normalized);
  if (matchedFixed) {
    return { seleccion: matchedFixed, otroTexto: '' };
  }

  if (normalized === 'otro') {
    return { seleccion: 'Otro', otroTexto: '' };
  }

  if (/^otro\s*[:\-–]/i.test(trimmed)) {
    return {
      seleccion: 'Otro',
      otroTexto: trimmed.replace(/^otro\s*[:\-–]\s*/i, '').trim(),
    };
  }

  // Conserva valores históricos personalizados bajo la categoría "Otro"
  return { seleccion: 'Otro', otroTexto: trimmed };
}

export function formatFuenteContaminacion(
  seleccion: '' | FuenteContaminacionOption,
  otroTexto: string
): string {
  if (!seleccion) return '';
  if (seleccion === 'Otro') {
    const cleanExtra = otroTexto.trim();
    return cleanExtra ? `Otro: ${cleanExtra}` : 'Otro';
  }
  return seleccion;
}

export function getFuenteContaminacionCategoria(
  raw?: string
): FuenteContaminacionOption | null {
  const { seleccion } = parseFuenteContaminacion(raw);
  return seleccion || null;
}
