-- School engagement, additive; no changes to existing attendance, grades or fee records.
CREATE TABLE school_calendar_events(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,
 title varchar(150) NOT NULL,kind text NOT NULL CHECK(kind IN ('HOLIDAY','EXAM','EVENT','MEETING','OTHER')),
 starts_on date NOT NULL,ends_on date NOT NULL,details varchar(500) NOT NULL,
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),cancelled_at timestamptz,cancelled_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id),
 CHECK(ends_on>=starts_on AND ends_on-starts_on<=366),CHECK((cancelled_at IS NULL)=(cancelled_by IS NULL))
);
CREATE INDEX school_calendar_dates ON school_calendar_events(tenant_id,school_id,starts_on,id);
CREATE TABLE student_leave_requests(
 tenant_id uuid NOT NULL,id uuid NOT NULL,student_id uuid NOT NULL,
 starts_on date NOT NULL,ends_on date NOT NULL,reason varchar(500) NOT NULL,
 requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
 decided_by varchar(255),decided_at timestamptz,decision_reason varchar(500),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,student_id) REFERENCES students(tenant_id,id),
 CHECK(ends_on>=starts_on AND ends_on-starts_on<=30),
 CHECK((status='PENDING')=(decided_at IS NULL)),CHECK((decided_at IS NULL)=(decided_by IS NULL)),CHECK((decided_at IS NULL)=(decision_reason IS NULL))
);
CREATE INDEX student_leave_dates ON student_leave_requests(tenant_id,student_id,starts_on,ends_on) WHERE status IN ('PENDING','APPROVED');
CREATE TABLE parent_meeting_slots(
 tenant_id uuid NOT NULL,id uuid NOT NULL,class_id uuid NOT NULL,teacher_subject varchar(255) NOT NULL,
 starts_at timestamptz NOT NULL,ends_at timestamptz NOT NULL,location varchar(150) NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),cancelled_at timestamptz,cancelled_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,class_id) REFERENCES classes(tenant_id,id),
 FOREIGN KEY(tenant_id,teacher_subject) REFERENCES memberships(tenant_id,subject),
 CHECK(ends_at>starts_at AND ends_at-starts_at<=interval '60 minutes'),CHECK((cancelled_at IS NULL)=(cancelled_by IS NULL))
);
CREATE INDEX parent_meeting_teacher_dates ON parent_meeting_slots(tenant_id,teacher_subject,starts_at,ends_at);
CREATE TABLE parent_meeting_bookings(
 tenant_id uuid NOT NULL,id uuid NOT NULL,slot_id uuid NOT NULL,student_id uuid NOT NULL,
 booked_by varchar(255) NOT NULL,booked_at timestamptz NOT NULL DEFAULT now(),
 cancelled_at timestamptz,cancelled_by varchar(255),
 PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,slot_id) REFERENCES parent_meeting_slots(tenant_id,id),
 FOREIGN KEY(tenant_id,student_id) REFERENCES students(tenant_id,id),
 CHECK((cancelled_at IS NULL)=(cancelled_by IS NULL))
);
CREATE UNIQUE INDEX one_active_parent_meeting_booking ON parent_meeting_bookings(tenant_id,slot_id) WHERE cancelled_at IS NULL;
ALTER TABLE school_calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_calendar_events FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON school_calendar_events USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON school_calendar_events TO edu_app;
GRANT UPDATE(cancelled_at,cancelled_by) ON school_calendar_events TO edu_app;
ALTER TABLE student_leave_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_leave_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON student_leave_requests USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON student_leave_requests TO edu_app;
GRANT UPDATE(status,decided_by,decided_at,decision_reason) ON student_leave_requests TO edu_app;
ALTER TABLE parent_meeting_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_meeting_slots FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON parent_meeting_slots USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON parent_meeting_slots TO edu_app;
GRANT UPDATE(cancelled_at,cancelled_by) ON parent_meeting_slots TO edu_app;
ALTER TABLE parent_meeting_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_meeting_bookings FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON parent_meeting_bookings USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON parent_meeting_bookings TO edu_app;
GRANT UPDATE(cancelled_at,cancelled_by) ON parent_meeting_bookings TO edu_app;
