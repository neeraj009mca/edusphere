-- No credentials, card data, or mandates are stored in these tables.
CREATE TABLE merchant_onboarding(
 tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,
 provider text NOT NULL CHECK(provider='RAZORPAY'),account_reference varchar(80) NOT NULL,
 evidence_reference varchar(160) NOT NULL,status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','REVOKED')),
 requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by varchar(255),review_reason varchar(500),reviewed_at timestamptz,
 PRIMARY KEY(tenant_id,id),
 CHECK((status='PENDING')=(reviewed_at IS NULL)),CHECK((reviewed_at IS NULL)=(reviewed_by IS NULL)),
 CHECK((reviewed_at IS NULL)=(review_reason IS NULL))
);
CREATE UNIQUE INDEX one_current_merchant ON merchant_onboarding(tenant_id) WHERE status IN ('PENDING','APPROVED');
CREATE TABLE subscription_periods(
 tenant_id uuid NOT NULL REFERENCES tenants(id),id uuid NOT NULL,plan_id uuid NOT NULL REFERENCES subscription_plan_versions(id),
 starts_on date NOT NULL,ends_on date NOT NULL,grace_until date NOT NULL,amount_minor bigint NOT NULL CHECK(amount_minor>0),
 reference varchar(80) NOT NULL,receipt_id uuid,allocated_by varchar(255),allocated_at timestamptz,
 created_by varchar(255) NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,reference),UNIQUE(tenant_id,receipt_id),
 FOREIGN KEY(tenant_id,receipt_id) REFERENCES subscription_receipts(tenant_id,id),
 CHECK(ends_on>starts_on AND ends_on-starts_on BETWEEN 28 AND 31),
 CHECK(grace_until>=ends_on AND grace_until-ends_on<=30),
 CHECK((receipt_id IS NULL)=(allocated_at IS NULL)),CHECK((allocated_at IS NULL)=(allocated_by IS NULL))
);
ALTER TABLE merchant_onboarding ENABLE ROW LEVEL SECURITY;
ALTER TABLE merchant_onboarding FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON merchant_onboarding USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON merchant_onboarding TO edu_app;
GRANT UPDATE(status,reviewed_by,review_reason,reviewed_at) ON merchant_onboarding TO edu_app;
ALTER TABLE subscription_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_periods FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON subscription_periods USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON subscription_periods TO edu_app;
GRANT UPDATE(receipt_id,allocated_by,allocated_at) ON subscription_periods TO edu_app;
