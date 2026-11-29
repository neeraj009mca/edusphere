-- No prompts, replies, tokens or individual student records are stored here.
CREATE TABLE ai_usage(
 tenant_id uuid NOT NULL REFERENCES tenants(id), id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), provider varchar(32) NOT NULL,
 state varchar(12) NOT NULL CHECK(state IN ('PENDING','SUCCESS','FAILED')),
 input_tokens bigint CHECK(input_tokens>=0), output_tokens bigint CHECK(output_tokens>=0),
 estimated_usd numeric(18,8) CHECK(estimated_usd>=0),
 PRIMARY KEY(tenant_id,id)
);
CREATE INDEX ai_usage_day ON ai_usage(tenant_id,created_at);
ALTER TABLE ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_guard ON ai_usage USING (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('edu.tenant',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON ai_usage TO edu_app;
