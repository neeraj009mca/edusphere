-- Immutable school grading scheme versions and auditable monthly hostel charges.
CREATE TABLE grading_schemes(
 tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,code varchar(40) NOT NULL,version integer NOT NULL CHECK(version>0),
 bands varchar(1500) NOT NULL CHECK(length(bands)>0),created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,school_id,code,version),FOREIGN KEY(tenant_id,school_id) REFERENCES schools(tenant_id,id)
);
ALTER TABLE grading_schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE grading_schemes FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON grading_schemes USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON grading_schemes TO edu_app;

CREATE TABLE exam_grade_assignments(
 tenant_id uuid NOT NULL,id uuid NOT NULL,exam_id uuid NOT NULL,scheme_id uuid NOT NULL,created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,exam_id),FOREIGN KEY(tenant_id,exam_id) REFERENCES exams(tenant_id,id),FOREIGN KEY(tenant_id,scheme_id) REFERENCES grading_schemes(tenant_id,id)
);
ALTER TABLE exam_grade_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_grade_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON exam_grade_assignments USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON exam_grade_assignments TO edu_app;

CREATE FUNCTION edu_grade_assignment_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target_school uuid; target_class uuid; is_published boolean;
BEGIN
 SELECT c.school_id,e.class_id,e.published INTO target_school,target_class,is_published FROM exams e JOIN classes c ON c.tenant_id=e.tenant_id AND c.id=e.class_id WHERE e.tenant_id=NEW.tenant_id AND e.id=NEW.exam_id;
 IF NOT FOUND OR is_published OR NOT EXISTS(SELECT 1 FROM grading_schemes s WHERE s.tenant_id=NEW.tenant_id AND s.id=NEW.scheme_id AND s.school_id=target_school) THEN
  RAISE EXCEPTION 'Grading assignment unavailable' USING ERRCODE='23514';
 END IF;
 PERFORM edu_assert_open_class(NEW.tenant_id,target_class);
 RETURN NEW;
END;
$$;
CREATE TRIGGER grade_assignment_guard BEFORE INSERT ON exam_grade_assignments FOR EACH ROW EXECUTE FUNCTION edu_grade_assignment_guard();
ALTER TABLE hostel_allocations ADD UNIQUE(tenant_id,id,student_id);
ALTER TABLE invoices ADD UNIQUE(tenant_id,id,student_id);
CREATE TABLE hostel_fee_charges(
 tenant_id uuid NOT NULL,id uuid NOT NULL,allocation_id uuid NOT NULL,student_id uuid NOT NULL,invoice_id uuid NOT NULL,
 period_start date NOT NULL CHECK(extract(day from period_start)=1),reason varchar(500) NOT NULL,created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,student_id,period_start),UNIQUE(tenant_id,invoice_id),
 FOREIGN KEY(tenant_id,allocation_id,student_id) REFERENCES hostel_allocations(tenant_id,id,student_id),
 FOREIGN KEY(tenant_id,invoice_id,student_id) REFERENCES invoices(tenant_id,id,student_id)
);
ALTER TABLE hostel_fee_charges ENABLE ROW LEVEL SECURITY;
ALTER TABLE hostel_fee_charges FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON hostel_fee_charges USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON hostel_fee_charges TO edu_app;
