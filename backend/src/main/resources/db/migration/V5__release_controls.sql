-- Narrow release controls; additive, no destructive data changes.
ALTER TABLE academic_years ADD COLUMN closed_at timestamptz;
ALTER TABLE academic_years ADD COLUMN closed_by varchar(255);
GRANT UPDATE(closed_at,closed_by) ON academic_years TO edu_app;
CREATE TABLE support_grants(tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,operator_subject varchar(255) NOT NULL,reason varchar(500) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),approved_by varchar(255),expires_at timestamptz,revoked_at timestamptz,PRIMARY KEY(tenant_id,id));
CREATE TABLE closure_requests(tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,reason varchar(500) NOT NULL,requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),approved_by varchar(255),approved_at timestamptz,PRIMARY KEY(tenant_id,id),CHECK((approved_by IS NULL)=(approved_at IS NULL)));
CREATE UNIQUE INDEX one_pending_closure ON closure_requests(tenant_id) WHERE approved_at IS NULL;
CREATE TABLE student_documents(tenant_id uuid NOT NULL,id uuid NOT NULL,student_id uuid NOT NULL,filename varchar(120) NOT NULL,content bytea NOT NULL CHECK(octet_length(content) BETWEEN 5 AND 2097152),digest varchar(64) NOT NULL,uploaded_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,student_id) REFERENCES students(tenant_id,id));
CREATE TABLE hosted_checkouts(tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,kind text NOT NULL CHECK(kind IN ('FEE','SUBSCRIPTION')),invoice_id uuid,plan_id uuid,amount bigint NOT NULL CHECK(amount>0),provider_link varchar(80),checkout_url text,provider_payment varchar(80),status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','OPEN','PAID','REVIEW')),actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,invoice_id) REFERENCES invoices(tenant_id,id),FOREIGN KEY(plan_id) REFERENCES subscription_plan_versions(id),CHECK((kind='FEE' AND invoice_id IS NOT NULL AND plan_id IS NULL) OR (kind='SUBSCRIPTION' AND plan_id IS NOT NULL AND invoice_id IS NULL)),UNIQUE(tenant_id,provider_payment));
CREATE UNIQUE INDEX one_open_fee_checkout ON hosted_checkouts(tenant_id,invoice_id) WHERE kind='FEE' AND status IN ('PENDING','OPEN','REVIEW');
CREATE UNIQUE INDEX one_open_subscription_checkout ON hosted_checkouts(tenant_id) WHERE kind='SUBSCRIPTION' AND status IN ('PENDING','OPEN','REVIEW');
CREATE TABLE subscription_receipts(tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,checkout_id uuid NOT NULL,plan_id uuid NOT NULL REFERENCES subscription_plan_versions(id),amount bigint NOT NULL CHECK(amount>0),paid_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,checkout_id),FOREIGN KEY(tenant_id,checkout_id) REFERENCES hosted_checkouts(tenant_id,id));
ALTER TABLE support_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_grants FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON support_grants USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON support_grants TO edu_app;
ALTER TABLE closure_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE closure_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON closure_requests USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON closure_requests TO edu_app;
ALTER TABLE student_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON student_documents USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON student_documents TO edu_app;
ALTER TABLE hosted_checkouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE hosted_checkouts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON hosted_checkouts USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON hosted_checkouts TO edu_app;
ALTER TABLE subscription_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON subscription_receipts USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON subscription_receipts TO edu_app;
-- Lock records tied to a closed class-year, including UPDATE old and new class.
CREATE FUNCTION edu_assert_open_class(t uuid,c uuid) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM classes cl JOIN academic_years y ON y.tenant_id=cl.tenant_id AND y.school_id=cl.school_id AND y.label=cl.academic_year WHERE cl.tenant_id=t AND cl.id=c AND y.closed_at IS NOT NULL) THEN
  RAISE EXCEPTION 'Academic year closed' USING ERRCODE='23514';
 END IF;
END; $$;
CREATE FUNCTION edu_lock_class_records() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r record; c uuid;
BEGIN
 IF TG_OP <> 'INSERT' THEN
  r:=OLD;
  IF TG_TABLE_NAME='marks' THEN SELECT class_id INTO c FROM exams WHERE tenant_id=r.tenant_id AND id=r.exam_id; ELSE c:=r.class_id; END IF;
  PERFORM edu_assert_open_class(r.tenant_id,c);
 END IF;
 IF TG_OP <> 'DELETE' THEN
  r:=NEW;
  IF TG_TABLE_NAME='marks' THEN SELECT class_id INTO c FROM exams WHERE tenant_id=r.tenant_id AND id=r.exam_id; ELSE c:=r.class_id; END IF;
  PERFORM edu_assert_open_class(r.tenant_id,c);
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE TRIGGER year_lock_exams BEFORE INSERT OR UPDATE OR DELETE ON exams FOR EACH ROW EXECUTE FUNCTION edu_lock_class_records();
CREATE TRIGGER year_lock_marks BEFORE INSERT OR UPDATE OR DELETE ON marks FOR EACH ROW EXECUTE FUNCTION edu_lock_class_records();
CREATE TRIGGER year_lock_homework BEFORE INSERT OR UPDATE OR DELETE ON homework FOR EACH ROW EXECUTE FUNCTION edu_lock_class_records();
CREATE TRIGGER year_lock_period_attendance BEFORE INSERT OR UPDATE OR DELETE ON period_attendance FOR EACH ROW EXECUTE FUNCTION edu_lock_class_records();
CREATE TRIGGER year_lock_timetable BEFORE INSERT OR UPDATE OR DELETE ON timetable_entries FOR EACH ROW EXECUTE FUNCTION edu_lock_class_records();
CREATE FUNCTION edu_lock_class_definition() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM academic_years y WHERE y.tenant_id=NEW.tenant_id AND y.school_id=NEW.school_id AND y.label=NEW.academic_year AND y.closed_at IS NOT NULL) THEN RAISE EXCEPTION 'Academic year closed' USING ERRCODE='23514'; END IF;
 IF TG_OP='UPDATE' THEN PERFORM edu_assert_open_class(OLD.tenant_id,OLD.id); END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER year_lock_classes BEFORE INSERT OR UPDATE ON classes FOR EACH ROW EXECUTE FUNCTION edu_lock_class_definition();
-- Daily attendance belongs to the student's school and dated academic year, not current class label.
-- Transfers across schools are not implemented in this release.
CREATE FUNCTION edu_lock_dated_attendance() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r record;
BEGIN
 IF TG_OP <> 'INSERT' THEN
  r:=OLD;
  IF EXISTS(SELECT 1 FROM students st JOIN academic_years y ON y.tenant_id=st.tenant_id AND y.school_id=st.school_id WHERE st.tenant_id=r.tenant_id AND st.id=r.student_id AND r.day BETWEEN y.starts_on AND y.ends_on AND y.closed_at IS NOT NULL) THEN RAISE EXCEPTION 'Academic year closed' USING ERRCODE='23514'; END IF;
 END IF;
 IF TG_OP <> 'DELETE' THEN
  r:=NEW;
  IF EXISTS(SELECT 1 FROM students st JOIN academic_years y ON y.tenant_id=st.tenant_id AND y.school_id=st.school_id WHERE st.tenant_id=r.tenant_id AND st.id=r.student_id AND r.day BETWEEN y.starts_on AND y.ends_on AND y.closed_at IS NOT NULL) THEN RAISE EXCEPTION 'Academic year closed' USING ERRCODE='23514'; END IF;
 END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE TRIGGER year_lock_daily_attendance BEFORE INSERT OR UPDATE OR DELETE ON attendance FOR EACH ROW EXECUTE FUNCTION edu_lock_dated_attendance();
CREATE TRIGGER year_lock_attendance_corrections BEFORE INSERT OR UPDATE OR DELETE ON attendance_corrections FOR EACH ROW EXECUTE FUNCTION edu_lock_dated_attendance();
CREATE FUNCTION edu_lock_submission() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE c uuid;
BEGIN
 IF TG_OP <> 'INSERT' THEN SELECT class_id INTO c FROM homework WHERE tenant_id=OLD.tenant_id AND id=OLD.homework_id; PERFORM edu_assert_open_class(OLD.tenant_id,c); END IF;
 IF TG_OP <> 'DELETE' THEN SELECT class_id INTO c FROM homework WHERE tenant_id=NEW.tenant_id AND id=NEW.homework_id; PERFORM edu_assert_open_class(NEW.tenant_id,c); END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END; $$;
CREATE TRIGGER year_lock_submissions BEFORE INSERT OR UPDATE OR DELETE ON homework_submissions FOR EACH ROW EXECUTE FUNCTION edu_lock_submission();
