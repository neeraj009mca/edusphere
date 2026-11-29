-- Tenant-prefixed indexes support exact audit filters and descending keyset scans.
-- Existing tenant RLS and append-only application grants remain authoritative.
CREATE INDEX audit_events_actor_search ON audit_events(tenant_id,actor,id DESC);
CREATE INDEX audit_events_action_search ON audit_events(tenant_id,action,id DESC);
CREATE INDEX audit_events_target_search ON audit_events(tenant_id,target_id,id DESC);
CREATE INDEX audit_events_time_search ON audit_events(tenant_id,created_at,id DESC);
