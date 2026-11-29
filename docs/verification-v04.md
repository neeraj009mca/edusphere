# EduSphere 0.4.0 review and verification

## Scope
Incremental engineering release from v0.3.0. Original requirements preserved in docs/requirements. No requirement has been commercially accepted; source presence is not a verified deployment. 48 of 54 requirements have a partial source implementation; six remain unimplemented. All 12 original NFRs remain unverified. See coverage.md for exact residuals.

## Executed in this environment
- Dependency-free Java 21: 66 original domain checks, 26 operations checks, 41 new completion/import checks, all passed (133 total).
- Shared TypeScript strict compilation plus 40 Node tests, all passed (173 executed checks overall).
- Java syntax parser on 16 source/test files; TypeScript syntax parser on six TS/TSX files, including new web/native UI. These are not dependency-aware compilation.
- Static JSON/XML and RLS declarations: 41 tenant-owned tables, each with ENABLE/FORCE and matching policy. Shared `tenants`, `memberships`, and `subscription_plan_versions` excluded deliberately; queries require explicit platform or membership authorization. SQL was not executed on PostgreSQL.
- Python smoke script syntax validated. Live smoke suite includes positive and negative cases for new functionality; not run. JUnit test source added; not run. Prior Playwright test retained; not run.

## Source review notes
- All new tenant-owned queries use `TenantService.inTenant` (or operator-specific transaction for plan assignment). Existing tenant lock serializes tenant mutations. SQL uses bound values and resource whitelists. No dynamic user-provided SQL identifiers. Plan catalogue contains no school data; write operations require operator identity; versions/assignments are insert-only under runtime grants.
- Homework submissions require active linked student and matching current class. Feedback is assigned-teacher or admin only, write-once. Parent/teacher portal results use explicit relationship joins; current class assignment changes preserve prior submission history. Text only, no attachment or malware-scanning workflow.
- Refunds use original immutable payment, cumulative refund bound, invoice lock and an idempotent external reference. No external refund is initiated or verified. No independent approval workflow; accounting must verify actual cash movement.
- Imports validate bounded TSV rows, tenant membership, school/class consistency, duplicates and enrollment limits, then commit within one transaction. A length-prefixed SHA-256 digest binds raw payload and scope; digest is not proof of persisted preview authorization. Retry with same reference/content returns existing batch; changed content conflicts. Preview rejects first malformed input; duplicate-existing rows reported as a list. Import is intentionally TSV text, not CSV quoting or uploaded spreadsheet.
- Class transitions are immediate and within the same school, use India calendar date, retain old/new class IDs. No historical backfill, full enrollment intervals or year-close guard. No cross-school transfer or withdrawal implemented.
- Notification inbox has generic event kind only, no sensitive student payload; read action restricts owner. Absence notices cover initial daily ABSENT only. No correction/period absence notices, preferences, push/SMS/email delivery or queue.
- Branding applies to selected sidebar name/logo accent only; not a permissions scope or full theme. Academic-year records are not yet linked to class records. Consent evidence is entered by admin and not identity-verified; withdrawal creates an audit event requiring human review, no automated erasure.
- Existing limitations retained: fixed roles, tenant-wide admin scope, 200-row listings, no production IdP adapter, no server file handling, no external payment gateway. Data retention and secure support access are not implemented. No security audit, production load, accessibility or resilience proof.

## Blockers
Java 25, Maven, Docker, PostgreSQL, Terraform, installed web/native dependencies and DNS access to Maven Central unavailable in the execution environment. No AWS or provider test account, payment keys, app-store signing credentials, domain or budget supplied. Full backend compile/JUnit, Flyway migrations, RLS runtime, REST/browser integration, mobile build/device testing, AWS deployment, penetration testing and commercial acceptance remain unverified. Run included CI on a suitable runner with synthetic data before any real-school use.

## Remaining entirely unimplemented original requirements
IAM-05 approved time-limited support access; SUB-03 hosted subscription checkout/renewal; ACD-03 academic-year closure with historical mutation protection; STU-05 scanned private documents; FIN-04 hosted school fee payment with verified webhooks; PRV-03 tenant export, closure and disposal. Additional completion work remains for partially implemented requirements. Do not use real student data until release gates are satisfied.
