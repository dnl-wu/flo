import { initializeApp, cert, getApps, type App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { config } from "./config.js";

let app: App;

if (getApps().length === 0) {
  const serviceAccountPath = process.env["GOOGLE_APPLICATION_CREDENTIALS"];

  if (serviceAccountPath) {
    // Local dev: use service account JSON file
    // Set GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
    app = initializeApp({
      credential: cert(serviceAccountPath),
      projectId: config.gcpProjectId,
    });
  } else {
    // Cloud Run: uses Application Default Credentials automatically
    app = initializeApp({
      projectId: config.gcpProjectId,
    });
  }
} else {
  app = getApps()[0]!;
}

export const db = getFirestore(app);
export const auth = getAuth(app);
export { app };
