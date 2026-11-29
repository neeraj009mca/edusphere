-- Administrative application lifecycle, separate from active student enrollment.
CREATE TABLE admission_applications(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,
 reference varchar(60) NOT NULL,name varchar(150) NOT NULL,
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','ACCEPTED','REJECTED','WITHDRAWN')),
 student_id uuid,created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 decided_by varchar(255),decision_reason varchar(500),decided_at timestamptz,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,school_id,reference),UNIQUE(tenant_id,student_id),
 FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id),
 FOREIGN KEY(tenant_id,school_id,student_id) REFERENCES students(tenant_id,school_id,id),
 CHECK((status='ACCEPTED')=(student_id IS NOT NULL)),
 CHECK((status='PENDING')=(decided_at IS NULL)),CHECK((decided_at IS NULL)=(decided_by IS NULL)),
 CHECK((decided_at IS NULL)=(decision_reason IS NULL))
);
ALTER TABLE admission_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE admission_applications FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON admission_applications USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON admission_applications TO edu_app;
GRANT UPDATE(status,student_id,decided_by,decision_reason,decided_at) ON admission_applications TO edu_app;
