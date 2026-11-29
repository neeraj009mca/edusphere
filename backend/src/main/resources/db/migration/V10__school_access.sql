-- Delegated school-scoped read capabilities. Built-in roles are unchanged.
CREATE TABLE school_access_roles(
 tenant_id uuid NOT NULL,id uuid NOT NULL,name varchar(80) NOT NULL,
 permission text NOT NULL CHECK(permission IN ('STUDENT_DIRECTORY_READ','STAFF_DIRECTORY_READ')),
 active boolean NOT NULL DEFAULT true,created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,name)
);
CREATE TABLE school_access_grants(
 tenant_id uuid NOT NULL,id uuid NOT NULL,role_id uuid NOT NULL,school_id uuid NOT NULL,subject varchar(255) NOT NULL,
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,revoked_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,role_id) REFERENCES school_access_roles(tenant_id,id),
 FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id),
 FOREIGN KEY(tenant_id,subject) REFERENCES memberships(tenant_id,subject),
 CHECK((revoked_at IS NULL)=(revoked_by IS NULL))
);
CREATE UNIQUE INDEX one_active_school_grant ON school_access_grants(tenant_id,role_id,school_id,subject) WHERE revoked_at IS NULL;
ALTER TABLE school_access_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_access_roles FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON school_access_roles USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON school_access_roles TO edu_app;
GRANT UPDATE(active) ON school_access_roles TO edu_app;
ALTER TABLE school_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_access_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON school_access_grants USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON school_access_grants TO edu_app;
GRANT UPDATE(revoked_at,revoked_by) ON school_access_grants TO edu_app;
