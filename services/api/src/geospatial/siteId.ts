import geohash from "ngeohash";

/**
 * Generate deterministic site ID from lat/lng and pass
 * Format: geohash(lat,lng,precision=8) + "_" + pass
 *
 * Precision 8 = ~38m × ~19m box, sufficient for uniqueness
 * Deterministic: same location always gets same ID
 */
export function generateSiteId(lat: number, lng: number, pass: number): string {
  const hash = geohash.encode(lat, lng, 8); // 8-char geohash
  return `${hash}_${pass}`;
}

/**
 * Parse site ID back to approximate lat/lng and pass
 * Useful for debugging/testing
 */
export function parseSiteId(siteId: string): {
  lat: number;
  lng: number;
  pass: number;
} | null {
  const parts = siteId.split("_");
  if (parts.length !== 2) return null;

  const [hash, passStr] = parts;
  const pass = parseInt(passStr, 10);

  if (isNaN(pass)) return null;

  try {
    const { latitude, longitude } = geohash.decode(hash);
    return { lat: latitude, lng: longitude, pass };
  } catch {
    return null;
  }
}
