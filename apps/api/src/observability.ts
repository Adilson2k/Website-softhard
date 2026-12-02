import type { Response } from "express";

const environments = ["production", "staging", "development"] as const;
type AppEnvironment = (typeof environments)[number];

type GuardiaoConfig = {
  apiUrl: string;
  projectId: string;
  apiKey: string;
  environment: AppEnvironment;
  appVersion?: string;
};

function isAppEnvironment(value: string | undefined): value is AppEnvironment {
  return environments.some((environment) => environment === value);
}

function loadGuardiaoConfig(): GuardiaoConfig | undefined {
  const apiUrl = process.env.GUARDIAO_API_URL?.trim();
  const projectId = process.env.GUARDIAO_PROJECT_ID?.trim();
  const apiKey = process.env.GUARDIAO_INGEST_API_KEY?.trim();
  const environment = process.env.APP_ENVIRONMENT?.trim();
  const appVersion = process.env.APP_VERSION?.trim();

  if (!apiUrl && !projectId && !apiKey) return undefined;

  if (!apiUrl || !projectId || !apiKey || !environment) {
    const missing = [
      ["GUARDIAO_API_URL", apiUrl],
      ["GUARDIAO_PROJECT_ID", projectId],
      ["GUARDIAO_INGEST_API_KEY", apiKey],
      ["APP_ENVIRONMENT", environment],
    ].filter(([, value]) => !value).map(([name]) => name);
    throw new Error(`Incomplete Guardiao configuration. Missing: ${missing.join(", ")}`);
  }

  if (!isAppEnvironment(environment)) {
    throw new Error("APP_ENVIRONMENT must be production, staging, or development.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(apiUrl);
  } catch {
    throw new Error("GUARDIAO_API_URL must be an absolute URL ending in /api/v1.");
  }

  const normalizedPath = parsedUrl.pathname.replace(/\/+$/, "");
  if (normalizedPath !== "/api/v1") {
    throw new Error("GUARDIAO_API_URL must end in /api/v1.");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.hostname !== "localhost" && parsedUrl.hostname !== "127.0.0.1") {
    throw new Error("GUARDIAO_API_URL must use HTTPS outside localhost.");
  }

  return {
    apiUrl: parsedUrl.toString().replace(/\/+$/, ""),
    projectId,
    apiKey,
    environment,
    ...(appVersion ? { appVersion } : {}),
  };
}

const guardiaoConfig = loadGuardiaoConfig();

export async function reportApiFailure(message: string, statusCode: number, response: Response): Promise<void> {
  if (!guardiaoConfig) return;

  const routePath = response.req.route?.path;
  const route = typeof routePath === "string" ? `${response.req.baseUrl}${routePath}` : undefined;
  const requestId = response.locals.guardiaoRequestId;
  const context = {
    method: response.req.method,
    statusCode,
    ...(typeof requestId === "string" ? { requestId } : {}),
    ...(route ? { route } : {}),
    ...(guardiaoConfig.appVersion ? { releaseVersion: guardiaoConfig.appVersion } : {}),
    metadata: { service: "website-softhard-api" },
  };

  try {
    const result = await fetch(`${guardiaoConfig.apiUrl}/logs/ingest`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-guardiao-api-key": guardiaoConfig.apiKey,
      },
      body: JSON.stringify({
        projectId: guardiaoConfig.projectId,
        environment: guardiaoConfig.environment,
        severity: "critical",
        message: `${message} (HTTP ${statusCode})`,
        context,
      }),
      signal: AbortSignal.timeout(3000),
    });

    if (!result.ok) {
      console.error("Guardiao rejected an API error event", result.status);
    }
  } catch (error) {
    console.error("Guardiao API error event delivery failed", error instanceof Error ? error.name : "unknown error");
  }
}
