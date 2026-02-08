import { z } from "zod";

export const PreferencesSchema = z.object({
  prioritize: z.enum(["balanced", "access", "water"]).optional(),
});

export const GeoJSONPolygonSchema = z.object({
  type: z.literal("Polygon"),
  coordinates: z.array(z.array(z.array(z.number()))),
});

export const AskRequestSchema = z.object({
  prompt: z.string().min(1).max(2000),
  polygonGeoJSON: GeoJSONPolygonSchema,
  preferences: PreferencesSchema.optional(),
});

export type AskRequest = z.infer<typeof AskRequestSchema>;
export type Preferences = z.infer<typeof PreferencesSchema>;
