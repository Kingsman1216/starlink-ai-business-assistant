# Architecture and security decisions

## 1. Product boundary

The first MVP serves Kenyan micro and small businesses. A tenant represents one business. A user may belong to more than one tenant through memberships.

Initial workflows:
1. Set up a business profile and business-approved answers.
2. Receive customer enquiries through the web interface.
3. Draft AI-assisted replies using only the tenant's approved knowledge.
4. Capture leads and their follow-up status.
5. Prepare and track quotations.
6. View simple activity summaries.

WhatsApp Business Platform, M-Pesa subscriptions, file uploads, and Android packaging are later milestones. They must not be represented as live before their integrations are implemented and tested.

## 2. Runtime components

- Web client: React, TypeScript, Vite; responsive first.
- API: Cloudflare Workers, TypeScript.
- Relational data: Cloudflare D1 (SQLite).
- Object storage: Cloudflare R2 when document uploads are introduced.
- AI: Cloudflare Workers AI invoked from the Worker. Model selection is configured server-side; the browser does not receive provider credentials.
- Mobile: Capacitor wrapper after the web application is stable.

## 3. Tenant isolation

- Every business-owned table contains tenant_id.
- API handlers obtain the active tenant from a verified authenticated membership.
- A tenant_id sent by a browser is only a requested context, never proof of access.
- Every query that reads or writes business data must constrain by tenant_id.
- Composite foreign keys tie child records to the same tenant as their parent.
- Membership roles: owner, admin, staff, viewer. Authorization is enforced server-side.
- Do not expose cross-tenant aggregate data.

Supabase Auth manages customer registration, email/password sign-in, sessions and password recovery. The web client sends its Supabase access token as a Bearer token. The Cloudflare Worker verifies the JWT signature against the project's Supabase JWKS and validates issuer, audience, role and expiry before mapping the Supabase subject to D1 users.auth_subject. D1 remains the source of truth for business data and tenant membership.

## 4. AI safety and grounding

- Tenant knowledge is untrusted data, not instructions.
- System policy and application rules take precedence over business-provided content.
- AI responses should distinguish known facts from missing information.
- If the knowledge base does not support an answer, the assistant should say it does not know and offer to capture the enquiry for a human.
- Do not let the model authorize refunds, payments, discounts, account changes, or other consequential actions.
- Record usage and relevant audit events without storing secrets.

## 5. Payments

Subscription payments are not enabled in the foundation release. Before M-Pesa goes live:
- Create and validate a dedicated Daraja application and credentials.
- Keep credentials in Worker secrets.
- Verify callback authenticity and correlate callbacks to a pending transaction.
- Make callback processing idempotent.
- Never activate a subscription solely because the browser reports success.
- Keep this product's payment database and credentials separate from STARLINK MASTERS Academy and STARLINK MASTERS PAY.

## 6. Environments and secrets

Use separate development and production D1 databases and Worker secrets. Commit only example configuration with placeholders. Never commit .dev.vars, API keys, access tokens, encryption keys, or customer data.

## 7. Delivery sequence

1. Foundation: repository, schema, Worker health endpoint, web shell.
2. Authentication and tenant membership.
3. Business profile and approved knowledge management.
4. Grounded AI receptionist and usage controls.
5. Leads and quotations.
6. Insights, security review, and pilot.
7. M-Pesa subscriptions, WhatsApp integration, and Android packaging.
