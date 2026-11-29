# EduSphere 0.2.0 verification report
Author self-review, not independent certification. 2026-11-28.

## Executed checks
- Java 21 independent business-rule harness: **66/66 passed**. Production target remains Java 25. Tests added for time and weekday bounds, period direction, stock underflow/overflow, loan dates and privacy kinds.
- Node 22 / TypeScript strict compilation of shared API and view helpers: **35/35 passed**, including filtering, sorting, pagination, attendance metrics and currency handling. See `offline-test-output.txt`.
- Java parser: 7 files parsed (syntax only). TS transpile syntax check: 6 files checked (syntax only, not full React/Expo typecheck).
- Static declarations: 23 protected tables, explicit RLS ENABLE/FORCE policies with matching USING and WITH CHECK predicates, runtime role NOBYPASSRLS, transaction-local context, SQL whitelist and selected scope predicates. These checks cannot execute PostgreSQL SQL or certify security.
- Python integration test syntax and Playwright script syntax checked.
- Static HTML design preview rendered in Chromium using the source stylesheet; theme toggle and 390px viewport width checks passed. This is not the React application or an authenticated browser test.

## Review findings and changes
- Original V1 `CREATE POLICY` dynamic SQL contained invalid quoting. Replaced the dynamic block with explicit policy DDL; this is a migration checksum change. V2 is additive. Fresh local DB recommended; never overwrite production migration history.
- Timetable requires a same-school class/subject and assigned teacher. Tenant transaction serialization protects overlap checks for current application code paths. No DB exclusion constraint; arbitrary direct SQL is outside this guarantee. No edit/delete/versioning workflow.
- Library loans use a partial unique index for open loans, same-school composite foreign keys, and validated date order. Inventory adjustment uses row lock, integer bounds, and an append-only movement table (application role cannot UPDATE). There is no replay/idempotency key on inventory adjustments or most create endpoints.
- Privacy case submission uses authenticated subject, own-case portal filtering, admin-only review; no actual data export/erasure automation or compliance certification.
- Operator UI now uses server-derived capability; actual permission enforcement remains server-side. UI search/pagination works only on up to 200 rows returned by the server. No global server-side search, custom themes/branding or complete accessibility audit.
- React custom CSS replaces proposed Material UI to avoid a new unverified dependency. Mobile source has matching colours and tabs, but not full native UX parity.

## Not executed / release blockers
JDK 25, Maven, Docker, PostgreSQL, React/Expo packages unavailable in the authoring runtime; registry DNS resolution failed. No real Maven compile, JUnit run, Flyway execution, HTTP/real JWT integration, production React bundle, authenticated Playwright run, native app build, independent audit, dependency scan, performance test, AWS deployment or app-store verification. The extended tests and CI workflow are supplied but not run here. Java parser and TS transpile cannot prove build correctness. Dependency/image availability and lockfiles require verification.

## Remaining commercial scope
See `coverage.md` for original FRD mappings. Existing tenant-level admin is broad; school/branch permission delegation, custom RBAC, verified guardian relationships, consent, account invitations, MFA and Cognito still pending. Other pending: self-service tenant provisioning, subscriptions/entitlements billing, online payments/refunds/reconciliation, enrollment history and promotions, file storage, report cards and exports, notifications, staff attendance and payroll, transportation/hostel management, advanced LMS, data retention/erasure fulfillment, infrastructure as code and operational validation. No live personal data or payments should be used until release gates pass.
