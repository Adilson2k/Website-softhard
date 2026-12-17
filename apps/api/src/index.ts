import "dotenv/config";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import * as rateLimit from "express-rate-limit";
import { randomUUID } from "node:crypto";
import { adminAnalyticsRouter } from "./analytics.js";
import { blobRouter } from "./blob.js";
import { adminLeadsRouter, publicApplicationsRouter, publicLeadsRouter } from "./leads.js";
import { reportApiFailure } from "./observability.js";
import { adminPostsRouter, publicPostsRouter } from "./posts.js";
import { adminSiteContentRouter, publicSiteContentRouter } from "./site-content.js";
import { sessionRouter } from "./session.js";
import { adminUsersRouter } from "./users.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const allowedOrigins = new Set(
  (process.env.CORS_ORIGIN ?? "http://localhost:5174,http://localhost:3002")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
);

app.disable("x-powered-by");
app.set(
  "trust proxy",
  process.env.TRUST_PROXY === "true" || process.env.VERCEL === "1" ? 1 : false,
);
app.use((_request, response, next) => {
  response.locals.guardiaoRequestId = randomUUID();
  next();
});
const corsMiddleware = cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    callback(Object.assign(new Error("Origin is not allowed."), { status: 403 }));
  },
});
app.use((request, response, next) => {
  const origin = request.get("origin");
  const requestOrigin = `${request.protocol}://${request.get("host")}`;

  if (!origin || origin === requestOrigin) {
    next();
    return;
  }

  corsMiddleware(request, response, next);
});
app.use("/api/blob", express.raw({ type: ["image/jpeg", "image/png", "image/webp", "image/gif"], limit: "10mb" }), blobRouter);

app.get("/api/health", (_request, response) => {
  response.json({
    status: "ok",
    firebaseProjectConfigured: Boolean(process.env.FIREBASE_PROJECT_ID),
  });
});

const leadSubmissionLimit = rateLimit.rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "RATE_LIMITED", message: "Too many submissions. Try again later." },
});

const applicationSubmissionLimit = rateLimit.rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "RATE_LIMITED", message: "Too many applications. Try again later." },
});

app.use("/api/applications", applicationSubmissionLimit, express.json({ limit: "3mb" }), publicApplicationsRouter);
app.use(express.json({ limit: "64kb" }));
app.use("/api/posts", publicPostsRouter);
app.use("/api/content", publicSiteContentRouter);
app.use("/api/auth", sessionRouter);
app.use("/api/admin/analytics", adminAnalyticsRouter);
app.use("/api/admin/posts", adminPostsRouter);
app.use("/api/admin/content", adminSiteContentRouter);
app.use("/api/leads", leadSubmissionLimit, publicLeadsRouter);
app.use("/api/admin/leads", adminLeadsRouter);
app.use("/api/admin/users", adminUsersRouter);

app.use((_request, response) => {
  response.status(404).json({ error: "NOT_FOUND", message: "Route not found." });
});

const errorHandler: ErrorRequestHandler = async (error, _request, response, _next) => {
  const status = typeof error?.status === "number" ? error.status : error?.type === "entity.parse.failed" ? 400 : 500;
  if (status >= 500) {
    console.error("Unhandled API error", error instanceof Error ? error.name : "unknown error");
    await reportApiFailure("Unhandled API error", status, response);
  }
  response.status(status).json({
    error: status === 400 ? "INVALID_JSON" : status === 403 ? "ORIGIN_NOT_ALLOWED" : status === 413 ? "PAYLOAD_TOO_LARGE" : "INTERNAL_ERROR",
    message: status === 400 ? "Request body must contain valid JSON." : status === 403 ? "This origin is not allowed." : status === 413 ? "The application payload is too large." : "The request could not be completed.",
  });
};
app.use(errorHandler);

app.listen(port, () => {
  console.log(`API listening at http://localhost:${port}`);
});
