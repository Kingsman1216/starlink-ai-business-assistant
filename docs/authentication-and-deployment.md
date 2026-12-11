# Authentication and tenant API setup

The API uses Cloudflare Access JWTs. It does not accept a browser-supplied email, user ID, or tenant ID as proof of identity.

## Required Cloudflare setup

1. Create a dedicated Cloudflare D1 database named `starlink-ai-platform`. Do not reuse the Academy or STARLINK MASTERS PAY databases.
2. Create a Cloudflare Access self-hosted application for the API and configure an identity provider. Restrict access to the intended pilot users.
3. Copy the Access application's Audience (AUD) tag.
4. Set Worker variables `ACCESS_TEAM_DOMAIN` (for example, `your-team.cloudflareaccess.com`) and `ACCESS_AUD`.
5. Bind the new D1 database to the Worker as `DB`.
6. Apply migrations from the repository root with `npx wrangler d1 migrations apply starlink-ai-platform --remote`.
7. Configure the web origin in `ALLOWED_ORIGINS` as a comma-separated exact-origin allowlist.
8. Deploy the Worker. Protect the API hostname with the same Cloudflare Access application so the browser receives `Cf-Access-Jwt-Assertion`.

## Endpoints

- `GET /health`: database connectivity check; no user data.
- `GET /v1/me`: verifies the Access JWT, provisions the user record, and returns active business memberships.
- `GET /v1/tenants`: lists only businesses where the signed-in user has an active membership.
- `POST /v1/tenants`: creates a business, makes the signed-in user its owner, and creates a Kenya/KES business profile.

## Security notes

- The JWT signature, issuer, audience, expiry, and not-before time are checked against Cloudflare Access signing keys.
- User identity is taken only from the signed JWT. The browser cannot choose the authenticated user.
- Every tenant listing is scoped through active membership.
- Tenant creation is atomic using a D1 batch.
- Do not deploy until the Access audience, team domain, D1 binding, and origin allowlist are configured.
