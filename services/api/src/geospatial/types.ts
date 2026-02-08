export interface PlannerOutput {
  num_sites: number;
  min_spacing_m: number;
  hard_constraints: {
    max_slope_deg: number;
  };
  weights: {
    slope: number;
    water: number;
    roads: number;
    settlement: number;
  };
}

export interface CandidatePoint {
  lat: number;
  lng: number;
}

export interface Features {
  slope_deg?: number;
  dist_water_m?: number;
  dist_road_m?: number;
  dist_settlement_m?: number;
}

export interface LayerAvailability {
  slope: boolean;
  water: boolean;
  roads: boolean;
  settlement: boolean;
}

export interface SiteResult {
  id: string;
  lat: number;
  lng: number;
  score: number;
  confidence: "low" | "medium" | "high";
  features: Features;
  layerAvailability: LayerAvailability;
}

export interface EnrichedCandidate extends CandidatePoint {
  features: Features;
  layerAvailability: LayerAvailability;
  score?: number;
  passed_hard_filter?: boolean;
}
