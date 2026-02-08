import { Client } from "@googlemaps/google-maps-services-js";
import { config } from "../../config.js";
import { getCached, setCache, buildCacheKey } from "../cache.js";
import { haversineDistance } from "../sampling.js";
import type { CandidatePoint } from "../types.js";

const client = new Client({});
const REQUEST_BUDGET = 500; // Max requests per pass

let requestCount = 0;

/**
 * Extract dist_road_m using Google Roads API
 * Snaps point to nearest road and calculates distance
 */
export async function extractRoadDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  if (!config.googleMapsApiKey) {
    console.warn("GOOGLE_MAPS_API_KEY not configured, road extraction skipped");
    return results;
  }

  for (const point of points) {
    if (requestCount >= REQUEST_BUDGET) {
      console.warn("Roads API request budget exceeded");
      break;
    }

    const key = `${point.lat},${point.lng}`;
    const cacheKey = buildCacheKey(regionHash, passIndex, "roads", key);

    // Check cache
    const cached = getCached(cacheKey);
    if (cached !== null) {
      results.set(key, cached);
      continue;
    }

    try {
      const distance = await snapToNearestRoad(point);
      results.set(key, distance);
      setCache(cacheKey, distance);
    } catch (error) {
      console.error(`Road distance failed for ${key}:`, error);
      results.set(key, null);
    }
  }

  return results;
}

async function snapToNearestRoad(point: CandidatePoint): Promise<number | null> {
  try {
    requestCount++;

    // Use Nearest Roads API
    const response = await client.nearestRoads({
      params: {
        points: [`${point.lat},${point.lng}`],
        key: config.googleMapsApiKey!,
      },
      timeout: 5000,
    });

    if (!response.data.snappedPoints || response.data.snappedPoints.length === 0) {
      // No road found nearby - return large distance
      return 10000; // 10km as "missing road" indicator
    }

    const snappedPoint = response.data.snappedPoints[0];
    if (!snappedPoint.location) {
      return null;
    }

    // Calculate distance to snapped road point
    const distance = haversineDistance(
      point.lat,
      point.lng,
      snappedPoint.location.latitude,
      snappedPoint.location.longitude
    );

    return distance;
  } catch (error) {
    throw error;
  }
}

export function resetRequestCount(): void {
  requestCount = 0;
}
