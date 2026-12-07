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

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}
