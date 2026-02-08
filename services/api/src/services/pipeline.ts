import type { Firestore } from "firebase-admin/firestore";
import { runGeospatialEngine } from "../geospatial/engine.js";
import { runExplainer } from "./explainer.js";
import type { PlannerOutput, SiteResult } from "../geospatial/types.js";

interface JobData {
  prompt: string;
  polygonGeoJSON: any;
  preferences: {
    prioritize?: "balanced" | "access" | "water";
  };
  regionHash?: string;
}

interface Site {
  id: string;
  lat: number;
  lng: number;
  score: number;
  confidence: "low" | "medium" | "high";
  why: string;
  features: Record<string, any>;
  layerAvailability?: {
    slope: boolean;
    water: boolean;
    roads: boolean;
    settlement: boolean;
  };
  pass: number;
  updatedAt: Date;
}

/**
 * Convert preferences to planner output
 */
function buildPlannerOutput(preferences: JobData["preferences"]): PlannerOutput {
  const prioritize = preferences.prioritize ?? "balanced";

  // Define weights based on prioritization
  let weights = { slope: 0.25, water: 0.25, roads: 0.25, settlement: 0.25 };

  if (prioritize === "access") {
    weights = { slope: 0.3, water: 0.2, roads: 0.4, settlement: 0.1 };
  } else if (prioritize === "water") {
    weights = { slope: 0.2, water: 0.5, roads: 0.2, settlement: 0.1 };
  }

  return {
    num_sites: 5, // Return top 5 sites
    min_spacing_m: 500, // Sites must be at least 500m apart
    hard_constraints: {
      max_slope_deg: 25, // Max 25 degree slope
    },
    weights,
  };
}

/**
 * Generate "why" explanation for a site
 */
function generateWhy(site: any, passIndex: number): string {
  const parts: string[] = [];

  if (site.features.slope_deg !== undefined) {
    parts.push(`${site.features.slope_deg.toFixed(1)}° slope`);
  }

  if (site.features.dist_water_m !== undefined) {
    const km = (site.features.dist_water_m / 1000).toFixed(1);
    parts.push(`${km}km to water`);
  }

  if (site.features.dist_road_m !== undefined) {
    const km = (site.features.dist_road_m / 1000).toFixed(1);
    parts.push(`${km}km to road`);
  }

  if (parts.length === 0) {
    return passIndex === 1 ? "Candidate site" : "Refined candidate site";
  }

  const prefix = passIndex === 1 ? "Candidate:" : "Refined:";
  return `${prefix} ${parts.join(", ")}`;
}

/**
 * Pass 1: Initial site discovery
 * Generates candidate sites based on polygon and prompt
 */
export async function runPass1(
  db: Firestore,
  jobId: string,
  jobData: JobData
): Promise<Site[]> {
  const { polygonGeoJSON, preferences, regionHash } = jobData;

  if (!regionHash) {
    throw new Error("regionHash is required for geospatial engine");
  }

  const plannerOutput = buildPlannerOutput(preferences);

  // Run geospatial engine
  const results = await runGeospatialEngine(
    polygonGeoJSON,
    plannerOutput,
    regionHash,
    1 // Pass 1
  );

  // Generate AI explanations
  const explanations = await runExplainer(results, plannerOutput);

  // Convert to Site format
  const sites: Site[] = results.map((result) => ({
    id: result.id,
    lat: result.lat,
    lng: result.lng,
    score: result.score,
    confidence: result.confidence,
    why: explanations.get(result.id) ?? generateWhy(result, 1),
    features: result.features,
    layerAvailability: result.layerAvailability,
    pass: 1,
    updatedAt: new Date(),
  }));

  return sites;
}

/**
 * Pass 2: Site refinement and scoring
 * Runs with higher sample size for more thorough analysis
 */
export async function runPass2(
  db: Firestore,
  jobId: string,
  jobData: JobData,
  existingSites: Site[]
): Promise<Site[]> {
  const { polygonGeoJSON, preferences, regionHash } = jobData;

  if (!regionHash) {
    throw new Error("regionHash is required for geospatial engine");
  }

  const plannerOutput = buildPlannerOutput(preferences);

  // Run geospatial engine with higher sample size
  const results = await runGeospatialEngine(
    polygonGeoJSON,
    plannerOutput,
    regionHash,
    2 // Pass 2
  );

  // Generate AI explanations
  const explanations = await runExplainer(results, plannerOutput);

  // Convert to Site format
  const sites: Site[] = results.map((result) => ({
    id: result.id,
    lat: result.lat,
    lng: result.lng,
    score: result.score,
    confidence: result.confidence,
    why: explanations.get(result.id) ?? generateWhy(result, 2),
    features: result.features,
    layerAvailability: result.layerAvailability,
    pass: 2,
    updatedAt: new Date(),
  }));

  return sites;
}
