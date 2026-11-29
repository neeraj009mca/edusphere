# AWS foundation (not a production deployment)

This separate, opt-in Terraform root creates an isolated VPC, private subnets, restrictive security groups, multi-AZ RDS PostgreSQL, private encrypted/versioned S3, ECR and Cognito managed login with required TOTP MFA and administrator-only invitation. With runtime_enabled=false (default), it does not create the optional Fargate, HTTPS ALB, NAT, CDN, or migration tasks. See ../../docs/aws-runtime.md for the opt-in runtime and approved sandbox procedure. This is an infrastructure foundation; it is not a reachable application. Applying it incurs AWS charges, including RDS. Do not apply to an existing production account without budget, security and change approval. No AWS API call has been made.

In a sandbox with authenticated AWS CLI, Terraform and permission:

```
terraform init -backend-config=bucket=APPROVED_STATE_BUCKET -backend-config=key=edusphere/sandbox.tfstate -backend-config=region=ap-south-1
terraform validate
terraform plan -var='name=edusphere-sandbox' -var='web_origin=https://school.example.org' -var='api_resource_identifier=https://api.school.example.org' -var='cognito_domain_prefix=REPLACE-WITH-UNIQUE-PREFIX' -out=foundation.plan
```

Replace example domains. Review costs and plan before any apply. Keep state and saved plan encrypted in a controlled remote backend; do not commit them. Bootstrap the approved encrypted/versioned state bucket first. For existing local state, explicitly run terraform init -migrate-state with the approved backend settings and review the migration. RDS has deletion protection and final snapshot enabled. Destroy requires approved explicit changes, and bucket versions must be handled by an approved retention policy. Never bypass those controls just to make a test pass.

## Cognito adapter

Once provisioned, set `IDENTITY_MODE=cognito`, `OIDC_ISSUER` from output, `OIDC_JWKS=$OIDC_ISSUER/.well-known/jwks.json`, `OIDC_AUDIENCE` to API resource identifier, `COGNITO_CLIENTS` to comma-separated public web/mobile client IDs, `COGNITO_SCOPE` to scope output. Set `WEB_ORIGIN` to actual HTTPS origin. Clients request `openid profile <scope-output>` through `VITE_OIDC_SCOPE` and `EXPO_PUBLIC_OIDC_SCOPE`. Set each client's issuer and client ID environment variables. Identity mode checks `token_use=access`, client ID allowlist, exact scope and resource audience if present; Spring validates issuer, signature and expiry. Use a single configured user pool; do not switch existing issuer with existing membership subjects without an approved identity migration. Provision actual Cognito sub IDs (not email) for memberships. For web logout set `VITE_COGNITO_LOGOUT_URL` to the login base URL output plus `/logout`. Native provider logout and device acceptance still need implementation/verification. MFA enforcement and invitation/recovery are configured on the pool but untested. Reference: https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-tokens-verifying-a-jwt.html

## Database and storage

RDS master password is managed by AWS Secrets Manager. Create separate `edu_owner` and `edu_app` roles with randomized secrets and `NOBYPASSRLS` using an approved private migration job, then run Flyway as owner, not runtime or master. The local init SQL is only an example and must not be executed with demo passwords in cloud. RDS and IAM runtime bootstrap are not automated by this root. Require SSL verification for database connections. The optional S3 adapter uses versioned private objects, KMS and a scanner; existing database documents remain readable. No public document URLs are issued. Validate least-privilege runtime policies, object retention/deletion, KMS access and backup/restore before real data.
