import * as turf from "@turf/turf";
import seedrandom from "seedrandom";
import type { CandidatePoint } from "./types.js";

/**
 * Generate deterministic random points uniformly inside a polygon
 * Uses seeded RNG based on regionHash and passIndex for reproducibility
 */
export function samplePointsInPolygon(
  polygonGeoJSON: any,
  sampleN: number,
  regionHash: string,
  passIndex: number
): CandidatePoint[] {
  // Create deterministic RNG
  const seed = `${regionHash}-${passIndex}`;
  const rng = seedrandom(seed);

  // Get polygon bounds
  const polygon = turf.polygon(polygonGeoJSON.coordinates);
  const bbox = turf.bbox(polygon);
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // Calculate polygon area to cap sample size for large regions
  const areaKm2 = turf.area(polygon) / 1_000_000;
  const cappedSampleN = Math.min(sampleN, Math.ceil(areaKm2 * 100)); // Max 100 samples per km²

  const points: CandidatePoint[] = [];
  let attempts = 0;
  const maxAttempts = cappedSampleN * 10; // Prevent infinite loops

  while (points.length < cappedSampleN && attempts < maxAttempts) {
    attempts++;

    // Generate random point in bounding box
    const lng = minLng + rng() * (maxLng - minLng);
    const lat = minLat + rng() * (maxLat - minLat);
    const point = turf.point([lng, lat]);

    // Check if point is inside polygon
    if (turf.booleanPointInPolygon(point, polygon)) {
      points.push({ lat, lng });
    }
  }

  return points;
}

/**
 * Calculate haversine distance between two points in meters
 */
export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const from = turf.point([lng1, lat1]);
  const to = turf.point([lng2, lat2]);
  return turf.distance(from, to, { units: "meters" });
}
