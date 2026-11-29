-- Tenant-wide administrative preservation control; no deletion or legal certification.
CREATE TABLE retention_holds(
 tenant_id uuid NOT NULL REFERENCES tenants(id),
 id uuid NOT NULL,
 reason varchar(500) NOT NULL,
 created_by varchar(255) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 released_by varchar(255),
 release_reason varchar(500),
 released_at timestamptz,
 PRIMARY KEY(tenant_id,id),
 CHECK((released_at IS NULL AND released_by IS NULL AND release_reason IS NULL)
 OR (released_at IS NOT NULL AND released_by IS NOT NULL AND release_reason IS NOT NULL))
);
CREATE UNIQUE INDEX one_active_retention_hold ON retention_holds(tenant_id) WHERE released_at IS NULL;
ALTER TABLE retention_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE retention_holds FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON retention_holds USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON retention_holds TO edu_app;
GRANT UPDATE(released_at,released_by,release_reason) ON retention_holds TO edu_app;
