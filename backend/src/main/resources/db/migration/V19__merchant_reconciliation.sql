-- Pin the non-secret merchant reference on new hosted checkouts; legacy rows stay readable.
ALTER TABLE hosted_checkouts ADD COLUMN merchant_account_reference varchar(80);
ALTER TABLE hosted_checkouts DROP CONSTRAINT hosted_checkouts_status_check;
ALTER TABLE hosted_checkouts ADD CONSTRAINT hosted_checkouts_status_check CHECK(status IN ('PENDING','OPEN','PAID','REVIEW','CLOSED'));
ALTER TABLE hosted_checkouts ADD CHECK(merchant_account_reference IS NULL OR kind='FEE');
CREATE TABLE provider_refund_requests(
 tenant_id uuid NOT NULL,id uuid NOT NULL,payment_id uuid NOT NULL,provider_refund_id varchar(80) NOT NULL,amount bigint NOT NULL CHECK(amount>0),
 reason varchar(500) NOT NULL,evidence_reference varchar(160) NOT NULL,requested_by varchar(255) NOT NULL,requested_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','APPROVED','REJECTED','POSTED')),
 reviewed_by varchar(255),review_reason varchar(500),reviewed_at timestamptz,ledger_refund_id uuid,posted_by varchar(255),posted_at timestamptz,
 PRIMARY KEY(tenant_id,id),UNIQUE(tenant_id,provider_refund_id),UNIQUE(tenant_id,ledger_refund_id),
 FOREIGN KEY(tenant_id,payment_id) REFERENCES payments(tenant_id,id),FOREIGN KEY(tenant_id,ledger_refund_id) REFERENCES offline_refunds(tenant_id,id),
 CHECK((status='PENDING')=(reviewed_at IS NULL)),CHECK((reviewed_at IS NULL)=(reviewed_by IS NULL)),CHECK((reviewed_at IS NULL)=(review_reason IS NULL)),
 CHECK((status='POSTED')=(posted_at IS NOT NULL)),CHECK((posted_at IS NULL)=(posted_by IS NULL)),CHECK((posted_at IS NULL)=(ledger_refund_id IS NULL))
);
ALTER TABLE provider_refund_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_refund_requests FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON provider_refund_requests USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT ON provider_refund_requests TO edu_app;
GRANT UPDATE(status,reviewed_by,review_reason,reviewed_at,ledger_refund_id,posted_by,posted_at) ON provider_refund_requests TO edu_app;
