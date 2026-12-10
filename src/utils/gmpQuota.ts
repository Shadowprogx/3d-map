/**
 * Dispatches the global Google Maps Platform quota-exceeded event if an error
 * indicates quota exhaustion (429 / RESOURCE_EXHAUSTED / OVER_QUERY_LIMIT).
 * Avoids false positives on empty results or generic transient network errors.
 */
export function notifyIfQuotaError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? `${error.name} ${error.message}`
      : typeof error === 'object' && error !== null
        ? JSON.stringify(error)
        : String(error);

  const isQuotaError =
    message.includes('RESOURCE_EXHAUSTED') ||
    message.includes('OVER_QUERY_LIMIT') ||
    message.includes('OverQuotaMapError') ||
    message.includes('QuotaExceededError') ||
    /\b429\b/.test(message);

  if (isQuotaError) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }

  return isQuotaError;
}

/**
 * Checks if WebGL2 is available in the current browser context.
 * Photorealistic 3D Maps require WebGL2 hardware/software acceleration.
 */
export function isWebGL2Supported(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    return gl !== null;
  } catch {
    return false;
  }
}

/**
 * Computes approximate Haversine distance in meters between two lat/lng points.
 */
export function distanceMetersBetween(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
