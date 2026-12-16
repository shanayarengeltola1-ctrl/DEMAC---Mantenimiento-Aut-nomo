export function generateSequentialCode(prefix: string, existingCodes: string[], padLength = 3): string {
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  let maxNumber = 0;

  for (const code of existingCodes) {
    const match = code.trim().match(regex);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxNumber) {
        maxNumber = parsed;
      }
    }
  }

  const next = maxNumber + 1;
  return `${prefix}-${String(next).padStart(padLength, '0')}`;
}

export const TEST_RECORD_PREFIX = 'test_';

export function isTestRecordId(id?: string | null): boolean {
  if (!id) return false;
  return id.startsWith(TEST_RECORD_PREFIX) || id.startsWith('diag_probe_');
}

export function isTestTarjeta(
  tarjeta?: { id?: string | null; codigo?: string | null; esPrueba?: boolean | null } | null
): boolean {
  if (!tarjeta) return false;
  return Boolean(
    tarjeta.esPrueba === true ||
      isTestRecordId(tarjeta.id) ||
      /^TEST-DIAG-/i.test((tarjeta.codigo || '').trim())
  );
}

export function generateId(prefix = 'id', isTest = false): string {
  const cleanPrefix = prefix.replace(/^test_/, '');
  const basePrefix = isTest ? `${TEST_RECORD_PREFIX}${cleanPrefix}` : cleanPrefix;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${basePrefix}_${crypto.randomUUID()}`;
  }
  return `${basePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
