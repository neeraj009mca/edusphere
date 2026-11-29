# EduSphere release presentation

> GitHub-readable text edition of the release handover document dated 29 November 2026. The original Office document has richer formatting; this edition retains extracted text, not the original binary or slide layout.

## Slide 1

RELEASE REVIEW  /  29 NOV 2026

EduSphere

Multi-school SaaS platform

Product walkthrough, architecture & release readiness

Verified integration baseline  •  v0.6.0 engineering preview

Not a production go-live or commercial acceptance certificate.

## Slide 2

RELEASE STATUS

Integration complete. Release gates remain.

Both pull requests merged after successful independent verification.

2

PRs merged

0

Open PRs

0

Files removed

75

Export datasets

Main and develop have identical Git trees.

CI #109 and #111 passed all five jobs; production is not deployed or certified.

## Slide 3

PRODUCT SCOPE

One workspace for school operations

Administrators manage the tenant; teachers, families and students see scoped work.

Academics

Admissions, attendance, timetable, homework, grading, results

Finance

Invoices, offline ledger, configured hosted checkout, reconciliation

Operations

HR, transport, hostel, library, inventory, purchase workflows

Governance

Identity, directory grants, documents, privacy, exports and audit

## Slide 4

ROLE-BASED DEMO

Walk through the application

Demonstrate with synthetic data in a local or approved sandbox tenant.

01  Platform operator

Provision school tenant, assign plan, approve provider/governance cases.

02  School administrator

Create school, class, student and staff; assign members and permissions.

03  Teacher

Mark attendance, publish homework, record feedback for assigned class.

04  Parent / student

View linked data, published report, invoices and notifications; student submits homework.

## Slide 5

ARCHITECTURE

Layered tenant-aware architecture

Spring Boot REST backend with transaction-local PostgreSQL tenant enforcement.

Clients

React / Vite web

Expo mobile

Shared TypeScript

Application

OIDC access token

Java 25 / Spring Boot

TenantService + JDBC

Data

PostgreSQL 17

Flyway V1–V20

Forced tenant RLS

→

→

Optional adapters: Cognito  •  Razorpay  •  S3 + ClamAV  •  SES / SNS

Provider credentials and production infrastructure are external prerequisites.

## Slide 6

SECURITY & CONTROLS

Protect tenant records and financial history

Server-side access checks remain authoritative; UI visibility is not security.

Tenant isolation

Active membership, tenant lock, transaction-scoped RLS and composite tenant keys.

Payment integrity

Merchant-scoped secrets, signed webhook, provider matching and replay controls.

Document security

Quarantine, scan, released version, digest verification; opt-in 60-second link.

Independent review

Refund reconciliation and erasure outcome review; retention holds block completion.

## Slide 7

DEPLOYMENT

Local is verified; AWS is an opt-in target

Local Compose uses disposable data. Cloud deployment requires separate approval.

Local developer workflow

Docker Compose: PostgreSQL + Keycloak + API

Web: npm ci / npm run dev

Smoke: python3 tests/smoke.py

Mobile: Expo typecheck / bundles

AWS sandbox architecture

Private VPC / RDS / ECS Fargate

HTTPS ALB / private S3 + CDN

Owner-only migration task / Secrets Manager

OIDC CI deployment / monitoring

Terraform validate passed. No cloud plan/apply, live endpoint or production smoke test was confirmed.

## Slide 8

QUALITY EVIDENCE

Regression and reliability verification

Run #109 and main-promotion run #111: all five jobs succeeded.

Backend

Maven verify, Compose startup, real API smoke tests, concurrency and tenant isolation

Clients

Web build and authenticated browser tests; mobile typecheck and Android/iOS JS bundles

Data and infrastructure

Disposable PostgreSQL backup/restore; Terraform init/validate; deploy script syntax

Dependency audits

Locked web and mobile dependency graphs; no claim of complete security certification

## Slide 9

OPEN COMMERCIAL GATES

Remaining work before production acceptance

Zero open PRs does not mean zero open requirements.

Product completeness

Recurring mandates and taxes; full authorization; cross-school enrollment and report revisions; push.

Managed providers

Live Cognito, Razorpay, S3/scanner, email/SMS and device verification.

Operations & compliance

Statutory payroll, privacy retention/erasure, restore drill, security audit and representative load.

Go-live approval

Approved AWS plan/deployment, production pipeline, UAT, requirement traceability and store releases.

## Slide 10

DECISION & HANDOVER

Approve sandbox acceptance, not production yet

Use the accompanying user guide, architecture and deployment runbook to run the next stage.

01  Establish sandbox

Approve account, cost, state, network, identity, secrets and data policies.

02  Validate product

Run provider and device acceptance, close functional gaps, trace requirements.

03  Authorize production

Review security/privacy, backup recovery and UAT; approve pipeline and rollout.

Evidence: github.com/neeraj009mca/edusphere/pull/33  •  /pull/34  •  CI runs #109 and #111
