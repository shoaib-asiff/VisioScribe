import client from "prom-client";

export const register = new client.Registry();

client.collectDefaultMetrics({
  register,
  prefix: "visioscribe_backend_",
});

export const httpRequestsTotal = new client.Counter({
  name: "visioscribe_backend_http_requests_total",
  help: "Total HTTP requests processed by VisioScribe Express Backend",
  labelNames: ["method", "route", "status_code"],
  registers: [register],
});

export const httpRequestDurationSeconds = new client.Histogram({
  name: "visioscribe_backend_http_request_duration_seconds",
  help: "HTTP request latency in seconds for VisioScribe Express Backend",
  labelNames: ["method", "route", "status_code"],
  buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25],
  registers: [register],
});

export const dependencyDurationSeconds = new client.Histogram({
  name: "visioscribe_backend_dependency_duration_seconds",
  help: "Downstream dependency call latency in seconds (model_api, openrouter, cloudinary)",
  labelNames: ["dependency"],
  buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 25],
  registers: [register],
});

export const dependencyErrorsTotal = new client.Counter({
  name: "visioscribe_backend_dependency_errors_total",
  help: "Downstream dependency call failures",
  labelNames: ["dependency"],
  registers: [register],
});

export const chatsCreatedTotal = new client.Counter({
  name: "visioscribe_backend_chats_created_total",
  help: "Total image caption chats created in VisioScribe",
  labelNames: ["user_type"],
  registers: [register],
});

function normalizeRoute(req) {
  if (req.route && req.route.path) {
    const base = req.baseUrl || "";
    return `${base}${req.route.path}`;
  }
  const rawPath = (req.originalUrl || req.url || "/").split("?")[0];
  return rawPath.replace(/\/[a-fA-F0-9]{24}(?=\/|$)/g, "/:id");
}

export const metricsMiddleware = (req, res, next) => {
  if (req.path === "/metrics") {
    return next();
  }
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const route = normalizeRoute(req);
    const status = String(res.statusCode);
    httpRequestsTotal.inc({ method: req.method, route, status_code: status });
    httpRequestDurationSeconds.observe(
      { method: req.method, route, status_code: status },
      durationSec
    );
  });
  next();
};

export const metricsEndpoint = async (_req, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
};
