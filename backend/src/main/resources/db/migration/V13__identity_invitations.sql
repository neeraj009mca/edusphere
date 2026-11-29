-- The invitation workflow never stores temporary passwords or provider tokens.
CREATE TABLE identity_invitations(
 tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,
 email varchar(254) NOT NULL,role text NOT NULL CHECK(role IN ('TEACHER','PARENT','STUDENT')),
 evidence_ref varchar(160) NOT NULL,state text NOT NULL DEFAULT 'PENDING' CHECK(state IN ('PENDING','SENDING','PROVISIONED','REVIEW','CANCELLED')),
 requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by varchar(255),reviewed_at timestamptz,provider_subject varchar(255),
 PRIMARY KEY(tenant_id,id),CHECK((state='PROVISIONED')=(provider_subject IS NOT NULL))
);
CREATE UNIQUE INDEX one_live_invitation ON identity_invitations(tenant_id,email) WHERE state IN ('PENDING','SENDING','PROVISIONED','REVIEW');
ALTER TABLE identity_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_invitations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON identity_invitations USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON identity_invitations TO edu_app;
GRANT UPDATE(state,reviewed_by,reviewed_at,provider_subject) ON identity_invitations TO edu_app;
