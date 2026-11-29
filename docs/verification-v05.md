# EduSphere 0.5.0 — self-review and verification

## Executed
`bash scripts/check-local.sh`: 66 original domain + 26 operations + 41 completion + 33 new release rule assertions + 40 Node tests = **206 passed**. Java syntax parsed (20 files; no dependency resolution). Static checks confirmed 46 tenant table declarations and matching RLS policies. React web, ReleaseTools and mobile TSX syntax transpiled using globally installed TypeScript (not a type check). Python integration script compiled. ZIP integrity verified after packaging.

## Source-review changes
- Fixed stale Docker JAR filename (0.1.0 vs current artifact version).
- Support grant requests require the platform operator; approval requires a distinct tenant administrator; expiry/revocation enforced on every diagnostic read and audited. No general support data bypass.
- Closed-year triggers cover named records and daily attendance dates; academic-year mapping remains based on existing school/year labels. No correction override yet.
- PDF filename/size/header checked; scanner unavailable, truncated or non-clean response rejects upload. Storage uses PostgreSQL bytea, authorization via tenant admin plus RLS; download as attachment, no-store; not a complete document management system.
- Separate platform and single configured pilot school merchant credentials. Checkout reserves a durable reference before the provider request; uncertain result blocks retry until reconciliation. Webhooks check signature over raw bytes, checkout identity, provider link, amount, currency and captured status; transaction serializes with other tenant writes. Repeated paid/review event does not repost. Open checkout blocks normal offline collection. No automatic recovery of uncertain provider calls; exception reconciliation is still a missing operational feature. No real payments should be enabled before sandbox acceptance.
- Core export explicitly whitelists academic/financial tables, rejects more than 500 rows/table instead of truncating, uses authorized transaction and audits download. Separate operator closure approval suspends the tenant; no automatic disposal and no standard reactivation. Outstanding checkouts block approval.

## Not executed
Java 25 compilation, Maven/JUnit, PostgreSQL migration and trigger execution, smoke API, Playwright, native builds, actual scanner clean/infected/timeout cases, Razorpay sandbox and webhook fixtures, AWS deployment, load/security/privacy acceptance. Java 21 is installed here; Maven, Docker, PostgreSQL and Terraform are absent. Offline checks do not certify the application.

## Important limitations
No independent review. All six formerly absent FRD requirements now have partial source paths, but no requirement is fully acceptance-certified. All 12 NFRs are unverified. Other partial requirements from prior releases remain partial. See coverage and release gates. No production or sandbox secrets are included.
