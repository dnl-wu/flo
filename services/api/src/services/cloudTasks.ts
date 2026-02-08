import { CloudTasksClient } from "@google-cloud/tasks";
import { config } from "../config.js";

const client = new CloudTasksClient();

export async function enqueueProcessJob(jobId: string, serviceUrl: string) {
  if (!config.gcpProjectId) {
    throw new Error("GCP_PROJECT_ID is required for Cloud Tasks");
  }

  const queuePath = client.queuePath(
    config.gcpProjectId,
    config.gcpLocation,
    config.cloudTasksQueue
  );

  const task = {
    httpRequest: {
      httpMethod: "POST" as const,
      url: `${serviceUrl}/tasks/processJob`,
      headers: {
        "Content-Type": "application/json",
      },
      body: Buffer.from(JSON.stringify({ jobId })).toString("base64"),
    },
  };

  const [response] = await client.createTask({
    parent: queuePath,
    task,
  });

  return response.name;
}
