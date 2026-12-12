# Early-access launch runbook

## Product and promise

STARLINK AI Business Assistant is a signed-in business workspace for managing customer enquiries, leads, quotations, business knowledge and conversation history, with AI-assisted receptionist replies.

Live application: https://starlink-ai-business-assistant.pages.dev

Built by STARLINK MASTERS (under MJONIS SERVICE PROVIDERS).

## Included in the current release

- Account registration, sign-in and password recovery.
- Business workspace creation and membership.
- AI-assisted receptionist workspace.
- Customer lead capture and lead management.
- Basic quotations.
- Business knowledge base.
- Recent conversation history.
- Basic activity insights.

The current workspace AI allowance is 100 messages per rolling 24-hour period.

## Explicitly not included

Do not promise or sell these as live features:
- Public website chatbot or embeddable customer chat widget.
- WhatsApp Business messaging.
- Automated M-Pesa subscription billing or self-service paid plans.
- Android application.
- Automated follow-up reminders.
- Advanced analytics.

## First-business onboarding

1. Open the live application.
2. Register with an email address and a strong, unique password.
3. Confirm the email address if Supabase requests confirmation.
4. Sign in.
5. Create the business workspace.
6. Complete the business profile with accurate name, contact details, location, hours and service descriptions.
7. Add and publish approved knowledge-base content: services, prices (only if confirmed), policies, FAQs and escalation instructions.
8. Test the AI receptionist with realistic enquiries.
9. Test lead capture with a consenting test contact and verify the record in Customers & leads.
10. Prepare a quotation and verify that its details are correct.
11. Reopen a recent conversation and verify its messages.
12. Do not enter real customer personal information until the business has informed customers and established an appropriate privacy notice and handling process.

## Pilot acceptance checks

- [ ] Registration and email confirmation work.
- [ ] Sign-in and sign-out work.
- [ ] Workspace loads for the correct account.
- [ ] Business profile can be saved.
- [ ] Published knowledge is used accurately by the AI.
- [ ] AI clearly acknowledges uncertainty instead of inventing prices or policies.
- [ ] A customer enquiry creates the expected lead.
- [ ] Repeated enquiries from the same phone number do not create unintended duplicate leads.
- [ ] Conversation history can be reopened.
- [ ] Quotations can be created and reviewed.
- [ ] A user from another workspace cannot access this workspace's records.
- [ ] AI service errors are handled without losing the customer's enquiry.

## First-client pilot

Start with 5–10 small businesses. Explain that this is an early-access release, onboard each business individually, and collect feedback on:
- Setup and ease of use.
- Quality and accuracy of AI replies.
- Lead capture and duplicate handling.
- Quotations.
- Missing workflows and reliability.

Do not promise service levels, integrations or billing features that are not live. Agree any pilot price directly with the business; automated subscriptions are not enabled.

## Support contact

STARLINK MASTERS
WhatsApp: 0718905020
Email: starlinkmasters@gmail.com

## Release operations

Every push to `main` runs validation and deployment through GitHub Actions. Confirm both workflows succeed before announcing a new release. The API health endpoint is:

https://starlink-ai-api.oderajo.workers.dev/health

A successful health check confirms the API and database connection, not that a complete signed-in customer workflow has passed. Run the pilot acceptance checks above with a real authorised account.
