import { describe, it, expect } from "@jest/globals";
import { enforceSpacing } from "../geospatial/scoring.js";
import type { EnrichedCandidate, PlannerOutput } from "../geospatial/types.js";

describe("enforceSpacing", () => {
  const mockPlannerOutput: PlannerOutput = {
    num_sites: 3,
    min_spacing_m: 1000, // 1km minimum spacing
    hard_constraints: {
      max_slope_deg: 25,
    },
    weights: {
      slope: 0.25,
      water: 0.25,
      roads: 0.25,
      settlement: 0.25,
    },
  };

  const createCandidate = (
    lat: number,
    lng: number,
    score: number
  ): EnrichedCandidate => ({
    lat,
    lng,
    score,
    features: {},
    layerAvailability: {
      slope: true,
      water: true,
      roads: true,
      settlement: true,
    },
  });

  it("should select top sites by score", () => {
    const candidates: EnrichedCandidate[] = [
      createCandidate(37.0, -122.0, 0.9),
      createCandidate(38.0, -122.0, 0.8),
      createCandidate(39.0, -122.0, 0.7),
      createCandidate(40.0, -122.0, 0.6),
    ];

    const result = enforceSpacing(candidates, mockPlannerOutput);

    expect(result.length).toBe(3);
    expect(result[0].score).toBe(0.9);
    expect(result[1].score).toBe(0.8);
    expect(result[2].score).toBe(0.7);
  });

  it("should enforce minimum spacing", () => {
    // Create candidates that are too close together
    const candidates: EnrichedCandidate[] = [
      createCandidate(37.0, -122.0, 0.9), // Best
      createCandidate(37.001, -122.0, 0.85), // ~111m away - too close
      createCandidate(37.02, -122.0, 0.8), // ~2.2km away - OK
    ];

    const result = enforceSpacing(candidates, mockPlannerOutput);

    // Should only select sites 1 and 3 (skip site 2 as it's too close to site 1)
    expect(result.length).toBe(2);
    expect(result[0].score).toBe(0.9);
    expect(result[1].score).toBe(0.8);
  });

  it("should respect num_sites limit", () => {
    const candidates: EnrichedCandidate[] = Array.from({ length: 10 }, (_, i) =>
      createCandidate(37.0 + i, -122.0, 1.0 - i * 0.1)
    );

    const result = enforceSpacing(candidates, {
      ...mockPlannerOutput,
      num_sites: 3,
    });

    expect(result.length).toBe(3);
  });

  it("should return empty array if all candidates are too close", () => {
    const candidates: EnrichedCandidate[] = [
      createCandidate(37.0, -122.0, 0.9),
      createCandidate(37.0001, -122.0, 0.8), // ~11m away
      createCandidate(37.0002, -122.0, 0.7), // ~22m away
    ];

    const result = enforceSpacing(candidates, {
      ...mockPlannerOutput,
      min_spacing_m: 1000,
    });

    // Only the first site should be selected
    expect(result.length).toBe(1);
    expect(result[0].score).toBe(0.9);
  });

  it("should handle exact spacing edge case", () => {
    // Create candidates exactly at min_spacing_m apart
    const candidates: EnrichedCandidate[] = [
      createCandidate(37.0, -122.0, 0.9),
      createCandidate(37.009, -122.0, 0.8), // Exactly ~1km away
    ];

    const result = enforceSpacing(candidates, {
      ...mockPlannerOutput,
      min_spacing_m: 1000,
    });

    // Should accept both since distance >= min_spacing
    expect(result.length).toBe(2);
  });

  it("should be greedy (select first valid candidate)", () => {
    const candidates: EnrichedCandidate[] = [
      createCandidate(37.0, -122.0, 0.9), // Best
      createCandidate(37.001, -122.0, 0.88), // Too close to #1
      createCandidate(37.02, -122.0, 0.86), // OK, far from #1
      createCandidate(37.021, -122.0, 0.84), // Too close to #3
    ];

    const result = enforceSpacing(candidates, mockPlannerOutput);

    expect(result.length).toBe(2);
    expect(result[0].score).toBe(0.9);
    expect(result[1].score).toBe(0.86); // Skipped 0.88, took 0.86
  });
});
