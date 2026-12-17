# Softhard CMS API

Express API for public site content, institutional news articles, and contact-lead workflows. Firestore access stays on the server through Firebase Admin; never commit service-account files or credentials.

## Local setup

From the monorepo root, install dependencies and copy `.env.example` to `.env` inside `apps/api`. Set `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`. In managed deployments, configure these as encrypted environment secrets. The private key accepts escaped `\\n` sequences or real line breaks. Alternatively, `FIREBASE_SERVICE_ACCOUNT_JSON` is supported as a single deployment secret. Application Default Credentials remain available when neither service-account option is set.

```powershell
npm install
npm run dev --workspace=api
```

The web app defaults to `/api`; the Vite development proxy forwards these requests to `http://localhost:3001`. Set `VITE_API_URL` in `apps/web/.env.local` only when using a different API base URL, ending in `/api` (for example, `http://localhost:3001/api`). `CORS_ORIGIN` accepts a comma-separated allowlist. Set `TRUST_PROXY=true` only when the API is behind a trusted reverse proxy so rate limits use the client IP. Vercel sets `VERCEL=1`, which enables the proxy trust and is used to serve the CMS under `/cms`.

## Routes

| Method | Route | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | API status and whether a Firebase project ID is configured |
| GET | `/api/auth/me` | Firebase ID token | Resolve the signed-in CMS user's server-side role |
| GET | `/api/posts` | Public | Published posts; optional `category` query |
| GET | `/api/posts/:slug` | Public | One published post by slug |
| GET | `/api/posts/sitemap.xml` | Public | XML sitemap of published article URLs |
| GET | `/api/content` | Public | Published services, clients, team, portfolio, talent areas, and public contact settings; CDN cache for 60 seconds |
| GET | `/api/admin/content/pages` | Firebase admin/editor | Read editable homepage, About, and product-page copy |
| PUT | `/api/admin/content/pages` | Firebase admin/editor | Update validated homepage, About, and product-page copy |
| GET | `/api/admin/analytics/summary` | Firebase admin/editor | GA4 summary for the last 30 days: active users, sessions, leads, applications, and top traffic sources |
| GET | `/api/admin/content/:type` | Firebase admin/editor | List managed content; `:type` is `services`, `clients`, `team`, `portfolio`, or `talent-areas` |
| POST | `/api/admin/content/:type` | Firebase admin/editor | Create a draft or published content item |
| PATCH | `/api/admin/content/:type/:id` | Firebase admin/editor | Update a content item or change its publication status |
| DELETE | `/api/admin/content/:type/:id` | Firebase admin | Delete a content item |
| GET | `/api/admin/content/settings` | Firebase admin | Read public contact/footer settings |
| PUT | `/api/admin/content/settings` | Firebase admin | Update public contact/footer settings |
| GET | `/api/admin/posts` | Firebase admin/editor | List posts; optional `status=draft\|published` |
| POST | `/api/admin/posts` | Firebase admin/editor | Create a post |
| PATCH | `/api/admin/posts/:id` | Firebase admin/editor | Update a post or publish/unpublish it |
| DELETE | `/api/admin/posts/:id` | Firebase admin | Delete a post |
| POST | `/api/leads` | Public, rate-limited | Receive a contact-form request |
| POST | `/api/applications` | Public, rate-limited | Receive a spontaneous application and optional CV (PDF/DOC/DOCX; maximum 2 MB) |
| GET | `/api/admin/leads` | Firebase admin | List leads; optional `status` and `limit` |
| GET | `/api/admin/leads/:id` | Firebase admin | Read a lead and its activity |
| GET | `/api/admin/leads/:id/resume` | Firebase admin | Download an application CV from private Vercel Blob storage |
| PATCH | `/api/admin/leads/:id` | Firebase admin | Update status, assignee, next step, follow-up date, or add a note |
| GET | `/api/admin/users` | Firebase admin | List CMS accounts with their roles |
| POST | `/api/admin/users` | Firebase admin | Create an email/password CMS account and assign its admin/editor role |
| PATCH | `/api/admin/users/:uid` | Firebase admin | Update a CMS account's name, email, role, or enabled state |
| DELETE | `/api/admin/users/:uid` | Firebase admin | Permanently delete a Firebase Authentication account |
| POST | `/api/blob/upload?category=blog\|content\|temp` | Firebase admin/editor | Upload an image to Vercel Blob (10 MB maximum) |
| DELETE | `/api/blob/delete` | Firebase admin/editor | Delete a public Vercel Blob image |

Admin requests must send `Authorization: Bearer <Firebase ID token>`. Access is resolved from current Firebase Authentication custom claims (`cmsRole=admin` or `cmsRole=editor`); verified addresses in the server-only `CMS_ADMIN_EMAILS` variable are also treated as bootstrap administrators. Only admins can access lead records because they contain contact information.

The create-user endpoint validates the trimmed name (2–100 characters), email format and length (maximum 254 characters), password length (8–128 characters), and role (`admin` or `editor`) before calling Firebase Authentication. Firebase remains responsible for enforcing its configured password policy and rejecting duplicate email addresses.

Administrators can edit a CMS user's display name, email, CMS role (`admin`, `editor`, or no access), and enabled/disabled state. Changing an email address resets its verified status. An administrator cannot remove their own administrator access or disable their own account; addresses in `CMS_ADMIN_EMAILS` cannot have their administrator access removed through the CMS. The API resolves access from current Firebase Authentication custom claims, so panel-created accounts do not need individual entries in `CMS_ADMIN_EMAILS`; that variable is reserved for bootstrap administrators.

Administrators can permanently delete user accounts from Firebase Authentication. The API prevents self-deletion and deletion of the last active administrator. Deletion removes the Authentication account only; it does not delete authored posts or other Firestore records.

## Firestore collections

### `blog_posts`

Posts store `title`, unique `slug`, `content`, `coverImage`, `author`, `authorId`, `category`, `tags`, `status`, `publishedAt`, `createdAt`, `updatedAt`, and optional `seo.metaTitle` / `seo.metaDescription`. Status is `draft` or `published`. Public endpoints only return published records. Content is treated as text by the public web app; rich text is not inserted as raw HTML.

### Site content

The public-content endpoint reads `site_services`, `site_clients`, `site_team`, `site_portfolio`, and `site_talent_areas`. Each record has a unique slug within its collection, a `draft` or `published` status, and a `sortOrder`; only published records are returned publicly. Contact and footer data live in `site_settings/public`; editable home, About, and product-page copy is in `site_pages/public`. Public responses use `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300`, so CMS changes normally appear within a minute while the CDN can serve stale content during revalidation.

Run `npm run seed:site-content --workspace=api` once after Firebase Admin is configured to import the current website defaults. The script only populates empty collections and skips existing settings/content, so it is safe to retry after partial failure. It does not import candidate applications or other lead data. Editors can manage published site content and institutional pages; only administrators can delete items or change contact settings.

### `leads`

Contact requests and spontaneous applications share this collection. Applications store candidate contact details, area of interest, presentation, optional portfolio URL, and the private Blob pathname and filename for an optional CV. CVs are private, never exposed in public API responses, and can only be downloaded through the admin-only resume route. New records start at `new`; lead reads and updates require an admin token. Public forms are limited to five submissions per IP per 15 minutes and silently discard forms that fill the hidden honeypot field. CVs must be valid PDF, legacy DOC, or DOCX files no larger than 2 MB after client-side best-effort optimization.

## Configuration notes

- `FIREBASE_PROJECT_ID` is required when a Firestore operation or token verification runs. No credentials are bundled with this source.
- `PUBLIC_SITE_URL` optionally sets the HTTPS site origin used in the published-articles sitemap; defaults to `https://website-softhard.vercel.app`.
- `GA4_PROPERTY_ID` is the numeric GA4 property ID (not the web stream Measurement ID). Configure exactly one server-side authentication method: OAuth user credentials (`GA4_OAUTH_CLIENT_ID`, `GA4_OAUTH_CLIENT_SECRET`, and `GA4_OAUTH_REFRESH_TOKEN`) for a Google account with Viewer access, or `GA4_SERVICE_ACCOUNT_JSON`. For a single Gmail account, Google OAuth Personal mode avoids app verification and test-token expiry, but only the account that created the app can authorize it; that account must have Viewer access. External OAuth apps left in Testing can have refresh tokens expire after seven days. Workspace domain-wide delegation is also supported by setting `GA4_DELEGATED_USER` to a Workspace user with Viewer access and authorizing the service account's OAuth client ID in the Workspace Admin Console for `https://www.googleapis.com/auth/analytics.readonly`. Enable the Google Analytics Data API in either case. The CMS endpoint returns aggregated read-only metrics and caches results for five minutes. Never expose OAuth secrets, refresh tokens, or service-account keys to the web or CMS frontend.
- To generate a refresh token locally without sending credentials through chat, create an OAuth client with `http://localhost:8765/oauth2callback` as an authorized redirect URI, download its JSON, and set `GA4_OAUTH_CLIENT_FILE` to that file path in the local shell. Run `npm run ga4:oauth-token --workspace=api`, authorize the account in the browser, then copy the printed refresh token directly into the API deployment secret `GA4_OAUTH_REFRESH_TOKEN`. The helper binds only to localhost and does not save tokens to disk. Keep the downloaded OAuth client JSON private.
- `CMS_ADMIN_EMAILS` accepts a comma-separated list of verified admin addresses.
- `BLOB_READ_WRITE_TOKEN` is the public Blob store token used for CMS images. `BLOB_PRIVATE_READ_WRITE_TOKEN` is the token for a separate Blob store configured with private access and used for CVs. Do not prefix either token with `VITE_` or put them in the CMS environment.
- `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` are service-account fields and must be configured as secrets for deployment.
- Never commit service-account credentials or add their values to `.env.example`.
- `FIREBASE_SERVICE_ACCOUNT_JSON` is also supported as a deployment secret; Application Default Credentials are used only when neither service-account configuration is supplied.
- Guardiao reporting is optional and server-side. Set `GUARDIAO_API_URL` (ending in `/api/v1`), `GUARDIAO_PROJECT_ID`, `GUARDIAO_INGEST_API_KEY`, and `APP_ENVIRONMENT` (`production`, `staging`, or `development`) in the API deployment. `APP_VERSION` is optional. When configured, API failures with status 5xx are sent as critical events with method, matched route, status, and request ID; request bodies, error messages, and stack traces are not sent. If any Guardiao connection values are set, all required values must be valid or the API fails at startup. Never expose the ingestion key through `VITE_*` variables or put it in `apps/web` / `apps/cms`.
- Firebase Admin bypasses Firestore client rules, so the Express authentication and role checks are mandatory.
- The Softhard CMS authenticates through Firebase Authentication REST and calls these API routes; Firestore access and Blob credentials remain on the server.
