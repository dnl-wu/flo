import { haversineDistance } from "./sampling.js";
import { generateSiteId } from "./siteId.js";
import type { EnrichedCandidate, PlannerOutput, SiteResult, LayerAvailability } from "./types.js";

const DISTANCE_CAP_M = 20000; // 20km cap for distance normalization
const SLOPE_CAP_DEG = 45; // 45 degrees cap for slope normalization

/**
 * Normalize features into 0-1 goodness scores (higher is better)
 */
function normalizeFeatures(candidate: EnrichedCandidate): {
  goodness: {
    slope: number;
    water: number;
    roads: number;
    settlement: number;
  };
} {
  const { features } = candidate;

  // Slope: lower is better, normalize to 0-1
  const goodness_slope =
    features.slope_deg !== undefined
      ? 1 - Math.min(features.slope_deg / SLOPE_CAP_DEG, 1)
      : 0.5; // Neutral if missing

  // Water: closer is better
  const goodness_water =
    features.dist_water_m !== undefined
      ? 1 - Math.min(features.dist_water_m / DISTANCE_CAP_M, 1)
      : 0.5;

  // Roads: closer is better
  const goodness_roads =
    features.dist_road_m !== undefined
      ? 1 - Math.min(features.dist_road_m / DISTANCE_CAP_M, 1)
      : 0.5;

  // Settlement: farther is better (for camping)
  const goodness_settlement =
    features.dist_settlement_m !== undefined
      ? Math.min(features.dist_settlement_m / DISTANCE_CAP_M, 1)
      : 0.5;

  return {
    goodness: {
      slope: goodness_slope,
      water: goodness_water,
      roads: goodness_roads,
      settlement: goodness_settlement,
    },
  };
}

/**
 * Apply hard constraints filter
 */
export function applyHardFilters(
  candidates: EnrichedCandidate[],
  plannerOutput: PlannerOutput
): EnrichedCandidate[] {
  return candidates.filter((candidate) => {
    const { features } = candidate;

    // Filter by max slope
    if (
      features.slope_deg !== undefined &&
      features.slope_deg > plannerOutput.hard_constraints.max_slope_deg
    ) {
      candidate.passed_hard_filter = false;
      return false;
    }

    candidate.passed_hard_filter = true;
    return true;
  });
}

/**
 * Calculate weighted score for each candidate
 */
export function calculateScores(
  candidates: EnrichedCandidate[],
  plannerOutput: PlannerOutput
): EnrichedCandidate[] {
  const { weights } = plannerOutput;

  return candidates.map((candidate) => {
    const { goodness } = normalizeFeatures(candidate);

    // Weighted sum
    const score =
      weights.slope * goodness.slope +
      weights.water * goodness.water +
      weights.roads * goodness.roads +
      weights.settlement * goodness.settlement;

    candidate.score = score;
    return candidate;
  });
}

/**
 * Calculate confidence level based on layer availability and feature quality
 */
function calculateConfidence(
  candidate: EnrichedCandidate,
  plannerOutput: PlannerOutput
): "low" | "medium" | "high" {
  const { layerAvailability, features } = candidate;
  const availableLayers = Object.values(layerAvailability).filter(Boolean).length;
  const missingLayers = 4 - availableLayers;

  // Count features near caps
  let nearCapCount = 0;
  if (features.slope_deg && features.slope_deg > plannerOutput.hard_constraints.max_slope_deg * 0.8) {
    nearCapCount++;
  }
  if (features.dist_water_m && features.dist_water_m > DISTANCE_CAP_M * 0.8) {
    nearCapCount++;
  }
  if (features.dist_road_m && features.dist_road_m > DISTANCE_CAP_M * 0.8) {
    nearCapCount++;
  }
  if (features.dist_settlement_m && features.dist_settlement_m < DISTANCE_CAP_M * 0.2) {
    nearCapCount++;
  }

  // Determine confidence
  if (missingLayers >= 2 || nearCapCount >= 3) {
    return "low";
  }
  if (missingLayers === 1 || nearCapCount >= 2) {
    return "medium";
  }
  return "high";
}

/**
 * Enforce minimum spacing between sites using greedy selection
 */
export function enforceSpacing(
  candidates: EnrichedCandidate[],
  plannerOutput: PlannerOutput
): EnrichedCandidate[] {
  // Sort by score descending
  const sorted = [...candidates].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

  const selected: EnrichedCandidate[] = [];
  const { min_spacing_m, num_sites } = plannerOutput;

  for (const candidate of sorted) {
    if (selected.length >= num_sites) break;

    // Check if candidate is at least min_spacing_m away from all selected
    const tooClose = selected.some((s) => {
      const distance = haversineDistance(candidate.lat, candidate.lng, s.lat, s.lng);
      return distance < min_spacing_m;
    });

    if (!tooClose) {
      selected.push(candidate);
    }
  }

  return selected;
}

/**
 * Convert enriched candidates to final site results
 */
export function toSiteResults(
  candidates: EnrichedCandidate[],
  plannerOutput: PlannerOutput,
  passIndex: number
): SiteResult[] {
  return candidates.map((candidate) => ({
    id: generateSiteId(candidate.lat, candidate.lng, passIndex),
    lat: candidate.lat,
    lng: candidate.lng,
    score: candidate.score ?? 0,
    confidence: calculateConfidence(candidate, plannerOutput),
    features: candidate.features,
    layerAvailability: candidate.layerAvailability,
  }));
}
