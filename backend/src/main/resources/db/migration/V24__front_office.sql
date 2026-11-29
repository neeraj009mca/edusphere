-- Administrative front office and inquiry lifecycle, separate from admission acceptance.
CREATE TABLE front_office_visits(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,
 visitor_name varchar(150) NOT NULL,purpose varchar(200) NOT NULL,host_name varchar(150) NOT NULL,
 checked_in_at timestamptz NOT NULL DEFAULT now(),checked_in_by varchar(255) NOT NULL,
 checked_out_at timestamptz,checked_out_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id),
 CHECK((checked_out_at IS NULL)=(checked_out_by IS NULL)),CHECK(checked_out_at>=checked_in_at)
);
CREATE INDEX front_office_open_visits ON front_office_visits(tenant_id,school_id,checked_in_at,id) WHERE checked_out_at IS NULL;
CREATE TABLE admission_inquiries(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,applicant_name varchar(150) NOT NULL,
 contact varchar(150) NOT NULL,requested_grade varchar(60) NOT NULL,
 status text NOT NULL DEFAULT 'NEW' CHECK(status IN ('NEW','CONTACTED','CLOSED','CONVERTED')),
 application_id uuid,created_at timestamptz NOT NULL DEFAULT now(),created_by varchar(255) NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,application_id),FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id),
 FOREIGN KEY(tenant_id,application_id) REFERENCES admission_applications(tenant_id,id),
 CHECK((status='CONVERTED')=(application_id IS NOT NULL))
);
CREATE TABLE inquiry_followups(
 tenant_id uuid NOT NULL,id uuid NOT NULL,inquiry_id uuid NOT NULL,
 note varchar(500) NOT NULL,actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 next_contact_on date,
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,inquiry_id) REFERENCES admission_inquiries(tenant_id,id)
);
CREATE INDEX inquiry_followup_history ON inquiry_followups(tenant_id,inquiry_id,created_at,id);
ALTER TABLE front_office_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE front_office_visits FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON front_office_visits USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON front_office_visits TO edu_app;
ALTER TABLE admission_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE admission_inquiries FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON admission_inquiries USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON admission_inquiries TO edu_app;
ALTER TABLE inquiry_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE inquiry_followups FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON inquiry_followups USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON inquiry_followups TO edu_app;
GRANT UPDATE(checked_out_at,checked_out_by) ON front_office_visits TO edu_app;
GRANT UPDATE(status,application_id,updated_at) ON admission_inquiries TO edu_app;
