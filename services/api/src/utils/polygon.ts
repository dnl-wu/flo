import * as turf from "@turf/turf";
import { createHash } from "crypto";

export function normalizeAndSimplifyPolygon(geoJSON: any): any {
  // Ensure it's a valid polygon
  let polygon = turf.polygon(geoJSON.coordinates);

  // Rewind to ensure correct winding order
  const rewound = turf.rewind(polygon, { reverse: false });

  // Simplify to reduce complexity (tolerance in degrees)
  const simplified = turf.simplify(rewound, { tolerance: 0.0001, highQuality: true });

  // Extract geometry from Feature
  if (simplified.type === "Feature") {
    return simplified.geometry;
  }
  return simplified;
}

export function computeRegionHash(geoJSON: any): string {
  // Create a deterministic hash of the polygon coordinates
  const coordString = JSON.stringify(geoJSON.coordinates);
  return createHash("sha256").update(coordString).digest("hex").substring(0, 16);
}
