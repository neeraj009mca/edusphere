-- Immutable promotion batches and human document review evidence.
CREATE TABLE promotion_runs(tenant_id uuid NOT NULL,id uuid NOT NULL,school_id uuid NOT NULL,source_class_id uuid NOT NULL,target_class_id uuid NOT NULL,roster_digest varchar(64) NOT NULL,student_count integer NOT NULL CHECK(student_count BETWEEN 1 AND 200),reason varchar(500) NOT NULL,actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,school_id,source_class_id) REFERENCES classes(tenant_id,school_id,id),FOREIGN KEY(tenant_id,school_id,target_class_id) REFERENCES classes(tenant_id,school_id,id),CHECK(source_class_id<>target_class_id));
CREATE TABLE student_document_reviews(tenant_id uuid NOT NULL,id uuid NOT NULL,document_id uuid NOT NULL,decision varchar(16) NOT NULL CHECK(decision IN ('VERIFIED','REJECTED')),evidence_reference varchar(200) NOT NULL,reason varchar(500) NOT NULL,actor varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(tenant_id,id),FOREIGN KEY(tenant_id,document_id) REFERENCES student_documents(tenant_id,id));
CREATE INDEX document_review_history ON student_document_reviews(tenant_id,document_id,created_at DESC,id DESC);
ALTER TABLE promotion_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE promotion_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON promotion_runs USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON promotion_runs TO edu_app;
ALTER TABLE student_document_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_document_reviews FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON student_document_reviews USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON student_document_reviews TO edu_app;
