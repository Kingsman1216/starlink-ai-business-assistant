-- In-app notifications generated for workspace members.
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  dedupe_key TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (tenant_id, member_id, dedupe_key),
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, member_id) REFERENCES tenant_members(tenant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_notifications_member_unread
  ON notifications(tenant_id, member_id, read_at, created_at DESC);
