# EduSphere | 0.6.0 engineering preview

> Not production ready. New controls are implemented at source level, not acceptance-certified. See [release verification](docs/verification-v06.md) and [release gates](docs/release-gates-v06.md) before any real-data use.

## GitHub import update
- Managed Cognito logout is now wired for mobile via `EXPO_PUBLIC_COGNITO_LOGOUT_URL`; it shares URL validation with web. Local tokens and visible data are cleared first. Browser sign-out requires a configured provider and has not been device-tested. Existing access tokens may remain valid until expiry.
- See [GitHub import and verification](docs/github-import.md) and [release backlog](docs/release-backlog.md).

## New in 0.6.0
- Cognito access-token claims policy and configurable OAuth scope for web/mobile, including configurable managed web logout; existing local Keycloak mode remains supported. Cognito live login, MFA, invitation and recovery have not been tested.
- Confidential PDF report cards for published student results and manual payslips for paid payroll entries, web download controls and additional API smoke tests. Raster text is not searchable or accessible to screen readers; configured fonts must support record text. Report cards do not yet apply configurable grades, and payslips do not calculate statutory taxes or contributions.
- Separate opt-in [AWS foundation](infra/aws-foundation/README.md): private VPC subnets, RDS, S3, ECR, Cognito, and Terraform validation job. No AWS resources deployed, and not a full application deployment.
- Offline tests and verification evidence are in `docs/verification-v06.md`. No commercial release approval.

## New in 0.5.0 (retained)
- Tenant-approved, expiring read-only aggregate support diagnostics.
- Ended academic-year closure and database triggers for selected historic records.
- PDF upload/download with fail-closed external ClamAV scanning.
- One-time hosted fee and subscription checkout using separate Razorpay credentials, signed webhook and settlement matching. No recurring mandates or automatic subscription expiration.
- Bounded core JSON export and two-party tenant suspension; no automatic data destruction.
- Release controls web page, and additional live smoke test cases. Fixed Docker JAR version mismatch.

Configure optional adapters using [release setup](docs/release-gates-v05.md). They remain disabled without credentials. Normal Compose tests expect them disabled.

India-first multi-school SaaS. Java 25 / Spring Boot 4.0.10, PostgreSQL 17, Flyway, React/TypeScript web, Expo React Native mobile source for Android/iOS. This is an expanded partial MVP implementation, not a complete commercial release or a production security certification.

## Feature development roadmap

See the [feature roadmap](docs/feature-roadmap.md) and [student lifecycle increment](docs/student-lifecycle.md) for the next school ERP modules.

## Generative AI pilot

The optional [generative AI assistant](docs/generative-ai.md) supports approved role-specific topics, AI-generated aggregate reports, usage tracking and optional pgvector retrieval. Disabled by default.

The opt-in [MCP integration for AI assistant](docs/mcp-assistant.md) adds administrator student search, attendance/fee lookups, and previewed student name updates. Existing behavior is retained when MCP is not configured.

## Operations assistant

Administrators can ask about enrollment, attendance, and fee totals in the web workspace. An optional [MCP server and reporting skill](docs/operations-mcp.md) support the same aggregate reporting workflow in compatible local tools.

## Run locally (synthetic data only)
Prerequisites: Docker with Compose v2, Node 22 (>=22.13), npm, Python 3; Java 25/Maven 3.9 for native backend development. Docker downloads images and Maven dependencies; npm downloads client dependencies. Local Compose intentionally uses disposable credentials and development Keycloak. Do not expose it publicly or store real student records in it.

```sh
docker compose up -d --build
python3 tests/smoke.py
cd apps/web
npm install
npm run dev
```
Open `http://localhost:5173/` (use localhost, not 127.0.0.1, because of OIDC redirect registration). The smoke suite uses synthetic data and leaves its Alpha tenant suspended intentionally; Beta stays active. On a fresh database, log in as `operator` (password `Demo-only-2026!` for all local users), open Operator view, create a tenant with adminSubject `00000000-0000-4000-8000-000000000002`, then log out and sign in as `admin-a`. Use a unique lowercase slug. Create school, class, student, then fees or exams; IDs are displayed in tables. `admin-b` subject ends `0003`, `teacher` ends `0004`, `parent` ends `0005`, `student` ends `0006` (all follow the same full UUID pattern). The local identity realm creates these accounts, not live identities. Assign a teacher or parent with Memberships before creating class/child links. A student account can have one student link. Login sessions expire after ten minutes; sign in again as needed. Use Operator view > Platform status to reactivate a demo tenant; do not use it as a real suspension policy.

**Migration note:** The original V1 policy SQL was malformed and has been corrected in this release. For a disposable development database, reset and rebuild. If any database has an applied V1 migration, do not reset or repair it blindly; back up and reconcile the Flyway migration history first. V2 adds nine tenant-owned tables.

For a fresh reset (deletes local demo data): `docker compose down -v`, then start again.

## New in 0.4.0 (retained)
- Additive V4 migration: eleven additional tenant-owned tables and a shared, immutable subscription-plan catalogue. Do not edit earlier applied migration checksums.
- Academic-year records, same-school class transitions with history, text homework submission and feedback, separate period attendance, manual offline refund ledger, consent evidence/withdrawal, school display branding, transport stops.
- Student/staff TSV import: preview, then copy the returned digest and submit the same reference and content to commit. Rows contain code, tab, name (no header). Max 500 per batch. Invalid or conflicting rows prevent the entire batch from committing. Class is required for student imports only.
- Platform operator can publish immutable plan versions and manually assign one to a tenant by ID/reference. This does not collect money, renew a subscription or alter tenant status. Monthly amount is entered in paise.
- Recipient-specific in-app notification inbox; native portal source now reads period records, feedback and notifications, and supports student text submission, teacher period marking and notification read state.
- Manual refunds only record a refund already performed externally; no money is transferred by EduSphere. Consent evidence entry is not automated identity verification or legal compliance.
- See `docs/verification-v04.md` for exact test results and limitations. All real deployments and provider integrations remain unverified.

## New in 0.3.0
- Transport routes, vehicles, student allocations and closure; hostel rooms, occupancy and closure. Capacity is for current active assignments, not reservations.
- Manual monthly payroll records (gross and deductions in paise), approval and paid reference; no actual money transfer or statutory payroll calculation.
- Admin attendance correction with immutable history, platform aggregate counts and loaded-table CSV downloads.
- Additive V3 migration (seven protected tables). See `docs/verification-v03.md` for current verification and remaining scope. `docs/verification.md` is the historical v0.2 report.

## New in 0.2.0
- Responsive web workspace with grouped navigation, light/dark mode, real dashboard metrics, charts, searchable/sortable tables and local pagination (up to 200 server-returned records). Reference dropdowns load authorized records for supported forms.
- Branch and subject registration, weekly timetable with teacher/class overlap protection, library copies/loans/returns, inventory stock movement ledger, basic fee structures, privacy request submission and status tracking. Tenant-wide admin only for operational mutations; parent/teacher timetable and own privacy status are available through the authorized portal.
- Mobile portal tabs and matching colour palette; native builds remain unverified.
- Corrected V1 RLS SQL; V2 table policies and additional negative tests. CI now includes an authenticated Playwright browser smoke test after the live API smoke suite.
- No live payment, subscription billing, production identity, AWS resources, or full commercial module coverage. See `docs/coverage.md` and `docs/verification.md`.

## Android and iOS
Mobile source uses Expo SDK 58; use Android Studio and the supported Android SDK, or macOS/Xcode for iOS. Do not point a physical device at localhost in the API/identity configuration. Use a test HTTPS identity issuer and API reachable by the device, register the `edusphere-mobile` public OIDC client with PKCE and exact `edusphere://oauthredirect` callback, configure audience `edusphere-api`, and set environment variables in `apps/mobile/.env`:

```dotenv
EXPO_PUBLIC_OIDC_ISSUER=https://identity.your-test-domain.example/realms/edusphere
EXPO_PUBLIC_OIDC_CLIENT=edusphere-mobile
EXPO_PUBLIC_API_URL=https://api.your-test-domain.example
```

```sh
cd apps/mobile
npm install
npx expo install --check
npm run typecheck
npm run android # Android development build
# or on macOS:
npm run ios
```
If Expo reports mismatched SDK package patches, use `npx expo install --fix`, review changes, and commit the generated lockfile after CI succeeds. Native folders are generated by Expo prebuild; APK/IPA binaries, signing, app-store submissions and device verification are not included. The mobile workspace now provides role-aware navigation, API-backed lists/forms, and native workflows for attendance, homework, directories, assistant tools, audit, fee billing/accounting, student lifecycle and credentials, question banks/papers, front office, family services, and release governance. It is not yet complete web parity: some web-only secondary tools and file upload/download workflows have no native equivalent, and server-side authorization still determines available actions. Without the optional managed logout configuration, Clear local session removes local access/data but does not terminate the identity-provider session. For Cognito, set `EXPO_PUBLIC_COGNITO_LOGOUT_URL` to the Terraform login base URL plus `/logout` and register the exact `edusphere://oauthredirect` sign-out URL. Test browser logout and reauthentication on each platform.

## Verification
`./scripts/check-local.sh` runs dependency-free Java business checks, Java parser, strict shared TypeScript compilation, Node tests and static configuration checks. It needs javac >=21, tsc, node and Python. `mvn -f backend/pom.xml verify` runs the JUnit suite and full backend compilation with JDK 25. `python3 tests/smoke.py` requires the disposable Compose stack and performs real HTTP and restricted PostgreSQL role checks. CI defines all of these, web build, an authenticated browser smoke test and mobile typecheck. CI has not been run by the author in this environment. See `docs/verification.md` for exact executed results, blockers and residual risk. Do not claim 100% coverage or production readiness.

## Architecture
`backend`: feature packages; explicit JDBC parameter binding and Flyway SQL, transaction-local tenant context and PostgreSQL RLS. `apps/web`: React admin workspace and role-based portal. `apps/mobile`: Expo source. `packages/shared`: API client, paths and amounts. `infra/local`: PostgreSQL role initialization and development identity realm. `tests`: independent tests and live integration suite. `docs/requirements`: original product specification. `docs/coverage.md`: original requirements coverage. `docs/aws-deployment.md`: AWS deployment blueprint, not provisioned IaC.

The prototype uses fixed tenant-level roles and coarse tenant transaction serialization, not the full customizable role hierarchy or Spring Modulith verification. Tenant-wide admin has access to all schools in the tenant. Parent and teacher links are manually assigned by an administrator and are not independently verified. Payment is offline-only and integer INR minor units. Never collect card data. App's privileged runtime role is separate from Flyway owner. No payment gateway, production Cognito, Terraform, or real AWS deployment has been created. All non-executed tests and missing product requirements are release blockers.
