# EduSphere architecture — HLD and LLD

> GitHub-readable text edition of the release handover document dated 29 November 2026. The original Office document has richer formatting; this edition retains extracted text, not the original binary or slide layout.

System architecture
High-level design (HLD) & low-level design (LLD) | Baseline PR #33
Scope: implemented engineering preview and opt-in AWS target. The production topology is a proposed deployment architecture, not an observed live environment.
## High-level architecture

| Layer | Implementation and responsibility |
| --- | --- |
| Presentation | React 19 + TypeScript / Vite web; Expo React Native mobile (Android/iOS). Shared API/path validation and formatting in packages/shared. |
| Identity | Local Keycloak; managed Cognito target. OIDC access tokens, issuer/signature/expiry checks, PKCE clients, configured scopes and membership authorization. |
| Application | Java 25, Spring Boot 4.0.10, REST /api/v1, feature controllers, domain validation, JDBC; transactional tenant context and audit. |
| Data | PostgreSQL 17 and Flyway V1–V20. Runtime edu_app role separate from edu_owner migration role. 75 logical export datasets. |
| External adapters | Razorpay hosted checkout; S3 private document storage + ClamAV; Cognito invitation; SES/SNS notifications. Optional adapters fail closed without config. |
| Infrastructure | Local Docker Compose. AWS Terraform foundation/runtime: VPC, RDS, private ECS/Fargate API, HTTPS ALB, private S3/CDN web, ECR, Cognito, monitoring and migration task. |

Logical request path
Web / Mobile --> OIDC identity provider (sign-in)
      | access token
      v
Spring REST API --> TenantService --> JDBC --> PostgreSQL RLS
      |                    |
      |                    +--> Audit events (same transaction)
      +--> Optional provider adapters (payments, storage, messaging)
Trust boundary: clients are untrusted. Server-side authorization and database policies, not UI visibility, control records. No public database or application task IP in the AWS runtime design.

## Low-level design and security boundaries

| Component | Design contract |
| --- | --- |
| TenantService | Resolve active membership and tenant status, lock tenant row and set transaction-local edu.tenant. Admin operations use tenant-admin check. Operator workflows are separate. |
| SchoolController / CompletionController | Whitelisted resource endpoints, class and linked student predicates, validated inputs, immutable history and audit. Core mutation logic remains. |
| GradingController / GradeRules | Immutable school scheme versions; exact integer ratio comparisons; one assignment per unpublished exam and open year. |
| ReportController | Published results only; linked child checks; paid payroll only; PDF/text/JSON outputs, no-store. Text is accessible alternative; not PDF/UA. |
| BranchAccessController / DirectoryController | Explicit class/staff branch assignment; branch-only grant separate from school-wide grant; role disabled/revoked membership removes delegated directory access. |
| CheckoutController / PaymentMerchants | Merchant-specific credentials via config; pinned account references; HMAC webhook before parsing; matching tenant/kind/payment amount; settlement and replay checks. |
| ProviderRefundController / ErasureController | Independent operator review, tenant-admin execution, bounded ledger / retention checks. No actual refund initiation or deletion. |
| DocumentController / PrivateDocumentStore | Quarantine, scanner, released version; digest verification. Optional signed download 60s; audit issuance. |
| NotificationDeliveryWorker | Durable outbox, opt-in, active membership and verified email/SMS; uncertain send enters REVIEW, no unsafe resend. Push not implemented. |

Database controls
RLS forced on protected tenant tables; transaction-local context fails closed if absent. Composite tenant foreign keys reduce cross-tenant reference risk. Audit, payments and inventory movements preserve history. Tenant-level serialization reduces races but may constrain throughput; validate production workloads.

## Data flows, migrations and operations
Payment and privacy state transitions
Checkout: PENDING -> OPEN -> PAID
                   -> REVIEW (uncertain) / CLOSED (verified unpaid)
Refund: PENDING -> APPROVED -> POSTED (verified provider refund)
                -> REJECTED
Erasure: PENDING -> APPROVED -> RESOLVED (evidence recorded)
                 -> REJECTED; holds block approval/completion

| Migration | New data model |
| --- | --- |
| V17 | grading_schemes; exam_grade_assignments; hostel_fee_charges. |
| V18 | class_branch_assignments; staff_branch_assignments; branch_access_grants. |
| V19 | provider_refund_requests; hosted checkout merchant pin and CLOSED status. |
| V20 | erasure_cases with independent review and evidence. |

Deployment and change control
Build immutable API image and web bundle; run owner-only Flyway migration before deploying the runtime task. Use private networking, managed secrets, TLS, encrypted storage, health probes and monitored rollout. Roll back application task revision only after confirming schema compatibility; never drop data or blindly repair migration history.
Known design boundaries
Directory grants are not full action-level RBAC. Grades do not implement descriptive assessments, full mandatory-mark checks or immutable revision snapshots. Cross-school enrollment, native push, recurring mandates, statutory payroll and production load/security acceptance remain open. Local/sandbox verification is not live provider certification.
Repository references
https://github.com/neeraj009mca/edusphere/blob/develop/docs/release-backlog.md
https://github.com/neeraj009mca/edusphere/blob/develop/infra/aws-foundation/README.md
https://github.com/neeraj009mca/edusphere/blob/develop/docs/aws-runtime.md
https://github.com/neeraj009mca/edusphere/blob/develop/docs/private-documents.md
Verification evidence: https://github.com/neeraj009mca/edusphere/actions/runs/46234409460
