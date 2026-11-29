-- Branch grants are deliberately separate from existing school-wide grants. Older app versions cannot interpret a branch grant as a school-wide grant.
ALTER TABLE branches ADD UNIQUE(tenant_id,school_id,id);
CREATE TABLE class_branch_assignments(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,class_id uuid NOT NULL,branch_id uuid,
 actor varchar(255) NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,class_id),
 FOREIGN KEY(tenant_id,school_id,class_id) REFERENCES classes(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,school_id,branch_id) REFERENCES branches(tenant_id,school_id,id)
);
ALTER TABLE class_branch_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_branch_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON class_branch_assignments USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON class_branch_assignments TO edu_app;
GRANT UPDATE(branch_id,actor,updated_at) ON class_branch_assignments TO edu_app;
CREATE TABLE staff_branch_assignments(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,staff_id uuid NOT NULL,branch_id uuid,
 actor varchar(255) NOT NULL,updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,staff_id),
 FOREIGN KEY(tenant_id,school_id,staff_id) REFERENCES staff(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,school_id,branch_id) REFERENCES branches(tenant_id,school_id,id)
);
ALTER TABLE staff_branch_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_branch_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON staff_branch_assignments USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON staff_branch_assignments TO edu_app;
GRANT UPDATE(branch_id,actor,updated_at) ON staff_branch_assignments TO edu_app;
CREATE TABLE branch_access_grants(
 tenant_id uuid NOT NULL,id uuid NOT NULL,role_id uuid NOT NULL,school_id uuid NOT NULL,branch_id uuid NOT NULL,subject varchar(255) NOT NULL,
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),revoked_at timestamptz,revoked_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,role_id) REFERENCES school_access_roles(tenant_id,id),
 FOREIGN KEY(tenant_id,school_id,branch_id) REFERENCES branches(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,subject) REFERENCES memberships(tenant_id,subject),CHECK((revoked_at IS NULL)=(revoked_by IS NULL))
);
ALTER TABLE branch_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE branch_access_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON branch_access_grants USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON branch_access_grants TO edu_app;
GRANT UPDATE(revoked_at,revoked_by) ON branch_access_grants TO edu_app;
CREATE UNIQUE INDEX one_active_branch_grant ON branch_access_grants(tenant_id,role_id,branch_id,subject) WHERE revoked_at IS NULL;
CREATE INDEX class_branch_scope ON class_branch_assignments(tenant_id,branch_id,class_id);
CREATE INDEX staff_branch_scope ON staff_branch_assignments(tenant_id,branch_id,staff_id);
