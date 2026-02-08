import { Storage } from "@google-cloud/storage";
import { config } from "../config.js";
import type { EnrichedCandidate } from "./types.js";

const storage = new Storage();
const BUCKET_NAME = `${config.gcpProjectId}-floapp-candidates`;
const LAYER_VERSION = "v1"; // Increment when feature extraction logic changes

/**
 * Cache enriched candidates in Cloud Storage as JSONL
 * Key: regionHash + layerVersion
 */
export async function saveCandidatesToCache(
  regionHash: string,
  passIndex: number,
  candidates: EnrichedCandidate[]
): Promise<void> {
  if (!config.gcpProjectId) {
    console.warn("[CandidateCache] GCP_PROJECT_ID not set, skipping cache write");
    return;
  }

  try {
    const fileName = `${regionHash}_${LAYER_VERSION}_pass${passIndex}.jsonl`;
    const bucket = storage.bucket(BUCKET_NAME);
    const file = bucket.file(fileName);

    // Convert to JSONL (one JSON object per line)
    const jsonl = candidates.map((c) => JSON.stringify(c)).join("\n");

    await file.save(jsonl, {
      metadata: {
        contentType: "application/jsonl",
        cacheControl: "public, max-age=86400", // 24 hours
      },
    });

    console.log(`[CandidateCache] Saved ${candidates.length} candidates to gs://${BUCKET_NAME}/${fileName}`);
  } catch (error) {
    console.error("[CandidateCache] Failed to save cache:", error);
    // Non-fatal: continue without caching
  }
}

/**
 * Load cached enriched candidates from Cloud Storage
 * Returns null if cache miss
 */
export async function loadCandidatesFromCache(
  regionHash: string,
  passIndex: number
): Promise<EnrichedCandidate[] | null> {
  if (!config.gcpProjectId) {
    return null;
  }

  try {
    const fileName = `${regionHash}_${LAYER_VERSION}_pass${passIndex}.jsonl`;
    const bucket = storage.bucket(BUCKET_NAME);
    const file = bucket.file(fileName);

    const [exists] = await file.exists();
    if (!exists) {
      console.log(`[CandidateCache] Cache miss: ${fileName}`);
      return null;
    }

    const [contents] = await file.download();
    const jsonl = contents.toString("utf-8");

    // Parse JSONL
    const candidates: EnrichedCandidate[] = jsonl
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line));

    console.log(`[CandidateCache] Cache hit: loaded ${candidates.length} candidates from ${fileName}`);
    return candidates;
  } catch (error) {
    console.error("[CandidateCache] Failed to load cache:", error);
    return null; // Cache miss on error
  }
}

/**
 * Ensure bucket exists (call once at startup or on-demand)
 */
export async function ensureCacheBucketExists(): Promise<void> {
  if (!config.gcpProjectId) {
    return;
  }

  try {
    const bucket = storage.bucket(BUCKET_NAME);
    const [exists] = await bucket.exists();

    if (!exists) {
      await storage.createBucket(BUCKET_NAME, {
        location: config.gcpLocation,
        storageClass: "STANDARD",
      });
      console.log(`[CandidateCache] Created bucket: ${BUCKET_NAME}`);
    }
  } catch (error) {
    console.error("[CandidateCache] Failed to ensure bucket:", error);
    // Non-fatal
  }
}
