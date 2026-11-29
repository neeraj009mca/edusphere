-- Optional external delivery preferences; missing entries always mean disabled.
-- No contact addresses, device tokens, or provider credentials are stored here.
CREATE TABLE notification_preferences(
 tenant_id uuid NOT NULL,
 subject varchar(255) NOT NULL,
 channel text NOT NULL CHECK(channel IN ('EMAIL','SMS','PUSH')),
 enabled boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,subject,channel),
 FOREIGN KEY(tenant_id,subject) REFERENCES memberships(tenant_id,subject)
);
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON notification_preferences USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON notification_preferences TO edu_app;
GRANT UPDATE(enabled,updated_at) ON notification_preferences TO edu_app;
