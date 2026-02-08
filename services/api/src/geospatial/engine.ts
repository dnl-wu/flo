import { config } from "../config.js";
import { samplePointsInPolygon } from "./sampling.js";
import {
  loadCandidatesFromCache,
  saveCandidatesToCache,
} from "./candidateCache.js";
import {
  extractSlope,
  resetRequestCount as resetElevationCount,
} from "./extractors/elevation.js";
import {
  extractWaterDistance,
  extractSettlementDistance,
  resetRequestCounts as resetPlacesCount,
} from "./extractors/places.js";
import {
  extractRoadDistance,
  resetRequestCount as resetRoadsCount,
} from "./extractors/roads.js";
import {
  mockExtractSlope,
  mockExtractWaterDistance,
  mockExtractRoadDistance,
  mockExtractSettlementDistance,
} from "./extractors/mock.js";
import {
  applyHardFilters,
  calculateScores,
  enforceSpacing,
  toSiteResults,
} from "./scoring.js";
import type {
  PlannerOutput,
  SiteResult,
  EnrichedCandidate,
  CandidatePoint,
  LayerAvailability,
} from "./types.js";

/**
 * Main geospatial engine
 * Generates and scores candidate sites within a polygon
 */
export async function runGeospatialEngine(
  polygonGeoJSON: any,
  plannerOutput: PlannerOutput,
  regionHash: string,
  passIndex: number
): Promise<SiteResult[]> {
  console.log(`[Geospatial Engine] Pass ${passIndex} starting...`);

  // Try to load from cache first
  let enriched = await loadCandidatesFromCache(regionHash, passIndex);

  if (enriched) {
    console.log(`[Geospatial Engine] Using cached ${enriched.length} candidates, rescoring for current weights/constraints`);
  } else {
    // Cache miss - run full feature extraction
    // Reset request counters for this pass
    resetElevationCount();
    resetPlacesCount();
    resetRoadsCount();

    // Determine sample size based on pass
    const baseSampleN = passIndex === 1 ? 500 : 5000;

    // Sample candidate points
    const candidates = samplePointsInPolygon(
      polygonGeoJSON,
      baseSampleN,
      regionHash,
      passIndex
    );

    console.log(`[Geospatial Engine] Sampled ${candidates.length} candidate points`);

    // Feature extraction
    const useMock = !config.googleMapsApiKey;
    if (useMock) {
      console.warn("[Geospatial Engine] Using mock extractors (no Google Maps API key)");
    }

    const [slopeMap, waterMap, roadMap, settlementMap] = await Promise.all([
      useMock
        ? mockExtractSlope(candidates, regionHash, passIndex)
        : extractSlope(candidates, regionHash, passIndex),
      useMock
        ? mockExtractWaterDistance(candidates, regionHash, passIndex)
        : extractWaterDistance(candidates, regionHash, passIndex),
      useMock
        ? mockExtractRoadDistance(candidates, regionHash, passIndex)
        : extractRoadDistance(candidates, regionHash, passIndex),
      useMock
        ? mockExtractSettlementDistance(candidates, regionHash, passIndex)
        : extractSettlementDistance(candidates, regionHash, passIndex),
    ]);

    // Enrich candidates with features
    enriched = candidates.map((point) => {
      const key = `${point.lat},${point.lng}`;

      const slope = slopeMap.get(key);
      const water = waterMap.get(key);
      const roads = roadMap.get(key);
      const settlement = settlementMap.get(key);

      const layerAvailability: LayerAvailability = {
        slope: slope !== null && slope !== undefined,
        water: water !== null && water !== undefined,
        roads: roads !== null && roads !== undefined,
        settlement: settlement !== null && settlement !== undefined,
      };

      return {
        lat: point.lat,
        lng: point.lng,
        features: {
          slope_deg: slope ?? undefined,
          dist_water_m: water ?? undefined,
          dist_road_m: roads ?? undefined,
          dist_settlement_m: settlement ?? undefined,
        },
        layerAvailability,
      };
    });

    console.log(`[Geospatial Engine] Enriched ${enriched.length} candidates`);

    // Save to cache for future use
    await saveCandidatesToCache(regionHash, passIndex, enriched);
  }

  // Apply hard filters
  const filtered = applyHardFilters(enriched, plannerOutput);
  console.log(`[Geospatial Engine] ${filtered.length} candidates passed hard filters`);

  // Calculate scores
  const scored = calculateScores(filtered, plannerOutput);

  // Enforce spacing and select top sites
  const selected = enforceSpacing(scored, plannerOutput);
  console.log(`[Geospatial Engine] Selected ${selected.length} final sites`);

  // Convert to output format
  const results = toSiteResults(selected, plannerOutput, passIndex);

  console.log(`[Geospatial Engine] Pass ${passIndex} complete`);
  return results;
}
