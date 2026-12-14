-- Explicit customer permission for future WhatsApp follow-up.
ALTER TABLE leads ADD COLUMN whatsapp_consent_status TEXT NOT NULL DEFAULT 'unknown'
  CHECK (whatsapp_consent_status IN ('unknown','granted','revoked'));
ALTER TABLE leads ADD COLUMN whatsapp_consent_at TEXT;
ALTER TABLE leads ADD COLUMN whatsapp_consent_source TEXT;
CREATE INDEX IF NOT EXISTS idx_leads_whatsapp_consent
  ON leads(tenant_id, whatsapp_consent_status, updated_at DESC);
