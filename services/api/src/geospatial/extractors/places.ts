import { Client, PlaceType1 } from "@googlemaps/google-maps-services-js";
import { config } from "../../config.js";
import { getCached, setCache, buildCacheKey } from "../cache.js";
import { haversineDistance } from "../sampling.js";
import type { CandidatePoint } from "../types.js";

const client = new Client({});
const REQUEST_BUDGET = 500; // Max requests per pass per layer
const SEARCH_RADIUS_M = 20000; // 20km search radius

let waterRequestCount = 0;
let settlementRequestCount = 0;

/**
 * Extract dist_water_m using Google Places API
 * Searches for water-related features (rivers, lakes, etc.)
 */
export async function extractWaterDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  if (!config.googleMapsApiKey) {
    console.warn("GOOGLE_MAPS_API_KEY not configured, water extraction skipped");
    return results;
  }

  for (const point of points) {
    if (waterRequestCount >= REQUEST_BUDGET) {
      console.warn("Water Places API request budget exceeded");
      break;
    }

    const key = `${point.lat},${point.lng}`;
    const cacheKey = buildCacheKey(regionHash, passIndex, "water", key);

    // Check cache
    const cached = getCached(cacheKey);
    if (cached !== null) {
      results.set(key, cached);
      continue;
    }

    try {
      const distance = await findNearestWater(point);
      results.set(key, distance);
      setCache(cacheKey, distance);
    } catch (error) {
      console.error(`Water distance failed for ${key}:`, error);
      results.set(key, null);
    }
  }

  return results;
}

async function findNearestWater(point: CandidatePoint): Promise<number | null> {
  try {
    waterRequestCount++;

    // Search for natural water features
    const response = await client.placesNearby({
      params: {
        location: { lat: point.lat, lng: point.lng },
        radius: SEARCH_RADIUS_M,
        keyword: "water river lake reservoir stream",
        key: config.googleMapsApiKey!,
      },
      timeout: 5000,
    });

    if (response.data.status !== "OK" || !response.data.results.length) {
      return null; // No water features found
    }

    // Find nearest feature
    let minDistance = Infinity;
    for (const place of response.data.results) {
      if (!place.geometry?.location) continue;

      const distance = haversineDistance(
        point.lat,
        point.lng,
        place.geometry.location.lat,
        place.geometry.location.lng
      );

      if (distance < minDistance) {
        minDistance = distance;
      }
    }

    return minDistance === Infinity ? null : minDistance;
  } catch (error) {
    throw error;
  }
}

/**
 * Extract dist_settlement_m using Google Places API
 * Searches for populated places (cities, towns, villages)
 */
export async function extractSettlementDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Promise<Map<string, number | null>> {
  const results = new Map<string, number | null>();

  if (!config.googleMapsApiKey) {
    console.warn("GOOGLE_MAPS_API_KEY not configured, settlement extraction skipped");
    return results;
  }

  for (const point of points) {
    if (settlementRequestCount >= REQUEST_BUDGET) {
      console.warn("Settlement Places API request budget exceeded");
      break;
    }

    const key = `${point.lat},${point.lng}`;
    const cacheKey = buildCacheKey(regionHash, passIndex, "settlement", key);

    // Check cache
    const cached = getCached(cacheKey);
    if (cached !== null) {
      results.set(key, cached);
      continue;
    }

    try {
      const distance = await findNearestSettlement(point);
      results.set(key, distance);
      setCache(cacheKey, distance);
    } catch (error) {
      console.error(`Settlement distance failed for ${key}:`, error);
      results.set(key, null);
    }
  }

  return results;
}

async function findNearestSettlement(point: CandidatePoint): Promise<number | null> {
  try {
    settlementRequestCount++;

    // Search for populated places
    const response = await client.placesNearby({
      params: {
        location: { lat: point.lat, lng: point.lng },
        radius: SEARCH_RADIUS_M,
        keyword: "city town village locality neighborhood",
        key: config.googleMapsApiKey!,
      },
      timeout: 5000,
    });

    if (response.data.status !== "OK" || !response.data.results.length) {
      return null; // No settlements found
    }

    // Find nearest settlement
    let minDistance = Infinity;
    for (const place of response.data.results) {
      if (!place.geometry?.location) continue;

      const distance = haversineDistance(
        point.lat,
        point.lng,
        place.geometry.location.lat,
        place.geometry.location.lng
      );

      if (distance < minDistance) {
        minDistance = distance;
      }
    }

    return minDistance === Infinity ? null : minDistance;
  } catch (error) {
    throw error;
  }
}

export function resetRequestCounts(): void {
  waterRequestCount = 0;
  settlementRequestCount = 0;
}
