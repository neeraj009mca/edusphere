# EduSphere deployment and release runbook

> GitHub-readable text edition of the release handover document dated 29 November 2026. The original Office document has richer formatting; this edition retains extracted text, not the original binary or slide layout.

Deployment & release runbook
Local launch, AWS readiness, outstanding acceptance register
Baseline: PR #33 merged into develop at 0a0e103d4d2d5bdbc40d85612d88367348f3a4ab. All five jobs in CI run #109 succeeded. PR #34 promoted this baseline to main at 4ebff8ba8a8c7af55efd64baa6b9759f206846bb; CI #111 passed and Git trees match. Zero open PRs at verification. No live production or commercial acceptance is implied.
## Run locally (synthetic data only)
Install Docker + Compose v2, Node 22 (>=22.13), npm, Python 3; JDK 25 and Maven 3.9 for native backend verification. Use a fresh disposable database for the smoke tests. Keep localhost ports free: 5432, 8080, 8081, 5173.
```bash
git clone https://github.com/neeraj009mca/edusphere.git
cd edusphere
git checkout main
docker compose up -d --build
docker compose ps
curl -fsS http://localhost:8080/actuator/health
# Disposable synthetic stack only:
python3 tests/smoke.py
# Start the web app in a separate terminal:
cd apps/web
npm ci
npm run dev
```
Open http://localhost:5173/. The smoke suite creates synthetic tenants and intentionally suspends Alpha. Do not use its test accounts or data in production. Sign in with local demo accounts from the README; create a separate demo tenant for walkthroughs.
Build and verification
```bash
# Repository root
mvn -B -f backend/pom.xml verify
(cd apps/web && npm ci && npm run build)
(cd apps/mobile && npm ci && npx expo install --check && npm run typecheck)
# Stop without deleting database volumes:
docker compose down
```
Do not run docker compose down -v against any database containing valuable records; it deletes local volumes. Back up and reconcile any previously applied Flyway checksum before upgrading. Mobile device development needs reachable HTTPS identity/API endpoints, valid callback and native toolchain.

## AWS sandbox and production readiness
The existing deployment workflow is explicitly sandbox-only (manual workflow_dispatch on develop with confirmation). Terraform validation passed; an AWS plan/apply, live endpoint and production deployment were not verified. Runtime is disabled by default; desired task count defaults to zero.
1. Obtain approved AWS account, environment, budget and change approval. Bootstrap encrypted/versioned remote state; use separate sandbox and production accounts or isolation boundaries. Review infra/aws-foundation/README.md and docs/aws-runtime.md.
2. Initialize Terraform remote backend, validate and save a reviewed environment-specific plan. Enable runtime only after private networking, certificates, DNS, scanner image and secrets are approved. Do not apply illustrative values.
3. Bootstrap separate edu_owner and edu_app database roles with randomized credentials and NOBYPASSRLS. Require TLS verification. Back up existing data and rehearse restoration. Review pending V17–V20 migrations; never repair blindly.
4. Configure actual OIDC issuer, clients, scopes, HTTPS web origin and subject mapping. Set S3 storage/bucket/owner/region and scanner configuration; keep signed links and optional external adapters disabled until approved.
5. Set GitHub sandbox environment variables and OIDC deployment role using the checked-in workflow. Run approved sandbox deployment; it builds image, pins digest, executes migration task, rolls ECS, checks health and publishes web assets.
6. Verify HTTPS API health, real identity/login/logout, role isolation, browser/mobile flows, scanner, payment/refund sandbox, email/SMS, backups, monitoring and costs. Sign off before production release.
7. For production: establish a separately reviewed production pipeline/environment and approvals. Promote the tested image digest and approved web artifacts; monitor rollout and verify smoke checks with non-sensitive test accounts. Never use local demo secrets.
Stop / rollback
Stop rollout for failed migration, unhealthy task, isolation failure, payment mismatch or unexpected data change. Preserve logs and backups. Revert to prior task/web revision only if schema-compatible. Use restore only under approved incident plan; do not automatically reverse migrations or erase financial records.

## Remaining implementation and acceptance

| Issue | Work still required / evidence to close |
| --- | --- |
| ES-002 Identity | Live Cognito invitation, recovery, MFA, mapping, native/browser sign-in and logout; expiry limitations. |
| ES-003 Authorization | Full action-level role and branch permission matrix; negative test coverage across all resources. |
| ES-004 Payments | Approved merchant sandbox; verify reconciliation, signed duplicate/out-of-order events, refunds and credential rotation. Resolve outstanding REVIEW cases. |
| ES-005 SaaS billing | Authorized recurring mandates, renewal automation, expiry policy, tax invoices and failure/replay scenarios. |
| ES-006 Documents | Real S3/ClamAV tests, retention and expiry, private object policies and orphan reconciliation. |
| ES-007 Messaging | Native push adapter/device registration; real SES/SNS verification, opt-out/retry evidence. |
| ES-008 Academics | Full enrollment/cross-school transfers, approved historical corrections, descriptive grading, required marks and report revisions/native download. |
| ES-009 HR / operations | Legally approved statutory payroll; bed-level dated allocation and school-specific billing policy acceptance. |
| ES-010 Privacy | Approved legal policy, actual authorized erasure workflow outside records, backup lifecycle, independent privacy review. |
| ES-011 Web / mobile | Complete role screen parity, pagination/filtering, accessibility audit, signed native builds, device tests and stores. |
| ES-012 AWS | Approved plan/apply, live infrastructure, secret bootstrap, runtime/provider tests and production pipeline. |
| ES-013 Quality | Independent security/privacy review, container scanning, representative load, cloud restore and incident drills. |
| ES-014 Acceptance | Trace 54 functional/12 nonfunctional requirements to evidence; UAT, defects, runbooks and production approval. |

Open release issues are not open PRs. Do not close issues just to show zero PRs. ES-001 local-build acceptance is already closed in GitHub. CI #109 verifies a disposable environment, not production.
