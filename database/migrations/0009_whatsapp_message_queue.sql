-- Consent-aware WhatsApp outbound message drafts and approval queue.
CREATE TABLE IF NOT EXISTS whatsapp_message_queue (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  recipient_phone TEXT NOT NULL,
  template_name TEXT NOT NULL,
  language_code TEXT NOT NULL DEFAULT 'en',
  body_preview TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','approved','sending','sent','failed','cancelled')),
  consent_status_at_creation TEXT NOT NULL CHECK (consent_status_at_creation = 'granted'),
  idempotency_key TEXT NOT NULL,
  approved_by TEXT,
  approved_at TEXT,
  sent_at TEXT,
  provider_message_id TEXT,
  failure_reason TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (tenant_id, idempotency_key),
  UNIQUE (tenant_id, id),
  FOREIGN KEY (tenant_id) REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, lead_id) REFERENCES leads(tenant_id, id),
  FOREIGN KEY (tenant_id, created_by) REFERENCES tenant_members(tenant_id, id),
  FOREIGN KEY (tenant_id, approved_by) REFERENCES tenant_members(tenant_id, id)
);
CREATE INDEX IF NOT EXISTS idx_whatsapp_queue_tenant_status_created
  ON whatsapp_message_queue(tenant_id, status, created_at DESC);
