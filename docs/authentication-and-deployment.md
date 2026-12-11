# Authentication and deployment

## Identity and data architecture

- Supabase Auth manages email/password registration, sign-in, sessions and password recovery.
- The React client sends the Supabase access token to the Cloudflare Worker as a Bearer token.
- The Worker validates the token's signature against the project's Supabase JWKS and checks issuer, audience, role and expiry.
- The Worker maps the verified Supabase subject to `users.auth_subject` in the dedicated D1 database.
- Cloudflare D1 remains the source of truth for business profiles, tenant membership, leads, conversations, quotations and application records.
- The browser never chooses its own user ID or proves tenant membership by supplying a tenant ID.

## Supabase project setup

1. Use the dedicated project `starlink-ai-business-assistant`.
2. In Authentication → Providers, ensure Email is enabled.
3. In Authentication → URL Configuration, add the local development URL `http://localhost:5173` to the allowed redirect URLs. Add the production web origin when it is deployed.
4. Obtain the project URL and the publishable key from Project Settings → API Keys. The publishable key is intended for browser use. Never put a secret or service-role key in the web app.
5. Keep email confirmation enabled for production. For initial local testing, use an email address you can access and complete the confirmation link.

## Web environment

Create `apps/web/.env.local` from `.env.example` and set:

- `VITE_SUPABASE_URL`: the Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY`: the Supabase publishable key.
- `VITE_API_BASE_URL`: the deployed Worker URL, for example `https://starlink-ai-api.<your-subdomain>.workers.dev`.

Vite exposes variables prefixed with `VITE_` to the browser. Only the Supabase publishable key belongs there; never place database passwords, service-role keys or OpenAI keys in this file.

## Cloudflare Worker setup

1. Confirm the dedicated D1 database `starlink-ai-platform` is bound to the Worker as `DB`.
2. Apply the repository's D1 migrations to this database only. Do not use the Academy or STARLINK MASTERS PAY databases.
3. Set the Worker variable `SUPABASE_URL=https://jselkmlxicezmwkmetay.supabase.co`.
4. Set `ALLOWED_ORIGINS` to the exact web origin(s), comma-separated. Do not use a wildcard in production.
5. Deploy the Worker and verify `GET /health`.
6. Verify authenticated `GET /v1/me` and `POST /v1/tenants` with a real Supabase session.

## Tenant security

- The API resolves the signed-in identity from the verified JWT, not from browser-supplied email, user ID or tenant ID.
- Every business-data query must be scoped through an active D1 membership.
- Tenant creation is performed by the authenticated user and creates an owner membership.
- Never deploy a handler that trusts a tenant ID supplied by the browser without checking membership server-side.

## Deployment safeguards

- Keep development and production D1 databases separate.
- Keep API secrets in Cloudflare Worker secrets, never in GitHub or browser variables.
- Do not connect this application to the Academy or STARLINK MASTERS PAY databases or credentials.
- Payments, WhatsApp and AI generation remain disabled until their respective integrations are implemented and tested.
