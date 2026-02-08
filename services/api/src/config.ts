export interface Config {
  port: number;
  nodeEnv: string;
  gcpProjectId: string | undefined;
  gcpLocation: string;
  cloudTasksQueue: string;
  serverSalt: string;
  tasksSharedSecret: string | undefined;
  googleMapsApiKey: string | undefined;
  geminiApiKey: string | undefined;
  logLevel: string;
}

export function loadConfig(): Config {
  const serverSalt = process.env["SERVER_SALT"];
  if (!serverSalt) {
    throw new Error("SERVER_SALT environment variable is required");
  }

  return {
    port: parseInt(process.env["PORT"] ?? "8080", 10),
    nodeEnv: process.env["NODE_ENV"] ?? "development",
    gcpProjectId: process.env["GCP_PROJECT_ID"],
    gcpLocation: process.env["GCP_LOCATION"] ?? "us-central1",
    cloudTasksQueue: process.env["CLOUD_TASKS_QUEUE"] ?? "job-processing",
    serverSalt,
    tasksSharedSecret: process.env["TASKS_SHARED_SECRET"],
    googleMapsApiKey: process.env["GOOGLE_MAPS_API_KEY"],
    geminiApiKey: process.env["GEMINI_API_KEY"],
    logLevel: process.env["LOG_LEVEL"] ?? "info",
  };
}

export const config = loadConfig();
