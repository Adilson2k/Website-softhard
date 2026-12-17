import { JWT, OAuth2Client } from "google-auth-library";
import { Router, type Response } from "express";
import { requireCmsRole } from "./auth.js";
import { reportApiFailure } from "./observability.js";

type JsonRecord = Record<string, unknown>;
type ReportRow = {
  dimensionValues?: Array<{ value?: string | null }>;
  metricValues?: Array<{ value?: string | null }>;
};
type ReportResponse = { rows?: ReportRow[] };
type TrafficSource = { source: string; sessions: number };
type AnalyticsSummary = {
  period: "last_30_days";
  generatedAt: string;
  activeUsers: number;
  sessions: number;
  leads: number;
  applications: number;
  trafficSources: TrafficSource[];
};

class AnalyticsConfigurationError extends Error {}

type AnalyticsCredentials =
  | {
      mode: "oauth";
      clientId: string;
      clientSecret: string;
      refreshToken: string;
    }
  | {
      mode: "service-account";
      clientEmail: string;
      privateKey: string;
      delegatedUser?: string;
    };

const cacheDurationMs = 5 * 60 * 1000;
let cachedSummary: { value: AnalyticsSummary; expiresAt: number } | null = null;
let pendingSummary: Promise<AnalyticsSummary> | null = null;
let analyticsClient: JWT | OAuth2Client | null = null;

function getConfig() {
  const propertyId = process.env.GA4_PROPERTY_ID?.trim();
  const serviceAccountJson = process.env.GA4_SERVICE_ACCOUNT_JSON;
  const delegatedUser = process.env.GA4_DELEGATED_USER?.trim();
  const oauthClientId = process.env.GA4_OAUTH_CLIENT_ID?.trim();
  const oauthClientSecret = process.env.GA4_OAUTH_CLIENT_SECRET?.trim();
  const oauthRefreshToken = process.env.GA4_OAUTH_REFRESH_TOKEN?.trim();

  if (!propertyId || !/^\d+$/.test(propertyId)) {
    throw new AnalyticsConfigurationError("GA4 property ID is missing or invalid.");
  }

  const oauthValues = [oauthClientId, oauthClientSecret, oauthRefreshToken];
  const hasOAuthConfig = oauthValues.some(Boolean);
  if (hasOAuthConfig) {
    if (!oauthValues.every(Boolean) || serviceAccountJson || delegatedUser) {
      throw new AnalyticsConfigurationError(
        "Set all three GA4 OAuth credentials and do not mix them with service-account credentials.",
      );
    }

    return {
      propertyId,
      credentials: {
        mode: "oauth" as const,
        clientId: oauthClientId!,
        clientSecret: oauthClientSecret!,
        refreshToken: oauthRefreshToken!,
      },
    };
  }

  if (!serviceAccountJson) {
    throw new AnalyticsConfigurationError("No GA4 API credentials are configured.");
  }
  if (delegatedUser && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(delegatedUser)) {
    throw new AnalyticsConfigurationError("GA4 delegated user must be a valid email address.");
  }

  let serviceAccount: JsonRecord;
  try {
    serviceAccount = JSON.parse(serviceAccountJson) as JsonRecord;
  } catch {
    throw new AnalyticsConfigurationError("GA4 service account configuration is invalid.");
  }

  if (
    typeof serviceAccount.client_email !== "string" ||
    typeof serviceAccount.private_key !== "string"
  ) {
    throw new AnalyticsConfigurationError("GA4 service account configuration is invalid.");
  }

  return {
    propertyId,
    credentials: {
      mode: "service-account" as const,
      clientEmail: serviceAccount.client_email,
      privateKey: serviceAccount.private_key.replace(/\\n/g, "\n"),
      delegatedUser,
    },
  };
}

async function getAnalyticsClient() {
  if (analyticsClient) return analyticsClient;
  const config = getConfig();
  if (config.credentials.mode === "oauth") {
    analyticsClient = new OAuth2Client(
      config.credentials.clientId,
      config.credentials.clientSecret,
    );
    analyticsClient.setCredentials({ refresh_token: config.credentials.refreshToken });
  } else {
    analyticsClient = new JWT({
      email: config.credentials.clientEmail,
      key: config.credentials.privateKey,
      scopes: ["https://www.googleapis.com/auth/analytics.readonly"],
      subject: config.credentials.delegatedUser,
    });
  }
  return analyticsClient;
}

async function runReport(propertyId: string, body: JsonRecord): Promise<ReportResponse> {
  const client = await getAnalyticsClient();
  const response = await client.request<ReportResponse>({
    url: `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
    method: "POST",
    data: body,
  });
  return response.data;
}

function metricValue(row: ReportRow | undefined, index: number): number {
  const value = Number(row?.metricValues?.[index]?.value ?? "0");
  return Number.isFinite(value) ? value : 0;
}

async function fetchSummary(): Promise<AnalyticsSummary> {
  const { propertyId } = getConfig();
  const baseRequest = {
    dateRanges: [{ startDate: "30daysAgo", endDate: "today" }],
  };
  const [overview, sources, events] = await Promise.all([
    runReport(propertyId, {
      ...baseRequest,
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
    }),
    runReport(propertyId, {
      ...baseRequest,
      dimensions: [{ name: "sessionSourceMedium" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 5,
    }),
    runReport(propertyId, {
      ...baseRequest,
      dimensions: [{ name: "eventName" }],
      metrics: [{ name: "eventCount" }],
      dimensionFilter: {
        filter: {
          fieldName: "eventName",
          inListFilter: {
            values: ["generate_lead", "submit_application"],
            caseSensitive: true,
          },
        },
      },
    }),
  ]);

  const eventCounts = new Map(
    (events.rows ?? []).map((row) => [
      row.dimensionValues?.[0]?.value ?? "",
      metricValue(row, 0),
    ]),
  );

  return {
    period: "last_30_days",
    generatedAt: new Date().toISOString(),
    activeUsers: metricValue(overview.rows?.[0], 0),
    sessions: metricValue(overview.rows?.[0], 1),
    leads: eventCounts.get("generate_lead") ?? 0,
    applications: eventCounts.get("submit_application") ?? 0,
    trafficSources: (sources.rows ?? []).map((row) => ({
      source: row.dimensionValues?.[0]?.value || "(not set)",
      sessions: metricValue(row, 0),
    })),
  };
}

async function getSummary(): Promise<AnalyticsSummary> {
  if (cachedSummary && cachedSummary.expiresAt > Date.now()) return cachedSummary.value;
  if (pendingSummary) return pendingSummary;

  pendingSummary = fetchSummary();
  try {
    const value = await pendingSummary;
    cachedSummary = { value, expiresAt: Date.now() + cacheDurationMs };
    return value;
  } finally {
    pendingSummary = null;
  }
}

async function handleError(response: Response, error: unknown) {
  if (error instanceof AnalyticsConfigurationError) {
    response.status(503).json({
      error: "GA4_NOT_CONFIGURED",
      message: "Configure o ID da propriedade e credenciais OAuth ou de service account na API.",
    });
    return;
  }

  console.error("GA4 reporting request failed", error instanceof Error ? error.name : "unknown error");
  await reportApiFailure("GA4 reporting request failed", 502, response);
  response.status(502).json({
    error: "GA4_REPORT_UNAVAILABLE",
    message: "Não foi possível obter métricas do GA4. Verifique a API de dados, as credenciais e as permissões da conta.",
  });
}

export const adminAnalyticsRouter = Router();
adminAnalyticsRouter.use(requireCmsRole("admin", "editor"));
adminAnalyticsRouter.get("/summary", async (_request, response) => {
  try {
    const summary = await getSummary();
    response.set("Cache-Control", "private, max-age=300").json(summary);
  } catch (error) {
    await handleError(response, error);
  }
});
