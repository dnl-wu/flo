import type { Context, Next } from "hono";

export async function requireClientId(c: Context, next: Next) {
  const clientId = c.req.header("X-Client-Id");

  if (!clientId) {
    return c.json({ error: "X-Client-Id header is required" }, 400);
  }

  // Store in context for use by route handlers
  c.set("clientId", clientId);

  await next();
}
