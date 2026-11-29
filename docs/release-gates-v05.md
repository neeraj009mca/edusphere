# Release setup and outstanding acceptance gates

Do not use with real student records or payment credentials until these gates are passed. Source code alone is not a release approval.

## Local verification first
Install JDK 25, Maven, Docker and Node 22. From repository root run `mvn -B -f backend/pom.xml clean verify`, `docker compose up -d --build`, `python3 tests/smoke.py`, then `cd apps/web && npm install && npm run build`. Run the included GitHub Actions workflow, inspect logs and fix failures. Use a fresh disposable database for smoke tests. Android and iOS builds and device tests require the appropriate toolchains and developer accounts. Do not reset production DBs.

## Optional adapters (sandbox only)
- Scanner: `SCANNER_HOST`, `SCANNER_PORT` (3310 default), a private ClamAV clamd service with fresh signatures, no public exposure. Test clean PDF, EICAR test fixture in controlled environment, bad type, size, unavailable scanner and cross-tenant reads. Storage currently uses database bytes; S3/KMS/quarantine and signed download URLs remain to be implemented.
- School fee merchant: `FEE_MERCHANT_TENANT` (one tenant UUID only), `FEE_KEY`, `FEE_SECRET`, `FEE_WEBHOOK` (separate webhook secret). Platform subscription merchant: `SUBSCRIPTION_KEY`, `SUBSCRIPTION_SECRET`, `SUBSCRIPTION_WEBHOOK`. Separate test merchant accounts and secrets; do not share credentials. Configure `payment_link.paid` on public HTTPS sandbox endpoints `/api/v1/payments/webhook/FEE` and `/api/v1/payments/webhook/SUBSCRIPTION`. Never log raw bodies or secrets; cap HTTP body at ingress. No credentials in Git. Standard smoke suite expects all adapter env vars empty. No actual automatic renewal or subscription expiry, no provider refunds or settlement job; unmatched/uncertain events require manual investigation and an operational reconciliation implementation before any live enablement.
- Razorpay documentation: https://razorpay.com/docs/api/payments/payment-links/ ; https://razorpay.com/docs/webhooks/validate-test/ . Contract and payment URLs must be verified in the merchant sandbox. Tests should include duplicate delivery, wrong amount/currency, unsigned and tampered body, provider timeout, out-of-order events, offline race and merchant-account mismatch. Live payments are not authorized by this package.

## Remaining development and acceptance
| Area | Work remaining |
|---|---|
| Identity and access | Cognito production issuer/client compatibility and MFA, invitations/recovery, custom role permissions, scoped branch/resource policies, expiry integration tests |
| Payments and subscriptions | School-by-school merchant provisioning and secrets, recurring mandate flow, renewal/expiry/grace billing rules, tax invoices, provider refunds, checkout expiry and exception recovery, reconciliation, sandbox acceptance |
| Academics | Full enrollment history and transfers, historic locking across all modules, approved audited correction, subject grading and PDF report cards |
| Documents and privacy | S3 quarantine/release workflow, signatures/expiry, authorized guardian access, full export job, secure retention and erasure with legal holds and backup expiry; policy review |
| Communication | Email/SMS/push adapters, opt-outs, delivery retries, DLT/provider and app-store verification |
| Advanced operations | Statutory payroll and payslips, leave, transport drivers/stop allocation, bed reservations and hostel billing, inventory purchase/supplier workflows, library renewals/fines |
| Web/mobile | Complete role-based screen parity and accessibility, polish of release-control page, server pagination/search, native builds and device verification |
| AWS | Terraform networking, identity, ECS, RDS, S3, monitoring, secrets, backups, CI/CD; deploy in sandbox, restore drill, cost and security review |
| Quality gates | Java 25 build, integration/API/UI tests, performance, penetration/security audit, privacy compliance, UAT, app-store review and deployment |

All 54 requirements have some source implementation after this release, not 54 accepted requirements. Each of the 12 NFRs remains unverified. Keep the original coverage matrix as the acceptance baseline. No production readiness claim is made.
