import { BigQuery } from "@google-cloud/bigquery";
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
class AnalyticsExportNotReadyError extends Error {}

type AnalyticsCredentials =
  | {
      mode: "bigquery";
      projectId: string;
      datasetId: string;
      location: string;
      timeZone: string;
      clientEmail: string;
      privateKey: string;
    }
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
let bigQueryClient: BigQuery | null = null;

function getConfig() {
  const propertyId = process.env.GA4_PROPERTY_ID?.trim();
  const bigQueryProjectId = process.env.GA4_BIGQUERY_PROJECT_ID?.trim();
  const bigQueryDatasetId = process.env.GA4_BIGQUERY_DATASET?.trim() || `analytics_${propertyId}`;
  const bigQueryLocation = process.env.GA4_BIGQUERY_LOCATION?.trim() || "EU";
  const bigQueryTimeZone = process.env.GA4_BIGQUERY_TIME_ZONE?.trim() || "UTC";
  const serviceAccountJson = process.env.GA4_SERVICE_ACCOUNT_JSON;
  const delegatedUser = process.env.GA4_DELEGATED_USER?.trim();
  const oauthClientId = process.env.GA4_OAUTH_CLIENT_ID?.trim();
  const oauthClientSecret = process.env.GA4_OAUTH_CLIENT_SECRET?.trim();
  const oauthRefreshToken = process.env.GA4_OAUTH_REFRESH_TOKEN?.trim();
  const hasBigQueryConfig = Boolean(
    bigQueryProjectId ||
    process.env.GA4_BIGQUERY_DATASET ||
    process.env.GA4_BIGQUERY_LOCATION ||
    process.env.GA4_BIGQUERY_TIME_ZONE
  );

  if (!propertyId || !/^\d+$/.test(propertyId)) {
    throw new AnalyticsConfigurationError("GA4 property ID is missing or invalid.");
  }

  const oauthValues = [oauthClientId, oauthClientSecret, oauthRefreshToken];
  const hasOAuthConfig = oauthValues.some(Boolean);
  if (hasBigQueryConfig) {
    if (
      !bigQueryProjectId ||
      !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(bigQueryProjectId) ||
      !/^[A-Za-z_][A-Za-z0-9_]{0,1023}$/.test(bigQueryDatasetId) ||
      !/^[A-Za-z0-9-]+$/.test(bigQueryLocation) ||
      hasOAuthConfig ||
      serviceAccountJson ||
      delegatedUser
    ) {
      throw new AnalyticsConfigurationError(
        "Set a valid BigQuery project and do not mix BigQuery with direct GA4 API credentials.",
      );
    }

    let clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
    let privateKey = process.env.FIREBASE_PRIVATE_KEY;
    const firebaseServiceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    if (firebaseServiceAccountJson) {
      let firebaseServiceAccount: JsonRecord;
      try {
        firebaseServiceAccount = JSON.parse(firebaseServiceAccountJson) as JsonRecord;
      } catch {
        throw new AnalyticsConfigurationError("Firebase service account configuration is invalid.");
      }

      clientEmail = typeof firebaseServiceAccount.client_email === "string"
        ? firebaseServiceAccount.client_email
        : undefined;
      privateKey = typeof firebaseServiceAccount.private_key === "string"
        ? firebaseServiceAccount.private_key
        : undefined;
    }

    if (!clientEmail || !privateKey) {
      throw new AnalyticsConfigurationError(
        "BigQuery reporting requires the API's Firebase service-account credentials.",
      );
    }

    return {
      propertyId,
      credentials: {
        mode: "bigquery" as const,
        projectId: bigQueryProjectId,
        datasetId: bigQueryDatasetId,
        location: bigQueryLocation,
        timeZone: bigQueryTimeZone,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n"),
      },
    };
  }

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
  if (config.credentials.mode === "bigquery") {
    throw new AnalyticsConfigurationError("The GA4 Data API client is unavailable in BigQuery mode.");
  }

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

function getBigQueryClient(credentials: Extract<AnalyticsCredentials, { mode: "bigquery" }>) {
  if (bigQueryClient) return bigQueryClient;
  bigQueryClient = new BigQuery({
    projectId: credentials.projectId,
    location: credentials.location,
    credentials: {
      client_email: credentials.clientEmail,
      private_key: credentials.privateKey,
    },
  });
  return bigQueryClient;
}

function bigQueryNumber(value: unknown): number {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
}

async function fetchBigQuerySummary(
  credentials: Extract<AnalyticsCredentials, { mode: "bigquery" }>,
): Promise<AnalyticsSummary> {
  const client = getBigQueryClient(credentials);
  let tables;
  try {
    [tables] = await client
      .dataset(credentials.datasetId, { projectId: credentials.projectId, location: credentials.location })
      .getTables({ maxResults: 1 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 404
    ) {
      throw new AnalyticsExportNotReadyError();
    }
    throw error;
  }

  if (!tables.some((table) => typeof table.id === "string" && /^events_\d{8}$/.test(table.id))) {
    throw new AnalyticsExportNotReadyError();
  }

  const tablePattern = `\`${credentials.projectId}.${credentials.datasetId}.events_*\``;
  const dateFilter = `_TABLE_SUFFIX BETWEEN FORMAT_DATE(
    '%Y%m%d',
    DATE_SUB(CURRENT_DATE(@timeZone), INTERVAL 30 DAY)
  ) AND FORMAT_DATE(
    '%Y%m%d',
    DATE_SUB(CURRENT_DATE(@timeZone), INTERVAL 1 DAY)
  )`;
  const queryOptions = {
    location: credentials.location,
    params: { timeZone: credentials.timeZone },
    useLegacySql: false,
  };
  const [overviewRows] = await client.query({
    ...queryOptions,
    query: `SELECT
      COUNT(DISTINCT IF(is_active_user, user_pseudo_id, NULL)) AS activeUsers,
      COUNTIF(event_name = 'session_start') AS sessions,
      COUNTIF(event_name = 'generate_lead') AS leads,
      COUNTIF(event_name = 'submit_application') AS applications
    FROM ${tablePattern}
    WHERE ${dateFilter}`,
  });
  const [sourceRows] = await client.query({
    ...queryOptions,
    query: `SELECT
      CONCAT(
        COALESCE(
          NULLIF(session_traffic_source_last_click.cross_channel_campaign.source, ''),
          NULLIF(session_traffic_source_last_click.manual_campaign.source, ''),
          NULLIF(collected_traffic_source.manual_source, ''),
          NULLIF(traffic_source.source, ''),
          '(not set)'
        ),
        ' / ',
        COALESCE(
          NULLIF(session_traffic_source_last_click.cross_channel_campaign.medium, ''),
          NULLIF(session_traffic_source_last_click.manual_campaign.medium, ''),
          NULLIF(collected_traffic_source.manual_medium, ''),
          NULLIF(traffic_source.medium, ''),
          '(not set)'
        )
      ) AS source,
      COUNT(*) AS sessions
    FROM ${tablePattern}
    WHERE ${dateFilter} AND event_name = 'session_start'
    GROUP BY source
    ORDER BY sessions DESC
    LIMIT 5`,
  });

  const overview = overviewRows[0] ?? {};
  return {
    period: "last_30_days",
    generatedAt: new Date().toISOString(),
    activeUsers: bigQueryNumber(overview.activeUsers),
    sessions: bigQueryNumber(overview.sessions),
    leads: bigQueryNumber(overview.leads),
    applications: bigQueryNumber(overview.applications),
    trafficSources: sourceRows.map((row) => ({
      source: String(row.source || "(not set)"),
      sessions: bigQueryNumber(row.sessions),
    })),
  };
}

async function fetchSummary(): Promise<AnalyticsSummary> {
  const config = getConfig();
  if (config.credentials.mode === "bigquery") {
    return fetchBigQuerySummary(config.credentials);
  }

  const { propertyId } = config;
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
      message: "Configure o ID da propriedade e um método válido de acesso às métricas do GA4.",
    });
    return;
  }

  if (error instanceof AnalyticsExportNotReadyError) {
    response.status(503).json({
      error: "GA4_BIGQUERY_EXPORT_NOT_READY",
      message: "A exportação diária do GA4 ainda não criou tabelas no BigQuery. Aguarde até 24 horas e confirme a ligação.",
    });
    return;
  }

  console.error("GA4 reporting request failed", error instanceof Error ? error.name : "unknown error");
  await reportApiFailure("GA4 reporting request failed", 502, response);
  response.status(502).json({
    error: "GA4_REPORT_UNAVAILABLE",
    message: "Não foi possível obter métricas do GA4. Verifique a exportação BigQuery, as credenciais da API e as permissões do dataset.",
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
