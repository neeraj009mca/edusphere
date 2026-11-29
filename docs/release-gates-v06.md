# v0.6 remaining release gates

This is an explicit open-work register, not a completion certificate. All previous detailed requirements remain binding. Changes in v0.6 reduce but do not close the following areas.

| Area | Implemented change | Open acceptance / development |
|---|---|---|
| Identity | Cognito access token policy, scope config and managed web logout; pool/client/MFA IaC | Live managed login, invitation/recovery, native logout, custom permissions and school/branch scoping, subject migration |
| Payments and subscriptions | Retained one-time Razorpay adapter | Per-school merchant provisioning, mandates, renewal and expiry/grace, tax invoices, provider refunds, reconciliation and sandbox acceptance |
| Academics | Published result PDF with student ownership checks | Full enrollment/transfer and historic locking, configurable subject grades, approved corrections, PDF accessibility, mobile reports and actual integration tests |
| Documents and privacy | Private bucket IaC; retained scanned DB documents | S3 quarantine/release adapter, scoped access, full export, retention/erasure/holds/backup disposal and privacy review |
| Communication | Retained in-app inbox | External email/SMS/push adapters, preferences, retries and provider/app-store verification |
| Advanced operations | Paid payroll record PDF | Statutory payroll, leave, transport drivers/stop allocation, bed reservations/hostel billing, supplier/purchase workflows, library fines/renewal/reservations |
| Web/mobile | Report downloads on web | Full screen parity, server pagination/search, accessibility, device builds and tests |
| AWS | Private foundation: VPC/subnets/SGs, RDS, S3, ECR, Cognito | Provider validate/plan; remote state, role bootstrap, app networking/ECS, public ingress, web hosting, CI deployment, scanner, S3 adapter, secrets, monitoring and restore tests |
| Quality | 233 passing offline checks, added report API tests and Terraform validation job | Real Java 25 build, live integration/RLS/API/UI tests, native builds, security/privacy audit, load testing, UAT, app store approval and production deployment |

## Exact execution order
1. Run `./scripts/check-local.sh` on checkout.
2. In Java 25 + Maven 3.9 + Docker + Node 22 environment, run `mvn -B -f backend/pom.xml clean verify`, then `docker compose up -d --build` and `python3 tests/smoke.py`. Build React and typecheck Expo as in CI. Use only disposable test data.
3. Run all GitHub Actions jobs including AWS foundation provider validation. Fix errors before moving to a cloud sandbox. CI is not a production sign-off.
4. Complete all open development above and run the original functional and non-functional acceptance suite. Configure sandbox identity, payments and messaging through approved accounts and secret management. Test backups, restore, performance and security independently. Deploy only following authorization and acceptance.

Earlier adapter instructions remain in `release-gates-v05.md`. Infrastructure instructions are in `../infra/aws-foundation/README.md`. No credentials are needed for code review; never send live secrets in chat or commit them to Git.
