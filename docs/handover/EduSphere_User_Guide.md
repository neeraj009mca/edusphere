# EduSphere user guide

> GitHub-readable text edition of the release handover document dated 29 November 2026. The original Office document has richer formatting; this edition retains extracted text, not the original binary or slide layout.

User guide
Role-based workflows | EduSphere 0.6.0 engineering preview
Audience: platform operators, school administrators, teachers, parents and students. This guide describes implemented behavior through PR #33. It is suitable for synthetic demonstrations and approved sandbox use, not a commercial go-live authorization.
## Sign in and choose a workspace
1. Open the configured web address. For a local demo use http://localhost:5173/ (not 127.0.0.1).
2. Sign in using the approved identity provider. Local development uses Keycloak; managed deployments use a configured Cognito pool.
3. Choose an active tenant membership. The application shows the functions permitted by the role. Sign out when leaving a shared device.
4. If a session expires, sign in again. Changing tenants or signing out clears visible portal data; managed logout requires configured provider callbacks.

| Role | Typical access |
| --- | --- |
| Platform operator | Provision tenants, assign subscription plans, review merchant/erasure cases, approved aggregate diagnostics. |
| School administrator | Tenant-wide schools, students, learning, fees, staffing, operations, privacy and release controls. |
| Teacher | Assigned classes, attendance, homework, feedback and explicitly delegated directory access. |
| Parent / student | Linked students only; attendance, published results, homework, invoices, notifications and own privacy cases. Student may submit homework. |

Demo setup order
Operator creates tenant → administrator creates school → class → student/staff → membership → class or student link → module activity. Copy record IDs from the relevant lists; many release tools require an ID. Use a unique reference for every financial or import transaction.

## School administration and academics

| Workflow | How to complete it |
| --- | --- |
| Organization | Create school, branches, academic years, class and subjects. Add staff and assign teachers to classes. Create or clear class/staff branch assignments in Release controls. |
| Student admission | Create an admission application; review and accept into the selected class. Confirm enrollment and student number. Rejected/withdrawn applications do not enroll. Same-school class transitions retain history. |
| Import | Preview student/staff TSV (code, tab, name; no header; up to 500). Copy digest; commit identical reference and content. Student imports require class. |
| Attendance | Select student and date. Save PRESENT, ABSENT, LATE or EXCUSED. Use approved correction workflow for an existing record. Period attendance is separate. |
| Exams and grading | Create exam with maximum marks. In Release controls create scheme code/version and thresholds, e.g. 0:F,50:C,75:B,90:A. Assign once before publishing; same school only. Enter marks and publish. |
| Reports | Release controls → enter student ID and academic year label → PDF or accessible text. Only published results appear. Mobile Results allows linked students to view readable reports. |
| Homework | Create task for assigned class, set due date and instructions. Students submit text; teacher reviews once. In mobile, teacher can publish and record feedback. |
| Year closure | Close an ended academic year from Release controls. Supported records become read-only. Do not use closure as a substitute for approved historical corrections. |

Data access
Administrators grant directory read roles to active teachers by school or explicit branch assignment. These grants do not confer general admin privileges. Deactivation revokes delegated grants. Teachers cannot access unassigned classes through the ordinary class-authorized workflows.

## Finance and school operations

| Module | User action and outcome |
| --- | --- |
| Fees | Create fee structures and invoices. Record actual offline payments with a unique reference; amounts are integer paise (₹100 = 10000). Do not enter an offline payment while an online checkout is unresolved. |
| Online checkout | Guardian or student selects a linked invoice; open hosted Razorpay checkout when merchant is configured and approved. Browser success is not proof of payment; wait for verified settlement. |
| Reconciliation | Admin enters checkout ID and provider link ID in Release controls. Verify provider result. For an externally processed refund, submit exact refund ID, amount and evidence; separate operator reviews; admin reconciles. No transfer is initiated. |
| Subscription | Operator creates plan versions and billing periods. Admin opens configured checkout. Operator allocates verified receipts; billing status is calculated, not automatic suspension or debit. |
| HR / payroll | Create staff leave record and review decision. Enter monthly gross/deductions; approve then record actual paid reference. Download PDF or readable payslip. No statutory calculation. |
| Transport / hostel | Create routes, stops, vehicles and rooms. Assign drivers/stops, reserve or allocate room, close allocation. Invoice monthly approved hostel amount with allocation ID, month start, due date, reference and reason. |
| Library / inventory | Register copies, loan/return/renew/reserve; assess eligible overdue fine and record verified payment or waiver. Create suppliers/orders; approve and receive once to update stock. |

Financial safeguards
Never enter card details, provider secrets or personal evidence into free text. Do not retry an uncertain checkout or refund blindly; reconcile its existing provider reference first.

## Documents, privacy and mobile
Documents
1. Administrator opens Release controls, selects a student ID and PDF (up to 2 MiB), then uploads. Scanner must be configured and pass the file.
2. List documents and download with the authorized document ID. S3 mode can optionally issue a version-pinned 60-second link; anyone with the URL can use it until expiry. Do not share or store it.
Privacy and governance
1. Submit an access, correction, erasure or grievance request using the portal. View only your own cases.
2. Administrator reviews the case. For erasure, set IN_REVIEW, propose RETAINED or EXTERNAL_ERASURE_VERIFIED with an opaque evidence reference, and request independent platform review.
3. After approval and confirmation that no retention hold exists, record verified completion evidence. The workflow resolves a request; it does not delete data or backups.
4. For tenant export, open Release controls and the dataset catalog. Export pages using the provided continuation mechanism. Document bytes are downloaded separately. Export is not a point-in-time backup.
Mobile and troubleshooting

| Symptom | Action |
| --- | --- |
| Forbidden / 403 | Check tenant, membership, class/student link and branch assignment. Do not bypass permission checks. |
| Conflict / 409 | Review existing record or closed-year restriction before retrying. |
| Service unavailable / 503 | Optional provider or scanner is disabled/unconfigured; ask environment administrator. |
| Mobile write uncertain | Refresh and inspect saved homework/feedback before retry. Do not automatically replay an uncertain non-idempotent publication. |
| Session expired | Sign in again; confirm provider logout when using a shared device. |

Repository references
https://github.com/neeraj009mca/edusphere/blob/develop/README.md
https://github.com/neeraj009mca/edusphere/blob/develop/docs/grading-accessible-reports-hostel-fees.md
https://github.com/neeraj009mca/edusphere/blob/develop/docs/billing-controls.md
https://github.com/neeraj009mca/edusphere/blob/develop/docs/erasure-review.md
Verification evidence: https://github.com/neeraj009mca/edusphere/actions/runs/46234409460
