import { Hono } from "hono";
import { db } from "../firebase.js";
import { verifyCloudTask } from "../middleware/taskAuth.js";
import { runPass1, runPass2 } from "../services/pipeline.js";

const app = new Hono();

app.post("/processJob", verifyCloudTask, async (c) => {
  const body = await c.req.json();
  const { jobId } = body;

  if (!jobId) {
    return c.json({ error: "jobId is required" }, 400);
  }

  const jobRef = db.collection("jobs").doc(jobId);
  const jobDoc = await jobRef.get();

  if (!jobDoc.exists) {
    return c.json({ error: "Job not found" }, 404);
  }

  const jobData = jobDoc.data()!;

  // Idempotency: If job is already completed or processing, exit
  if (jobData.status === "completed" || jobData.status === "failed") {
    return c.json({ success: true, message: "Job already finished" });
  }

  // Cast to expected type
  const typedJobData = {
    prompt: jobData.prompt as string,
    polygonGeoJSON: jobData.polygonGeoJSON,
    preferences: jobData.preferences as { prioritize?: "balanced" | "access" | "water" },
  };

  try {
    // Set status to processing
    await jobRef.update({
      status: "processing",
      progress: {
        pass: 0,
        message: "Starting pipeline",
      },
    });

    // Pass 1: Site discovery
    await jobRef.update({
      progress: {
        pass: 1,
        message: "Discovering candidate sites",
      },
    });

    const pass1Sites = await runPass1(db, jobId, typedJobData);

    // Write Pass 1 sites to subcollection (use site.id as doc ID)
    const sitesCollection = jobRef.collection("sites");
    const batch1 = db.batch();
    pass1Sites.forEach((site) => {
      const siteRef = sitesCollection.doc(site.id); // Use deterministic ID
      batch1.set(siteRef, site);
    });
    await batch1.commit();

    // Pass 2: Site refinement
    await jobRef.update({
      progress: {
        pass: 2,
        message: "Refining sites and calculating scores",
      },
    });

    const pass2Sites = await runPass2(db, jobId, typedJobData, pass1Sites);

    // Upsert Pass 2 sites (overwrite score/why/features by ID)
    const batch2 = db.batch();
    pass2Sites.forEach((site) => {
      const siteRef = sitesCollection.doc(site.id); // Use deterministic ID for upsert
      batch2.set(siteRef, site, { merge: false }); // Overwrite completely
    });
    await batch2.commit();

    // Mark job as completed
    await jobRef.update({
      status: "completed",
      progress: {
        pass: 2,
        message: "Analysis complete",
      },
    });

    return c.json({ success: true, sitesFound: pass2Sites.length });
  } catch (error) {
    // On error, mark job as failed
    await jobRef.update({
      status: "failed",
      error: error instanceof Error ? error.message : "Unknown error",
    });

    throw error;
  }
});

export default app;
