-- School-admin recorded leave and copy-level reservation/renewal history.
CREATE TABLE staff_leave(
 tenant_id uuid NOT NULL,id uuid NOT NULL,staff_id uuid NOT NULL,
 starts_on date NOT NULL,ends_on date NOT NULL,
 kind text NOT NULL CHECK(kind IN ('ANNUAL','SICK','UNPAID','OTHER')),
 reason varchar(500) NOT NULL,status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 decided_by varchar(255),decision_reason varchar(500),decided_at timestamptz,
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,staff_id) REFERENCES staff(tenant_id,id),
 CHECK(ends_on>=starts_on),CHECK(ends_on-starts_on<=365),
 CHECK((status='PENDING')=(decided_at IS NULL)),
 CHECK((decided_at IS NULL)=(decided_by IS NULL)),CHECK((decided_at IS NULL)=(decision_reason IS NULL))
);
CREATE INDEX staff_leave_dates ON staff_leave(tenant_id,staff_id,starts_on,ends_on) WHERE status IN ('PENDING','APPROVED');
CREATE TABLE library_reservations(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,copy_id uuid NOT NULL,student_id uuid NOT NULL,
 expires_on date NOT NULL,state text NOT NULL DEFAULT 'HELD' CHECK(state IN ('HELD','FULFILLED','CANCELLED','EXPIRED')),
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 changed_by varchar(255),changed_at timestamptz,change_reason varchar(500),
 PRIMARY KEY(tenant_id,id),
 FOREIGN KEY(tenant_id,school_id,copy_id) REFERENCES library_copies(tenant_id,school_id,id),
 FOREIGN KEY(tenant_id,school_id,student_id) REFERENCES students(tenant_id,school_id,id),
 CHECK((state='HELD')=(changed_at IS NULL)),CHECK((changed_at IS NULL)=(changed_by IS NULL))
);
CREATE UNIQUE INDEX one_held_copy ON library_reservations(tenant_id,copy_id) WHERE state='HELD';
CREATE TABLE library_renewals(
 tenant_id uuid NOT NULL,id uuid NOT NULL,loan_id uuid NOT NULL,old_due_on date NOT NULL,new_due_on date NOT NULL,
 reason varchar(500) NOT NULL,actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,loan_id) REFERENCES library_loans(tenant_id,id),
 CHECK(new_due_on>old_due_on AND new_due_on-old_due_on<=30)
);
ALTER TABLE staff_leave ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_leave FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON staff_leave USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON staff_leave TO edu_app;
GRANT UPDATE(status,decided_at,decided_by,decision_reason) ON staff_leave TO edu_app;
ALTER TABLE library_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_reservations FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON library_reservations USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON library_reservations TO edu_app;
GRANT UPDATE(state,changed_at,changed_by,change_reason) ON library_reservations TO edu_app;
ALTER TABLE library_renewals ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_renewals FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON library_renewals USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON library_renewals TO edu_app;
