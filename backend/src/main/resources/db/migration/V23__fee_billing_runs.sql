-- Explicitly reviewed batch billing. No changes to the existing invoice/payment ledger.
CREATE TABLE fee_billing_runs(
 tenant_id uuid NOT NULL,id uuid NOT NULL,fee_structure_id uuid NOT NULL,class_id uuid NOT NULL,
 period_start date NOT NULL,due_date date NOT NULL,amount_minor bigint NOT NULL CHECK(amount_minor BETWEEN 1 AND 100000000000),
 roster_digest varchar(64) NOT NULL CHECK(roster_digest ~ '^[a-f0-9]{64}$'),student_count integer NOT NULL CHECK(student_count BETWEEN 1 AND 500),
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,fee_structure_id,period_start),
 FOREIGN KEY(tenant_id,fee_structure_id) REFERENCES fee_structures(tenant_id,id),
 FOREIGN KEY(tenant_id,class_id) REFERENCES classes(tenant_id,id),
 CHECK(extract(day from period_start)=1 AND due_date>=period_start)
);
CREATE TABLE fee_billing_items(
 tenant_id uuid NOT NULL,id uuid NOT NULL,run_id uuid NOT NULL,student_id uuid NOT NULL,invoice_id uuid NOT NULL,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,run_id,student_id),UNIQUE(tenant_id,invoice_id),
 FOREIGN KEY(tenant_id,run_id) REFERENCES fee_billing_runs(tenant_id,id),
 FOREIGN KEY(tenant_id,student_id) REFERENCES students(tenant_id,id),
 FOREIGN KEY(tenant_id,invoice_id) REFERENCES invoices(tenant_id,id)
);
ALTER TABLE fee_billing_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_billing_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON fee_billing_runs USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON fee_billing_runs TO edu_app;
ALTER TABLE fee_billing_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_billing_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON fee_billing_items USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON fee_billing_items TO edu_app;
