import seedrandom from "seedrandom";
import type { CandidatePoint } from "../types.js";

/**
 * Mock feature extractors for when Google Maps API is not configured
 * Uses deterministic seeded RNG for reproducible results
 */

export function mockExtractSlope(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Map<string, number | null> {
  const results = new Map<string, number | null>();
  const rng = seedrandom(`${regionHash}-${passIndex}-slope`);

  for (const point of points) {
    const key = `${point.lat},${point.lng}`;
    // Generate slope between 0-30 degrees with bias toward lower values
    const slope = Math.pow(rng(), 2) * 30;
    results.set(key, slope);
  }

  return results;
}

export function mockExtractWaterDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Map<string, number | null> {
  const results = new Map<string, number | null>();
  const rng = seedrandom(`${regionHash}-${passIndex}-water`);

  for (const point of points) {
    const key = `${point.lat},${point.lng}`;
    // Generate distance between 50m - 10km with log-normal distribution
    const distance = Math.exp(rng() * Math.log(10000)) * 50;
    results.set(key, Math.min(distance, 20000)); // Cap at 20km
  }

  return results;
}

export function mockExtractRoadDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Map<string, number | null> {
  const results = new Map<string, number | null>();
  const rng = seedrandom(`${regionHash}-${passIndex}-roads`);

  for (const point of points) {
    const key = `${point.lat},${point.lng}`;
    // Generate distance between 10m - 5km
    const distance = Math.exp(rng() * Math.log(5000)) * 10;
    results.set(key, Math.min(distance, 10000)); // Cap at 10km
  }

  return results;
}

export function mockExtractSettlementDistance(
  points: CandidatePoint[],
  regionHash: string,
  passIndex: number
): Map<string, number | null> {
  const results = new Map<string, number | null>();
  const rng = seedrandom(`${regionHash}-${passIndex}-settlement`);

  for (const point of points) {
    const key = `${point.lat},${point.lng}`;
    // Generate distance between 100m - 20km
    const distance = Math.exp(rng() * Math.log(20000)) * 100;
    results.set(key, Math.min(distance, 30000)); // Cap at 30km
  }

  return results;
}
