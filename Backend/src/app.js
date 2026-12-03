import { ApiError } from "./utils/ApiError.js";
import { metricsEndpoint, metricsMiddleware } from "./utils/metrics.js";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();

// Prometheus HTTP instrumentation & scrape endpoint
app.use(metricsMiddleware);
app.get("/metrics", metricsEndpoint);

// Middlewares
const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:3000,http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: "16kb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "16kb",
  })
);

app.use(express.static("public"));

app.use(cookieParser());

// Routers
import userRouter from "./routes/user.route.js";
import chatRouter from "./routes/chat.route.js";
import healthRouter from "./routes/health.route.js";

app.use("/api/v1/users", userRouter);
app.use("/api/v1/chat", chatRouter);
app.use("/api/v1/health", healthRouter);

app.use((err, req, res, next) => {
  res
    .status(err.statusCode || 500)
    .json(new ApiError(err.statusCode, err.message, err.errors, err.stack));
});

export default app;
