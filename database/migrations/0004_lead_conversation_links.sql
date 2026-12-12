-- Link multiple customer conversations to one workspace lead.
-- A conversation can belong to only one lead within a tenant.
CREATE TABLE IF NOT EXISTS lead_conversations (
  tenant_id TEXT NOT NULL,
  lead_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (tenant_id, conversation_id),
  FOREIGN KEY (tenant_id, lead_id) REFERENCES leads(tenant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, conversation_id) REFERENCES conversations(tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lead_conversations_lead
  ON lead_conversations(tenant_id, lead_id);
