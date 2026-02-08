import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { config } from "./config.js";
import askRoutes from "./routes/ask.js";
import jobRoutes from "./routes/job.js";
import tasksRoutes from "./routes/tasks.js";

const app = new Hono();

// Structured logging middleware
app.use("*", async (c, next) => {
  const start = Date.now();
  await next();
  const duration = Date.now() - start;

  const log = {
    severity: c.res.status >= 500 ? "ERROR" : c.res.status >= 400 ? "WARNING" : "INFO",
    message: `${c.req.method} ${c.req.path} ${c.res.status}`,
    httpRequest: {
      requestMethod: c.req.method,
      requestUrl: c.req.url,
      status: c.res.status,
      latency: `${duration}ms`,
    },
  };

  process.stdout.write(JSON.stringify(log) + "\n");
});

// Health check
app.get("/healthz", (c) => {
  return c.json({ status: "ok" });
});

// Routes
app.route("/ask", askRoutes);
app.route("/job", jobRoutes);
app.route("/tasks", tasksRoutes);

// Start server
serve({ fetch: app.fetch, port: config.port }, (info) => {
  const log = {
    severity: "INFO",
    message: `Server listening on port ${info.port} (${config.nodeEnv})`,
  };
  process.stdout.write(JSON.stringify(log) + "\n");
});

export default app;
