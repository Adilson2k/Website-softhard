import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { OAuth2Client } from "google-auth-library";

type OAuthClientDetails = { client_id: string; client_secret: string };
type OAuthClientFile = { web?: OAuthClientDetails; installed?: OAuthClientDetails };

const clientFilePath = process.env.GA4_OAUTH_CLIENT_FILE;
if (!clientFilePath) {
  throw new Error("Set GA4_OAUTH_CLIENT_FILE to the downloaded OAuth client JSON path.");
}

const clientFile = JSON.parse(await readFile(clientFilePath, "utf8")) as OAuthClientFile;
const clientDetails = clientFile.web ?? clientFile.installed;
if (!clientDetails?.client_id || !clientDetails.client_secret) {
  throw new Error("The OAuth client JSON does not contain a client ID and client secret.");
}

const redirectUri = "http://localhost:8765/oauth2callback";
const callbackUrl = new URL(redirectUri);
const state = randomBytes(32).toString("hex");
const oauthClient = new OAuth2Client(
  clientDetails.client_id,
  clientDetails.client_secret,
  redirectUri,
);

let resolveCode: ((code: string) => void) | undefined;
let rejectCode: ((error: Error) => void) | undefined;
const authorizationCode = new Promise<string>((resolve, reject) => {
  resolveCode = resolve;
  rejectCode = reject;
});

const server = createServer((request, response) => {
  const requestUrl = new URL(request.url ?? "/", redirectUri);
  if (requestUrl.pathname !== callbackUrl.pathname) {
    response.writeHead(404).end();
    return;
  }

  if (requestUrl.searchParams.get("state") !== state) {
    response.writeHead(400, { "Cache-Control": "no-store" }).end("Invalid OAuth state.");
    rejectCode?.(new Error("OAuth state validation failed."));
    return;
  }

  const oauthError = requestUrl.searchParams.get("error");
  if (oauthError) {
    response.writeHead(400, { "Cache-Control": "no-store" }).end("Google authorization failed.");
    rejectCode?.(new Error(`Google authorization failed: ${oauthError}`));
    return;
  }

  const code = requestUrl.searchParams.get("code");
  if (!code) {
    response.writeHead(400, { "Cache-Control": "no-store" }).end("Authorization code missing.");
    rejectCode?.(new Error("Google did not return an authorization code."));
    return;
  }

  response.writeHead(200, {
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
  }).end("Google authorization complete. Return to the terminal.");
  resolveCode?.(code);
});

let serverListening = false;
try {
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(8765, "127.0.0.1", () => {
      serverListening = true;
      resolve();
    });
  });

  const authorizationUrl = oauthClient.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/analytics.readonly"],
    state,
  });
  console.log("Open this URL and authorize with the Google account that has GA4 Viewer access:");
  console.log(authorizationUrl);

  const timeout = setTimeout(() => {
    rejectCode?.(new Error("OAuth authorization timed out after fifteen minutes."));
  }, 15 * 60 * 1000);

  try {
    const code = await authorizationCode;
    const { tokens } = await oauthClient.getToken(code);
    if (!tokens.refresh_token) {
      throw new Error("Google returned no refresh token. Revoke the app's access and authorize again.");
    }

    console.log("OAuth setup succeeded. Add this value directly to the API's GA4_OAUTH_REFRESH_TOKEN secret:");
    console.log(tokens.refresh_token);
    console.log("Do not share this token or commit it to the repository.");
  } finally {
    clearTimeout(timeout);
  }
} finally {
  if (serverListening) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
}
