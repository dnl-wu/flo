import { GoogleGenerativeAI } from "@google/generative-ai";
import { config } from "../config.js";
import type { SiteResult } from "../geospatial/types.js";
import type { PlannerOutput } from "../geospatial/types.js";

/**
 * Generate template explanations when Gemini is unavailable
 */
function generateTemplateWhy(site: SiteResult, plannerOutput: PlannerOutput): string {
  const parts: string[] = [];
  const { features } = site;

  // Describe slope
  if (features.slope_deg !== undefined) {
    if (features.slope_deg < 5) {
      parts.push("nearly flat terrain");
    } else if (features.slope_deg < 15) {
      parts.push("gentle slope");
    } else if (features.slope_deg < 25) {
      parts.push("moderate slope");
    } else {
      parts.push("steep terrain");
    }
  }

  // Describe water proximity
  if (features.dist_water_m !== undefined) {
    const km = features.dist_water_m / 1000;
    if (km < 0.5) {
      parts.push("very close to water");
    } else if (km < 2) {
      parts.push("near water");
    } else if (km < 5) {
      parts.push("moderate water access");
    } else {
      parts.push("distant from water");
    }
  }

  // Describe road access
  if (features.dist_road_m !== undefined) {
    const km = features.dist_road_m / 1000;
    if (km < 0.5) {
      parts.push("excellent road access");
    } else if (km < 2) {
      parts.push("good road access");
    } else if (km < 5) {
      parts.push("moderate road access");
    } else {
      parts.push("limited road access");
    }
  }

  // Describe isolation
  if (features.dist_settlement_m !== undefined) {
    const km = features.dist_settlement_m / 1000;
    if (km > 10) {
      parts.push("remote and isolated");
    } else if (km > 5) {
      parts.push("well-isolated");
    } else if (km > 2) {
      parts.push("moderate isolation");
    } else {
      parts.push("near populated areas");
    }
  }

  if (parts.length === 0) {
    return `Site scored ${site.score.toFixed(2)} based on available data.`;
  }

  // Join parts naturally
  if (parts.length === 1) {
    return `Good site with ${parts[0]}.`;
  } else if (parts.length === 2) {
    return `${parts[0]} with ${parts[1]}.`;
  } else {
    const last = parts.pop();
    return `${parts.join(", ")}, and ${last}.`;
  }
}

/**
 * Build prompt for Gemini to explain site selection
 */
function buildExplainerPrompt(
  sites: SiteResult[],
  plannerOutput: PlannerOutput
): string {
  const { weights, hard_constraints } = plannerOutput;

  const sitesData = sites
    .map((site) => {
      const f = site.features;
      return `Site ${site.id}:
- Score: ${site.score.toFixed(3)}
- Slope: ${f.slope_deg?.toFixed(1) ?? "N/A"}°
- Water Distance: ${f.dist_water_m ? (f.dist_water_m / 1000).toFixed(2) : "N/A"} km
- Road Distance: ${f.dist_road_m ? (f.dist_road_m / 1000).toFixed(2) : "N/A"} km
- Settlement Distance: ${f.dist_settlement_m ? (f.dist_settlement_m / 1000).toFixed(2) : "N/A"} km`;
    })
    .join("\n\n");

  return `You are explaining why camping sites were selected based on geographic features.

CONSTRAINTS:
- Max slope: ${hard_constraints.max_slope_deg}°

SCORING WEIGHTS:
- Slope: ${weights.slope}
- Water proximity: ${weights.water}
- Road access: ${weights.roads}
- Settlement distance: ${weights.settlement}

SITES DATA:
${sitesData}

INSTRUCTIONS:
For each site, write a brief 1-2 sentence explanation of why it scored well.
- ONLY use the numbers provided above. Do NOT add facts, locations, or details not present.
- Focus on the highest-weighted features.
- Mention specific numbers (e.g., "8° slope", "1.2km to water").
- Keep it concise and natural.

Return JSON format:
{
  "explanations": {
    "site-1": "explanation here",
    "site-2": "explanation here",
    ...
  }
}`;
}

/**
 * Run AI explainer to generate site descriptions
 */
export async function runExplainer(
  sites: SiteResult[],
  plannerOutput: PlannerOutput
): Promise<Map<string, string>> {
  const explanations = new Map<string, string>();

  // Fallback: Use template explanations if Gemini not configured
  if (!config.geminiApiKey) {
    console.warn("[Explainer] GEMINI_API_KEY not configured, using template explanations");
    for (const site of sites) {
      explanations.set(site.id, generateTemplateWhy(site, plannerOutput));
    }
    return explanations;
  }

  try {
    const genAI = new GoogleGenerativeAI(config.geminiApiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const prompt = buildExplainerPrompt(sites, plannerOutput);

    console.log("[Explainer] Calling Gemini API...");
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    // Parse JSON response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Could not parse JSON from Gemini response");
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (!parsed.explanations || typeof parsed.explanations !== "object") {
      throw new Error("Invalid response format from Gemini");
    }

    // Extract explanations
    for (const site of sites) {
      const explanation = parsed.explanations[site.id];
      if (explanation && typeof explanation === "string") {
        explanations.set(site.id, explanation);
      } else {
        // Fallback if specific site missing
        explanations.set(site.id, generateTemplateWhy(site, plannerOutput));
      }
    }

    console.log(`[Explainer] Generated ${explanations.size} explanations via Gemini`);
  } catch (error) {
    console.error("[Explainer] Gemini API failed, using template fallback:", error);

    // Fallback to templates
    for (const site of sites) {
      explanations.set(site.id, generateTemplateWhy(site, plannerOutput));
    }
  }

  return explanations;
}
