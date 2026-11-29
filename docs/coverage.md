# Original FRD coverage — source status, not runtime verification

No original requirement has been certified fully accepted. All 12 original NFRs remain unverified. Updated for 0.6.0; status refers to source, not verified runtime.

| Requirement | Source status and remaining scope |
|---|---|
| TEN-01 | Partial / source: Operator provisioning only; no verified self-registration |
| TEN-02 | Partial / source: Atomic DB provisioning; no IdP retry |
| TEN-03 | Partial / source: Trial/active/suspended only |
| TEN-04 | Partial / source: Membership listing and tenant selection |
| IAM-01 | Partial / source: JWT/OIDC and Cognito access-token validation mode; MFA and recovery configured in managed identity IaC, not live tested |
| IAM-02 | Partial / source: Direct membership activation/deactivation; no invitations |
| IAM-03 | Partial / source: Fixed tenant roles; no custom scope |
| IAM-04 | Partial / source: API and RLS checks; no file/export flows; runtime tests pending |
| ORG-01 | Partial / source: Schools, classes and branch registration; branch allocation and scoped permissions pending |
| SUB-01 | Partial / source: Immutable global plan versions and manual operator assignment history, active enrollment limit enforced; feature entitlements, renewal and billing pending |
| SUB-02 | Partial / source: Trial/active/suspended and student limit; immutable plan-version assignment, no billing or grace policy |
| AUD-01 | Partial / source: Append-only mutation events; incomplete audit coverage |
| IAM-05 | Partial / source: tenant administrator approval, 5–60 minute grant, revocation and operator-only aggregate diagnostics with audit. No arbitrary record access; live expiry test pending. |
| ORG-02 | Partial / source: School display name and accent, selectable web brand (display only); locale/timezone/currency settings and native branding pending |
| SUB-03 | Partial / source: one-time hosted subscription payment, verified webhook, plan limit assignment and receipt; recurring mandates, period expiry, tax invoices and reconciliation workflow pending. |
| ACD-01 | Partial / source: Class labels plus non-overlapping dated academic-year records; classes not linked to year ID and year closure pending |
| ACD-02 | Partial / source: Teacher-class links, school subject registration; dated subject/class assignments pending |
| ACD-03 | Partial / source: ended year closure, SQL triggers for classes, exams, marks, homework, submissions, timetable and attendance; other historic records and approved correction workflow pending. |
| STU-01 | Partial / source: Minimal student profile and unique admission number |
| STU-02 | Partial / source: Student/staff TSV batch preview, row validation, capacity, atomic commit and idempotent retry; no file upload, all-row syntax error reporting or persistent preview approval |
| STU-03 | Partial / source: Immediate same-school class changes with append-only old/new history; full enrollment intervals, cross-school transfer, withdrawals and future scheduling pending |
| STU-04 | Partial / source: Manual child links and membership revocation; no verification/custody |
| STU-05 | Partial / source: PDF multipart upload, fail-closed ClamAV scan, tenant admin-only storage/list/download and audit. Private PostgreSQL storage, not S3; signed URLs, per-guardian permissions, quarantine, rescan and retention pending. |
| STF-01 | Partial / source: Staff profiles; no employment lifecycle |
| ATT-01 | Partial / source: Daily student attendance, teacher scope and retry protection; no session roster |
| ATT-02 | Partial / source: Immediate admin correction with reason and immutable old/new history; request/approval workflow pending |
| ATT-03 | Partial / source: Linked daily/period records and in-app notice for new absence, not corrections; external delivery pending |
| TT-01 | Partial / source: Weekly entries, class/teacher conflict checks, portal timetable; editing, substitutions, academic-year versioning pending |
| FIN-01 | Partial / source: Class fee structures; discounts, components, billing schedule and generation pending |
| FIN-02 | Partial / source: Simple invoice reference and amount; no line items |
| FIN-03 | Partial / source: Offline invoice payment and retry protection; manual refund ledger; no receipt PDF/allocation ledger |
| FIN-04 | Partial / source: configured single school merchant hosted fee checkout, parent/student relationship validation, HMAC webhook verification, amount/currency/link matching, idempotent settlement and exception flag. Multi-merchant onboarding, provider refund and reconciliation operations and sandbox acceptance pending. |
| FIN-05 | Partial / source: External offline refund record with bounded refundable balance, preserved original payment, retry safety and invoice adjustment; provider settlement, approval and reconciliation pending |
| EXM-01 | Partial / source: Exam maxima and class; no subject or versioned grading rules |
| EXM-02 | Partial / source: Marks entry and range checks; published lock |
| EXM-03 | Partial / source: Publish results; published-results PDF now available in source; report versioning, grading and native integration pending |
| HW-01 | Partial / source: Immediate homework publication; no drafts/materials |
| COM-01 | Partial / source: Tenant-wide announcements only |
| COM-02 | Partial / source: Recipient-scoped in-app notices for new absences, announcements, feedback, read state; push/email/SMS, preferences and delivery retries pending |
| POR-01 | Partial / source: Linked portal data on web/mobile source including submission feedback, notifications and period attendance; no device verification |
| POR-02 | Partial / source: Own published records, homework submission, feedback, notifications and class timetable |
| POR-03 | Partial / source: Assigned roster, attendance including period, timetable and feedback; homework authoring web only, native feedback action pending |
| REP-01 | Partial / source: Dashboard and CSV export of authorized loaded filtered rows; server export jobs, scope delegation, expiry and download auditing pending |
| REP-02 | Partial / source: Operator-only aggregate tenant counts and capacity; commercial plan/revenue metrics pending |
| PRV-01 | Partial / source: Admin-recorded processing purpose, notice, basis, verification evidence and consent withdrawal audit; identity verification and purpose-specific fulfillment pending |
| PRV-02 | Partial / source: Own access/correction/erasure/grievance request intake and status tracking; request fulfillment, verification, SLAs and policy review pending |
| PRV-03 | Partial / source: authorized bounded core JSON export, two-party closure request and suspension, block ordinary reactivation. Full export, retention, hold/release, verified erasure, backup disposal pending. |
| LIB-01 | Partial / source: Copy registration, loan and return, unique open loan, school boundaries; fines, renewals, reservations pending |
| TRN-01 | Partial / source: Routes, vehicles, ordered stops, active student allocation, capacity and close workflow; driver/stop allocation, scheduled capacity, billing and permissions pending |
| HW-02 | Partial / source: Student-only text submissions, linked guardian access, assigned teacher feedback and mobile submission; files/scanning, rubrics, resubmission pending |
| ATT-04 | Partial / source: Period-wise records separate from daily attendance, teacher scope and retry safety; leave approval and timetable period validation pending |
| HR-01 | Partial / source: Manual payroll records, net calculation, approval and paid tracking; leave, statutory calculations, paid-record PDF payslips now available in source; scoped HR role pending |
| INV-01 | Partial / source: Item registration, positive/negative stock ledger with bounds; purchase orders, suppliers and reporting pending |
| HST-01 | Partial / source: Rooms, active allocation, capacity and close workflow; bed-level bookings, fees, warden permissions pending |
