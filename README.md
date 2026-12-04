# Waza UI

Responsive Next.js app and installable PWA for the Waza shopping assistant. The interface follows a small shared design system and reports only data and progress returned by the Waza API.

## Requirements

- Node.js 20.9 or newer (Node 20.19 is present in the development workspace).
- npm 9 or newer.
- The neighboring [`waza-api`](../waza-api) Go service for live searches. The service requires PostgreSQL, a session secret, and Google client ID to start.

## Run locally

```sh
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. Set `WAZA_API_BASE_URL` in `.env.local` to the API's versioned origin, for example `http://localhost:8080/v1`; the default is that local origin. The Next.js server forwards the approved API routes through `/api/waza`, so browser requests stay same-origin and the API does not need CORS enabled for this app. The Next.js server must be able to reach the API. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` to the Google OAuth web client ID to expose Google sign-in. Do not put a Google client secret or API credential in this frontend.

The inspected `waza-api` router has no CORS middleware, and its preflight currently returns 404. This UI avoids that browser preflight with a same-origin server proxy. If you later change the browser client to call the API directly, add an exact trusted-origin CORS allowlist for the UI origin; allow `Content-Type`, `Authorization`, `Idempotency-Key`, and `X-Anonymous-Session`, and expose `X-Anonymous-Session` and `X-Quota-Resets-At`. Do not use wildcard origins with credentials.

## Commands

```sh
npm run format     # apply Prettier formatting
npm run format:check # verify formatting
npm run dev       # local development
npm run lint      # ESLint
npm run typecheck # TypeScript
npm test          # API, proxy, quota/error and responsive navigation contract tests
npm run build     # production build
npm run start     # serve the production build
```

## Verified API contract

The client was built against `/home/zoletsec/Desktop/Waza/waza-api`, specifically its Gin router, HTTP handlers, domain types, service and provider implementations. The service currently exposes:

| Route                                                         | Behavior                                                                                                                                                |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/health`, `GET /v1/ready`                             | Health and readiness                                                                                                                                    |
| `POST /v1/chats/stream`, `POST /v1/chats/:id/messages/stream` | SSE chat; `progress`, `source_status`, then `final` event. Final is a JSON response object in SSE data. No replay endpoint or retry cursor is provided. |
| `POST /v1/chats`, `POST /v1/chats/:id/messages`               | Non-stream chat JSON                                                                                                                                    |
| `POST /v1/products/analyze`                                   | Supported-host URL validation; currently returns `listing_fetch_unavailable`                                                                            |
| `POST /v1/auth/google`                                        | Google ID token exchange; returns one-day bearer token                                                                                                  |
| `GET /v1/chats`, `GET /v1/chats/:id`, `DELETE /v1/chats/:id`  | Authenticated history operations                                                                                                                        |
| `GET /v1/me/quota`                                            | Authenticated free quota                                                                                                                                |

Mutating chat and analyze requests require a unique `Idempotency-Key`. The client creates one key per action and does not automatically repeat a mutation. Anonymous session is issued in `X-Anonymous-Session` response header and response body, then sent on later requests. The client stores this session token in local storage; the sign-in bearer token is limited to session storage. API errors use `{ "error": { "code", "message", "request_id" } }`; exhausted anonymous quota also provides `X-Quota-Resets-At`.

The current backend configures Jumia, Kilimall, Jiji and buyer-feedback sources as unavailable providers. Its product link handler explicitly reports that live listing and seller details cannot be fetched. The UI shows these availability states and never inserts sample product results. Chat completion text may be model-generated, and the response exposes `analysis_is_model_generated`.

## PWA and privacy

The web manifest provides SVG and 192/512 PNG icons. The service worker caches only same-origin static assets and icons; it does not cache API calls, conversations, results or auth tokens. Browsers that do not expose the install prompt get short instructions, including iOS Safari steps. Offline state is surfaced and search still requires a connection.

The security headers include a restrictive baseline CSP. If the Google Identity Services client is enabled in production, review and tune the CSP for the exact Google script, frame and connect origins required by the chosen GIS flow. Do not add wildcard origins. `unsafe-inline`/`unsafe-eval` currently accommodate Next.js development/runtime output; a production deployment should use a nonce-based CSP when its hosting setup supports it. Set the API base URL to the deployed API origin and use HTTPS outside localhost.

## Current limitations

- The API is expected at localhost:8080 and was not running during initial inspection.
- The API has no CORS middleware yet, so direct browser requests need the allowlist described above.
- Marketplace integrations are unavailable in the inspected API implementation, so live listing results are not currently expected.
- Sign-in needs a configured Google web client ID and matching API `GOOGLE_CLIENT_ID`.
- Product URL analysis currently validates supported links but does not fetch product pages.
