import { Client, ElevationResponse } from "@googlemaps/google-maps-services-js";
import { config } from "../../config.js";
import { getCached, setCache, buildCacheKey } from "../cache.js";
import type { CandidatePoint } from "../types.js";

const client = new Client({});
const MAX_BATCH_SIZE = 512; // Google Elevation API limit
const REQUEST_BUDGET = 1000; // Max requests per pass

let requestCount = 0;

/**
 * Extract slope_deg for candidate points using Google Elevation API
 * Fetches elevation in a 5-point cross pattern and calculates slope
 */
export async function extractSlope(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  if (!config.googleMapsApiKey) {
    console.warn("GOOGLE_MAPS_API_KEY not configured, slope extraction skipped");
    return results;
  }

  // Budget check
  if (requestCount >= REQUEST_BUDGET) {
    console.warn("Elevation API request budget exceeded");
    return results;
  }

  // Process in batches
  for (let i = 0; i < points.length; i += MAX_BATCH_SIZE) {
    const batch = points.slice(i, i + MAX_BATCH_SIZE);

    try {
      const slopes = await processBatch(batch, regionHash, passIndex);
      slopes.forEach((slope, key) => results.set(key, slope));
    } catch (error) {
      console.error("Elevation batch failed:", error);
      // Mark all points in batch as failed
      batch.forEach((pt) => {
        const key = `${pt.lat},${pt.lng}`;
        results.set(key, null);
      });
    }

    if (requestCount >= REQUEST_BUDGET) break;
  }

  return results;
}

async function processBatch(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  for (const point of points) {
    const key = `${point.lat},${point.lng}`;
    const cacheKey = buildCacheKey(regionHash, passIndex, "elevation", key);

    // Check cache
    const cached = getCached(cacheKey);
    if (cached !== null) {
      results.set(key, cached);
      continue;
    }

    try {
      const slope = await calculateSlope(point);
      results.set(key, slope);
      setCache(cacheKey, slope);
    } catch (error) {
      console.error(`Slope calculation failed for ${key}:`, error);
      results.set(key, null);
    }

    if (requestCount >= REQUEST_BUDGET) break;
  }

  return results;
}

async function calculateSlope(point: CandidatePoint): Promise<number | null> {
  // Create 5-point cross pattern: center + N, S, E, W
  const offset = 0.0005; // ~50m at equator
  const locations = [
    { lat: point.lat, lng: point.lng }, // Center
    { lat: point.lat + offset, lng: point.lng }, // North
    { lat: point.lat - offset, lng: point.lng }, // South
    { lat: point.lat, lng: point.lng + offset }, // East
    { lat: point.lat, lng: point.lng - offset }, // West
  ];

  try {
    requestCount++;
    const response: ElevationResponse = await client.elevation({
      params: {
        locations: locations.map((loc) => ({ lat: loc.lat, lng: loc.lng })),
        key: config.googleMapsApiKey!,
      },
      timeout: 5000,
    });

    if (response.data.status !== "OK" || response.data.results.length !== 5) {
      return null;
    }

    const elevations = response.data.results.map((r) => r.elevation);
    const [center, north, south, east, west] = elevations;

    // Calculate slope using maximum gradient
    const distanceM = offset * 111320; // degrees to meters at equator
    const slopeNS = Math.abs(north - south) / (2 * distanceM);
    const slopeEW = Math.abs(east - west) / (2 * distanceM);
    const maxSlope = Math.max(slopeNS, slopeEW);

    // Convert to degrees
    const slopeDeg = Math.atan(maxSlope) * (180 / Math.PI);

    return slopeDeg;
  } catch (error) {
    throw error;
  }
}

export function resetRequestCount(): void {
  requestCount = 0;
}
