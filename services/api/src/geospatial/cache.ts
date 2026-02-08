/**
 * Simple in-memory cache for API responses
 * Key format: regionHash:passIndex:layer:coordinates
 */

interface CacheEntry {
  data: any;
  timestamp: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function getCached(key: string): any | null {
  const entry = cache.get(key);
  if (!entry) return null;

  // Check if expired
  if (Date.now() - entry.timestamp > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }

  return entry.data;
}

export function setCache(key: string, data: any): void {
  cache.set(key, {
    data,
    timestamp: Date.now(),
  });
}

export function buildCacheKey(
  regionHash: string,
  passIndex: number,
  layer: string,
  ...identifiers: (string | number)[]
): string {
  return `${regionHash}:${passIndex}:${layer}:${identifiers.join(":")}`;
}
