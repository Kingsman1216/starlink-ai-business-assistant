# STARLINK AI Business Assistant

STARLINK AI Business Assistant is a Kenya-first business workspace by **STARLINK MASTERS (under MJONIS SERVICE PROVIDERS)**.

## Live application

- **Web app:** https://starlink-ai-business-assistant.pages.dev
- **API health:** https://starlink-ai-api.oderajo.workers.dev/health
- **Source:** https://github.com/Kingsman1216/starlink-ai-business-assistant

## Current release

The early-access release includes:
- Email/password account registration, sign-in and password recovery.
- Business workspaces and tenant-scoped membership.
- AI-assisted receptionist workspace using Cloudflare Workers AI.
- Customer enquiry and lead capture/management.
- Quotation workflow (basic release).
- Business knowledge base.
- Conversation history.
- Basic business activity insights.

The AI assistant uses the business profile and published knowledge as reference material. Workspaces have a current daily AI-message allowance of 100 messages.

## Not included in this release

- Public, unauthenticated chatbot embedded on a business website.
- WhatsApp Business integration.
- Automated M-Pesa subscription billing or paid plan enforcement.
- Android application.
- Advanced analytics and automated follow-up reminders.

These are future improvements and must not be advertised as currently available.

## Technology

- React, TypeScript and Vite.
- Cloudflare Workers API and Cloudflare D1.
- Cloudflare Workers AI.
- Supabase Auth.

## Production deployment

GitHub Actions validates the API and web application, applies remote D1 migrations, deploys the API Worker, builds the web client and publishes it to Cloudflare Pages on pushes to `main`.

## Security notes

- Tenant access is verified server-side.
- Supabase access tokens are verified against the project's JWKS.
- AI and platform secrets remain server-side.
- Business records are tenant-scoped.
- Do not commit secrets, access tokens, customer records or production data.

See [docs/architecture.md](docs/architecture.md) and [docs/launch-runbook.md](docs/launch-runbook.md).
