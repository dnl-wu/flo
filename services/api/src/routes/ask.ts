import { Hono } from "hono";
import { db } from "../firebase.js";
import { hashClientId } from "../utils/hash.js";
import { normalizeAndSimplifyPolygon, computeRegionHash } from "../utils/polygon.js";
import { AskRequestSchema } from "../schemas/job.js";
import { enqueueProcessJob } from "../services/cloudTasks.js";
import { requireClientId } from "../middleware/clientId.js";
import { config } from "../config.js";
import type { AppVariables } from "../types/hono.js";

const app = new Hono<{ Variables: AppVariables }>();

app.post("/", requireClientId, async (c) => {
  const clientId = c.get("clientId");

  // Parse and validate body
  const body = await c.req.json();
  const parseResult = AskRequestSchema.safeParse(body);

  if (!parseResult.success) {
    return c.json(
      { error: "Invalid request", details: parseResult.error.format() },
      400
    );
  }

  const { prompt, polygonGeoJSON, preferences } = parseResult.data;

  // Normalize and simplify polygon
  const normalizedPolygon = normalizeAndSimplifyPolygon(polygonGeoJSON);
  const regionHash = computeRegionHash(normalizedPolygon);

  // Hash client ID for ownership
  const clientIdHash = hashClientId(clientId);

  // Create job document
  const jobRef = db.collection("jobs").doc();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

  const jobData = {
    status: "queued",
    prompt,
    polygonGeoJSON: normalizedPolygon,
    preferences: preferences ?? { prioritize: "balanced" },
    createdAt: now,
    regionHash,
    clientIdHash,
    progress: {
      pass: 0,
      message: "Queued",
    },
    expiresAt,
  };

  await jobRef.set(jobData);

  // Enqueue Cloud Task
  const serviceUrl = config.nodeEnv === "production"
    ? `https://${config.gcpProjectId}.run.app`
    : `http://localhost:${config.port}`;

  try {
    await enqueueProcessJob(jobRef.id, serviceUrl);
  } catch (error) {
    // If task enqueue fails, update job status
    await jobRef.update({
      status: "failed",
      error: "Failed to enqueue task",
    });
    return c.json({ error: "Failed to enqueue job processing" }, 500);
  }

  return c.json({ jobId: jobRef.id }, 201);
});

export default app;
