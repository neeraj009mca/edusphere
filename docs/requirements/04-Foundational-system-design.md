# EduSphere | Foundational system design (HLD + initial LLD)
**Version 1.0 • 28 November 2026 • Proposed engineering baseline**

## 1. Architecture and boundaries
Java 25, Spring Boot 4.x (stable patch and compatible BOM selected in R0), Spring Modulith, Spring Security, Maven, Flyway, JPA for transactional aggregates and JdbcClient/JdbcTemplate for controlled SQL projections. PostgreSQL managed by RDS, supported major version pinned in R0. React + TypeScript + Vite web, React Native + Expo mobile (validate native modules and app store requirements); generated TypeScript client from pinned OpenAPI contract. Use a modular monolith and a separately scalable background worker built from the same codebase. No Kafka, Kubernetes or Redis initially unless load or reliability evidence justifies them.

```mermaid
flowchart TD
 W[React web] --> C[CloudFront / WAF]
 M[Android and iOS] --> C
 W --> I[OIDC identity provider]
 M --> I
 C --> S[S3 static web origin]
 C --> L[Application Load Balancer]
 L --> A[ECS Fargate API tasks]
 A --> I
 A --> D[(RDS PostgreSQL Multi-AZ)]
 A --> F[Private S3 documents]
 A --> O[(Transactional outbox)]
 O --> Q[SQS and DLQ]
 Q --> B[ECS worker tasks]
 B --> D
 B --> F
 B --> N[Email / SMS / mobile push]
 P[Payment provider] --> L
 A --> X[CloudWatch logs and metrics]
 B --> X
```
Outbox is a table in PostgreSQL, not a separate data store. A relay publishes committed rows with at-least-once delivery. Workers deduplicate event IDs and validate tenant context; no personal data in event payloads beyond required opaque identifiers. Payment webhook endpoint authenticates provider signature, not an end-user JWT. Queue workers use distinct least-privilege roles. Static web is served through private S3 origin access control; API paths disable CDN caching for personalized responses.

## 2. Domain boundaries and ownership
| Module | Owns | Public contracts / dependencies |
|---|---|---|
| platform | registration, provision jobs, tenant lifecycle | identity, organization, subscription through public commands |
| tenancy | tenant context, scope validation | membership and tenant lifecycle query |
| identity | global user mapping, memberships, permissions | public authorization query; IdP adapter |
| organization | schools, branches, settings | scope query |
| subscription | plan versions, entitlements, SaaS invoices | billing provider adapter; entitlement query |
| academic | years, terms, class, section, subject, teaching assignments | organization query |
| student | profiles, guardians, enrollment history | academic and identity queries |
| staff | employment and staff profiles | organization and identity queries |
| attendance | daily sessions, records, corrections | student roster and academic assignment queries |
| timetable | schedule versions, slots, conflicts | academic and organization queries |
| finance | fee rules, student invoices, payments, allocation, refunds | student enrollment query; provider adapter |
| examination | exam definitions, grades, marks, report snapshots | student and academic queries |
| learning | homework and attachments | academic assignments, documents |
| communication | audience selection, delivery, preferences | authorized recipient queries and domain events |
| documents | upload, scan, metadata, access grants | originating module resource access check |
| reporting | scoped read projections, export jobs | published module query contracts/events |
| privacy | notices, processing basis, rights and closure requests | authorized module commands |
| audit | immutable audit stream and query | append-only contract |

Enforce acyclic dependencies and public module interfaces with Spring Modulith verification. A module may not reach another module's internal repository. Cross-domain consistent operations use orchestration in an application service; asynchronous effects use outbox. Keep common code small (IDs, clock, error model, pagination). No shared mutable business entities.

## 3. Tenant isolation and authorization
- Tenant is subscribing organization; users may have multiple memberships. Identity key is immutable (issuer, subject), not email. Roles are scoped to tenant/school/branch, with resource conditions (teacher assignment, student self, verified guardian link). A platform user is not automatically a tenant member.
- API tenant path is a selector, not evidence of authorization. Authenticate, resolve membership from trusted database, check tenant state/entitlements, validate school/branch scope, permission and resource relationship. Avoid relying solely on roles in long-lived tokens. Revoke membership on next protected request. Return consistent 404 for out-of-scope resource lookup where appropriate, 403 for denied operation, without leaking resource existence.
- Control plane global identity/tenant directory is narrowly permissioned; authorize membership lookup before tenant transaction with a restricted directory interface. Tenant business tables use explicit tenant_id and composite FKs. Use dedicated migration/table owner, app role without SUPERUSER/BYPASSRLS/ownership, and separate control-plane and tenant data access paths. No blanket cross-tenant support SQL. Platform analytics use minimal aggregate projections.
- RLS is defense in depth against missing tenant filters, not a substitute for preventing SQL injection or malicious privileged access. A custom session setting can be changed by the connected role; parameterize queries and protect application credentials. Always set validated context as first statement on the same connection and transaction as business queries, including read-only and worker transactions. Never use session-scoped tenant state. Disable open-session-in-view; do not perform tenant DB work outside this boundary. Nested/new transactions must set context independently. Test pooled connection reuse, rollback and async execution.

Illustrative migration (not executed):
```sql
CREATE TABLE school (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenant(id),
  code text NOT NULL,
  name text NOT NULL,
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, code)
);
CREATE TABLE student (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  school_id uuid NOT NULL,
  admission_number text NOT NULL,
  display_name text NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, id),
  UNIQUE (tenant_id, school_id, id),
  UNIQUE (tenant_id, school_id, admission_number),
  FOREIGN KEY (tenant_id, school_id) REFERENCES school(tenant_id, id)
);
ALTER TABLE student ENABLE ROW LEVEL SECURITY;
ALTER TABLE student FORCE ROW LEVEL SECURITY;
CREATE POLICY student_isolation ON student TO edusphere_app
USING (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid)
WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id', true), '')::uuid);
-- In an authorized transaction, parameterize this statement:
-- SELECT set_config('app.tenant_id', :validatedTenantId, true);
```
Apply equivalent policies to school and all tenant tables, and test both read and write checks. `edusphere_app` and `tenant` must be created separately by migrations; example omits GRANTs intentionally. Missing context returns no rows; invalid context fails. Enforce school/branch scope at service/query layer as well. Constraints must ensure references cannot cross tenant, school or branch when required. For example enrollment references student and section through (tenant_id, school_id, id), with branch-specific constraints as appropriate.

```mermaid
sequenceDiagram
 participant C as Client
 participant A as API security
 participant M as Membership directory
 participant S as Domain service
 participant D as PostgreSQL
 C->>A: Request + token + tenant selector
 A->>M: Validate current identity and membership
 M-->>A: Allowed scopes and effective permissions
 A->>S: Validated tenant and authorized operation
 S->>D: BEGIN; set_config(tenant, true)
 S->>D: Scoped query or command + RLS
 D-->>S: Authorized rows only
 S->>D: Commit business change + audit/outbox
 S-->>C: Authorized response
```

## 4. Identity and client security
Propose Amazon Cognito managed OIDC (instead of operating Keycloak); confirm pricing, migration/portability, MFA UX and required federation in R0. Use separate user pools per environment, distinct app clients for web/mobile, stricter platform administration, MFA for privileged users. Browser uses same-origin backend-for-frontend session with Secure/HttpOnly/SameSite cookie, CSRF protection and encrypted server-side token/session storage; session revocation enforced. Mobile uses system browser authorization code + PKCE, secure Keychain/Keystore storage for refresh tokens, not plaintext storage. Validate issuer, signature, expiry, token_use and client_id/audience as applicable to the IdP's access-token format. No implicit grants. Rate-limit auth and registration; avoid account enumeration. Sensitive actions may require step-up auth. CORS allowlist; no wildcard credentialed origins. Authorization check is server-side on every operation. Do not ship secrets in mobile/web bundles.

## 5. Core database model
| Entity | Important keys / invariants |
|---|---|
| tenant | id, unique slug, lifecycle status |
| school / branch | tenant-scoped code; branch references tenant/school |
| user | unique issuer + subject |
| membership | tenant + user unique; active state |
| role / permission / assignment | role definitions scoped; assignment references member and valid organization scope |
| plan_version / subscription | immutable terms; one effective subscription interval; state transitions audited |
| academic_year / term | school/branch scope, start/end; closed status |
| class / section / subject | year and school scope; configurable grade labels |
| teacher_assignment | employee + section + subject + date range |
| student / guardian / student_guardian | admission ID unique in school; verified relationship, validity and access flags |
| enrollment | student + section + dates; one applicable active enrollment, history preserved |
| attendance_session / record / correction | unique section/day/session type; unique session + enrollment; approved changes append history |
| fee_structure / fee_component | versioned amounts and currency |
| student_invoice / line | immutable issued financial terms; unique generation key |
| payment / allocation / refund | provider reference unique within merchant; positive monetary amounts; append-only adjustments |
| exam / exam_subject / marks / report_card | unique student enrollment + exam subject; published version immutable |
| timetable / entry | published version and overlap check by teacher/section/room |
| document | random object key, owner type/id, checksum, scan state |
| audit_event / outbox_event / inbox_event | append-only audit, event ID and delivery/dedupe state |
| privacy_request / processing_record | scoped subject, purpose, notice, approval, legal hold |

```mermaid
erDiagram
 TENANT ||--o{ SCHOOL : owns
 SCHOOL ||--o{ BRANCH : contains
 TENANT ||--o{ MEMBERSHIP : grants
 USER ||--o{ MEMBERSHIP : holds
 TENANT ||--o{ SUBSCRIPTION : purchases
 SCHOOL ||--o{ ACADEMIC_YEAR : defines
 SCHOOL ||--o{ STUDENT : admits
 ACADEMIC_YEAR ||--o{ SECTION : includes
 STUDENT ||--o{ ENROLLMENT : has
 SECTION ||--o{ ENROLLMENT : groups
 STUDENT ||--o{ STUDENT_GUARDIAN : links
 GUARDIAN ||--o{ STUDENT_GUARDIAN : linked
 ATTENDANCE_SESSION ||--o{ ATTENDANCE_RECORD : includes
 ENROLLMENT ||--o{ ATTENDANCE_RECORD : receives
 STUDENT ||--o{ STUDENT_INVOICE : owes
 STUDENT_INVOICE ||--o{ ALLOCATION : receives
 PAYMENT ||--o{ ALLOCATION : funds
 EXAM_SUBJECT ||--o{ MARK : contains
 ENROLLMENT ||--o{ MARK : receives
```
Use UUID keys, tenant-leading composite indexes for common filters, optimistic locking (`version`) for mutable aggregates, UTC instants and school-local dates for attendance, decimal or integer minor units for money (never float; currency and rounding policy explicit). Transaction locks/unique or exclusion constraints enforce financial, enrollment and schedule invariants under concurrency. Archive, not delete, academic history by ordinary operations; lawful disposal is separate. Avoid storing secrets or unnecessary PII in audit or event rows.

## 6. API conventions and examples
Base `/api/v1`; endpoint paths in FRD are relative. Platform endpoints separated from `/t/{tenantId}/...`. Tenant ID is checked against membership; school/branch IDs checked against scopes. JSON, ISO-8601 date/time, UUIDs, OpenAPI generated clients. Use RFC 9457 problem details with stable error code, correlation ID and safe field validation errors; never leak SQL/stack traces. GET pagination with bounded size and deterministic sort; cursor for large scans. `Idempotency-Key` for retryable commands bound to tenant, actor, operation and request hash; conflicting payload returns 409. Use If-Match or version on editable records; stale version returns 409/412 as contract specifies. Async import/export returns 202 with job ID; access checked on job and result retrieval.

Example create student: `POST /api/v1/t/{tenantId}/students`
```json
{"schoolId":"e08b98f1-f108-4511-a4b7-cc5e6d098c84","admissionNumber":"2027-001","displayName":"Sample Student"}
```
Response 201 with generated `id`, `version` and Location header; example only, schema and validation to be finalized. Reject unknown privileged fields such as tenant override, roles, paid status. Payment webhook verifies raw signed body, merchant account, order, amount and currency; stores deduped event and processes in transaction. Reconciliation handles out-of-order events. Financial posting and audit/outbox atomic; no payment status from browser redirect alone.

## 7. AWS deployment topology
Initial primary region Mumbai (ap-south-1) proposed; confirm service support, privacy and costs. Separate production and non-production AWS accounts. VPC across two AZs; public ALB where needed, private ECS task subnets and private RDS. Internet egress controlled; VPC endpoints where beneficial. CloudFront, Route 53, ACM and WAF; private S3 static/doc buckets, block public access, KMS encryption, separate quarantine and released prefixes/buckets. RDS Multi-AZ in production, PITR and approved cross-region backup only after residency assessment. ECS Fargate API tasks >=2 across AZs, autoscaling by measured CPU/latency/request load; separate worker scaling by queue age. ECR image registry, Secrets Manager, IAM task roles, SQS + DLQ, SES for email; SMS/push adapters subject to India DLT and provider/app-store review. CloudWatch, alarms, budget alerts, CloudTrail. Do not put PII in logs, metric labels, URLs or mobile push messages. Secure signed document downloads after scope authorization (short TTL; issued URLs may remain valid until expiry). Scan uploads and restrict content type/size before publishing.

IaC using Terraform with encrypted remote state and locking, reviewed changes, separate environments. CI via GitHub Actions OIDC to AWS (no long-lived access keys). Build/test, dependency and secret scanning, SBOM, image scan, migration rehearsal, deployment to staging, approval, rolling/blue-green production rollout. Expand-contract DB migrations; rollback app only if schema compatible; destructive changes separately approved. Use least privilege, private backups and restore rehearsals.

## 8. Monorepo and initial implementation
```text
edusphere/
  backend/                 # Maven Java 25 Spring Boot modular app
    src/main/java/com/edusphere/{platform,tenancy,identity,organization,...}
    src/main/resources/db/migration/
    src/test/
  apps/web/                # React + TypeScript
  apps/mobile/             # React Native + Expo, Android/iOS
  packages/api-client/     # generated from OpenAPI
  packages/shared/         # types, validation and localization
  contracts/openapi/
  infrastructure/terraform/{modules,environments}/
  docs/{requirements,architecture,adr,runbooks}/
  compose.yaml
  .github/workflows/
```
Each domain exposes a public facade; internal application/domain/infrastructure packages. R0 tasks: repo and dependency pinning; local PostgreSQL container and local OIDC test environment; Flyway control-plane schema and runtime role; authentication and membership; tenant provisioning with failure recovery; RLS and scoped role assignment; plan version/entitlement enforcement; school/branch CRUD; audit; web login/tenant switch; CI and staging. First integration milestone: create tenants A and B, invite admins, create schools, prove A cannot access B, deactivate A membership and prove denial, retry onboarding safely.

## 9. Quality gates
JUnit + Mockito unit tests, Testcontainers real PostgreSQL using production-equivalent restricted role, Spring Modulith architecture tests, contract tests, web Playwright, mobile end-to-end tests on Android/iOS, payment sandbox, load and restore tests. Test every authorization operation in allowed/denied combinations, cross-tenant ID tampering, role escalation, connection reuse and missing context, stale memberships, document and export leak, duplicated/reordered webhooks, concurrent allocations, timezone boundaries and academic-year transitions. No release with critical/high unresolved security risks; owner-approved exceptions for lesser risks. No hardcoded claims that line coverage guarantees security.

Initial NFR acceptance and tracking are in 02-FRD and 05-Traceability.csv. R0 produces runnable code; this design document itself is not a working application.
