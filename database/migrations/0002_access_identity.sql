-- Cloudflare Access identity binding for authenticated users.
-- auth_subject is created by 0001_initial_schema.sql so this migration
-- only adds the lookup index. This is safe for databases where the column
-- was provisioned before migrations were first applied.
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_auth_subject ON users(auth_subject) WHERE auth_subject IS NOT NULL;
