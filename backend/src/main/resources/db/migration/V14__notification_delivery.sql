-- Transactional outbox for new notifications. No contact addresses or message content.
CREATE TABLE notification_deliveries(
 tenant_id uuid NOT NULL,id uuid NOT NULL,notification_id uuid NOT NULL,subject varchar(255) NOT NULL,
 channel text NOT NULL CHECK(channel IN ('EMAIL','SMS','PUSH')),
 state text NOT NULL DEFAULT 'PENDING' CHECK(state IN ('PENDING','RETRY','SENDING','SENT','CANCELLED','BLOCKED','REVIEW')),
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 3),
 next_attempt timestamptz NOT NULL DEFAULT now(),claimed_at timestamptz,finished_at timestamptz,
 provider_reference varchar(255),created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,notification_id,channel),
 FOREIGN KEY(tenant_id,notification_id) REFERENCES user_notifications(tenant_id,id),
 FOREIGN KEY(tenant_id,subject) REFERENCES memberships(tenant_id,subject),
 CHECK((state='SENT')=(provider_reference IS NOT NULL))
);
CREATE INDEX pending_delivery ON notification_deliveries(tenant_id,next_attempt,id) WHERE state IN ('PENDING','RETRY');
ALTER TABLE notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_deliveries FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON notification_deliveries USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON notification_deliveries TO edu_app;
GRANT UPDATE(state,attempts,next_attempt,claimed_at,finished_at,provider_reference) ON notification_deliveries TO edu_app;
CREATE FUNCTION enqueue_optional_notification() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO notification_deliveries(tenant_id,id,notification_id,subject,channel)
 SELECT NEW.tenant_id,gen_random_uuid(),NEW.id,NEW.subject,p.channel
 FROM notification_preferences p JOIN memberships m ON m.tenant_id=p.tenant_id AND m.subject=p.subject
 WHERE p.tenant_id=NEW.tenant_id AND p.subject=NEW.subject AND p.enabled AND m.active
 ON CONFLICT(tenant_id,notification_id,channel) DO NOTHING;
 RETURN NEW;
END; $$;
CREATE TRIGGER optional_delivery_outbox AFTER INSERT ON user_notifications FOR EACH ROW EXECUTE FUNCTION enqueue_optional_notification();
