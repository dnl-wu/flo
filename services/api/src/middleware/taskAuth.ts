import type { Context, Next } from "hono";
import { OAuth2Client } from "google-auth-library";
import { config } from "../config.js";

const oauth2Client = new OAuth2Client();

export async function verifyCloudTask(c: Context, next: Next) {
  // Method 1: OIDC Token Verification (preferred for production)
  const authHeader = c.req.header("Authorization");

  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.substring(7);

    try {
      // Verify the OIDC token from Cloud Tasks
      // Cloud Tasks automatically adds the Authorization header with OIDC token
      const ticket = await oauth2Client.verifyIdToken({
        idToken: token,
        audience: `https://${c.req.header("host")}`,
      });

      const payload = ticket.getPayload();

      // Verify it's from Cloud Tasks
      if (payload?.email?.includes("cloudtasks")) {
        await next();
        return;
      }
    } catch (error) {
      // Token verification failed, try fallback
      console.error("OIDC verification failed:", error);
    }
  }

  // Method 2: Shared Secret (fallback for local dev)
  const sharedSecret = c.req.header("X-CloudTasks-Secret");

  if (config.tasksSharedSecret && sharedSecret === config.tasksSharedSecret) {
    await next();
    return;
  }

  // Neither method succeeded
  return c.json({ error: "Unauthorized - Invalid Cloud Tasks credentials" }, 401);
}
