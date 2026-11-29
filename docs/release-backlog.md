# Outstanding commercial release backlog

Status: OPEN unless otherwise stated. Source code is an engineering baseline. GitHub issues ES-001 through ES-014 are tracked in the repository. Review and CI evidence are recorded on their pull requests. The entries below are intended for individual PRs and traceable acceptance evidence.

| ID | Scope | Acceptance gate |
|---|---|---|
| ES-001 | Build and local launch | Java 25 Maven verify, fresh Flyway migrations, two-tenant API tests, web build and authenticated browser tests all green; no unreviewed migration repair. |
| ES-002 | Managed identity | Cognito invitation, recovery, MFA and subject mapping; test browser logout, native logout and sign-in on both devices; access-token expiry/revocation limitations documented. |
| ES-003 | Custom authorization | Roles and permission scopes per school/branch, no privilege escalation or cross-tenant access; negative tests for every action and resource scope. |
| ES-004 | Payment onboarding | Per-tenant merchant configuration and verified ownership, sandbox checkout, signatures, duplicate and out-of-order events, reconciliation and provider refunds. |
| ES-005 | Recurring SaaS billing | Authorized mandates, renewal/expiry/grace transitions, tax invoices, failure recovery, idempotent events and sandbox verification. |
| ES-006 | Document storage | S3 quarantine, scanning, private release and access controls, tenant-specific object paths, retention, scanner-failure tests and signed access expiry. |
| ES-007 | Messaging | Email, SMS and push adapters, consent/preferences, durable queue, retries, delivery status, opt-out and provider tests. |
| ES-008 | Academics | Admissions, transfers and historical enrollment, grading rules, closure checks and authorized corrections; published accessible report cards and mobile downloads. |
| ES-009 | HR and operations | Leave, legally reviewed payroll, accessible payslips, driver/stop allocation, hostel reservations and billing, suppliers and purchasing, library fines/renewals/reservations. |
| ES-010 | Privacy | Complete scoped export, retention/holds, approved erasure, backup lifecycle and legal review; no automated destruction of required records. |
| ES-011 | Web and mobile | Server-side filtering and pagination, accessibility, complete role-appropriate screens and native builds, real-device tests and store submission. |
| ES-012 | AWS deployment | Complete IaC with remote state, CI OIDC, ECS, ALB, HTTPS, web CDN, migrations, scanner, secrets, logs/metrics, alarms and documented costs; validate, plan and deploy to approved sandbox. |
| ES-013 | Reliability and security | Load tests against agreed workload, independent security/privacy review, dependency and container scans, backup and restore, tenant isolation under concurrency. |
| ES-014 | Commercial acceptance | 54 functional and 12 non-functional requirements traced to passing evidence; UAT, defect triage, operational runbooks and authorized production approval. |

Managed logout source is added in the GitHub import update, with 12 passing new URL tests. Actual browser/device/provider acceptance remains ES-002. None of these release gates should be marked complete based on source-level coverage alone. Use `docs/requirements/05-Traceability.csv` and `docs/release-gates-v06.md` alongside this backlog.

## Commercial extension increments
School engagement V22 implements school calendar, student leave approval, class-scoped parent-teacher appointments and a read-only student overview. See [school engagement](school-engagement.md). Remaining commercial work includes white-label logo/domains, feature entitlements, role dashboards, student profile extensions and data import, fee automation, certificates, admission CRM, accounting, timetable automation, native apps/notifications, front office, GPS/device integrations, SaaS billing and optional AI. Provider credentials, legal review, deployment and verified commercial acceptance are separate gates. No issue closure is implied.

V23 adds administrator-reviewed monthly fee billing with roster digest, immutable run history, atomic invoice generation and exact replay. See [monthly fee billing](monthly-fee-billing.md). Scheduled generation, concession/discount policies, installment schedules and tax receipts remain outstanding.

V24 adds administrative visitor check-in/check-out, admission inquiries, follow-up history and atomic conversion to the existing application workflow. See [front office](front-office.md). Public inquiry forms, messaging, gate passes and receptionist-specific permissions remain outstanding.

## Enterprise audit explorer (V25)

The administrator Audit page now searches the full tenant history by exact actor,
exact action, target UUID, and inclusive UTC dates. Results are newest first, up to
100 events per API request (25 in the web screen). A `through` ID boundary and
exclusive `before` cursor keep new events out of an existing navigation session.
Refresh starts a new session. IDs are decimal strings to preserve PostgreSQL bigint
precision in browsers. Previous/Next retain filters and the same boundary.

`GET /api/v1/t/{tenant}/audit-search` requires an active ADMIN membership on every
request. Queries include tenant predicates and execute inside existing RLS context.
V25 adds tenant-prefixed search indexes. The legacy audit API remains compatible.
CSV export contains only the displayed page and uses existing formula escaping.
Dates describe stored event timestamps; this is an event-boundary view, not a
repeatable-read snapshot across requests. Existing retention/erasure can change
historical rows. This increment does not complete custom action-level RBAC,
production performance acceptance, or the other commercial release gates.
