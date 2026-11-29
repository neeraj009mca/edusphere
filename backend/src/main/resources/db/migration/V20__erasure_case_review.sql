-- Record externally verified privacy outcomes; never delete records automatically.
CREATE TABLE erasure_cases(
 tenant_id uuid NOT NULL,id uuid NOT NULL,privacy_request_id uuid NOT NULL,
 outcome text NOT NULL CHECK(outcome IN ('RETAINED','EXTERNAL_ERASURE_VERIFIED')),
 evidence_reference varchar(160) NOT NULL,reason varchar(500) NOT NULL,requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','RESOLVED')),
 reviewed_by varchar(255),review_reason varchar(500),reviewed_at timestamptz,
 completion_reference varchar(160),completed_by varchar(255),completed_at timestamptz,
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,privacy_request_id) REFERENCES privacy_requests(tenant_id,id),
 CHECK((status='PENDING')=(reviewed_at IS NULL)),CHECK((reviewed_at IS NULL)=(reviewed_by IS NULL)),CHECK((reviewed_at IS NULL)=(review_reason IS NULL)),
 CHECK((status='RESOLVED')=(completed_at IS NOT NULL)),CHECK((completed_at IS NULL)=(completed_by IS NULL)),CHECK((completed_at IS NULL)=(completion_reference IS NULL))
);
CREATE UNIQUE INDEX one_open_erasure_case ON erasure_cases(tenant_id,privacy_request_id) WHERE status<>'REJECTED';
ALTER TABLE erasure_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE erasure_cases FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON erasure_cases USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON erasure_cases TO edu_app;
GRANT UPDATE(status,reviewed_by,review_reason,reviewed_at,completion_reference,completed_by,completed_at) ON erasure_cases TO edu_app;
