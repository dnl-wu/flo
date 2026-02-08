import { Hono } from "hono";
import { db } from "../firebase.js";
import { hashClientId } from "../utils/hash.js";
import { requireClientId } from "../middleware/clientId.js";
import type { AppVariables } from "../types/hono.js";

const app = new Hono<{ Variables: AppVariables }>();

app.get("/:jobId", requireClientId, async (c) => {
  const jobId = c.req.param("jobId");
  const clientId = c.get("clientId");

  // Hash the client ID to compare with stored hash
  const clientIdHash = hashClientId(clientId);

  // Fetch job document
  const jobRef = db.collection("jobs").doc(jobId);
  const jobDoc = await jobRef.get();

  if (!jobDoc.exists) {
    return c.json({ error: "Job not found" }, 404);
  }

  const jobData = jobDoc.data()!;

  // Verify ownership
  if (jobData.clientIdHash !== clientIdHash) {
    return c.json({ error: "Unauthorized" }, 403);
  }

  // Fetch sites if job is completed
  let sites = undefined;
  if (jobData.status === "completed") {
    const sitesSnapshot = await jobRef.collection("sites").get();
    sites = sitesSnapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));
  }

  // Build response
  const response: any = {
    jobId,
    status: jobData.status,
    progress: jobData.progress,
    createdAt: jobData.createdAt.toDate().toISOString(),
  };

  if (sites) {
    response.sites = sites;
  }

  if (jobData.error) {
    response.error = jobData.error;
  }

  return c.json(response);
});

export default app;
