# EduSphere feature roadmap
Source assessment against 0.6.x; no item is commercially accepted until its end-to-end, security and deployment gates pass. P0 = platform/operational prerequisite; P1 = core ERP expansion; P2 = integrations and advanced optimization. Proposed sequence, not delivery dates.

| ID | Feature | Priority | Existing baseline / next deliverable |
|---|---|---|---|
| ST-01 | Online admission portal | P1 | Internal application and CRM exist; public form with scoped invitation, abuse prevention, consent and applicant status |
| ST-02 | Student promotion and graduation automation | P1 | Reviewed batch promotion in V27; graduation/withdrawal, enrollment intervals, outstanding obligation checks and alumni transition remain |
| ST-03 | Transfer and migration certificates | P1 | V28 bonafide certificates and student identity credentials with immutable snapshots, expiry and authorized verification; transfer/migration certificate issuance remains |
| ST-04 | Digital student identity cards | P1 | V28 printable student identity credential, expiry, revocation and authenticated status verification; photo/design templates and QR verification remain |
| ST-05 | Student document verification | P1 | V27 administrator evidence/review history; independent verification and access review remain |
| ST-06 | Alumni management | P2 | Opt-in alumni directory, preferences, consent and retention |
| LMS-01 | Online courses and learning materials | P1 | Course, module and content enrollment; private scanned attachments and role access |
| LMS-02 | Video classes and recorded lectures | P2 | Provider-neutral meeting links, protected recordings, consent and accessibility |
| LMS-03 | Assignment management enhancements | P1 | Existing homework/submissions; drafts, attachments, deadlines, rubrics, resubmissions |
| LMS-04 | Online examinations | P1 | Existing exam/marks; timed attempts, autosave and server-enforced availability |
| LMS-05 | Question bank management | P1 | V28 class-scoped versioned questions, topic, difficulty, model answer and admin review; V29 reviewed question paper assembly and separate marking guide; structured MCQ options and advanced tagging remain |
| LMS-06 | Automated grading | P1 | Existing grading schemes; deterministic objective marking, manual rubric review and appeal |
| LMS-07 | Learning progress tracking | P1 | Published marks/portal; course completion and competency dashboards |
| LMS-08 | Digital certificates | P1 | Numbered course completion certificate, revoke/reissue and verification |
| ACD-01 | Automated timetable generation | P1 | Existing timetable conflicts; constraint solver, preview and admin publication |
| ACD-02 | Teacher substitution management | P1 | Staff leave and timetable; date-specific replacements, conflict and qualification checks |
| ACD-03 | Curriculum and syllabus tracking | P1 | Versioned subjects, learning objectives and coverage tracking |
| ACD-04 | Academic calendar automation | P1 | Existing calendar/year records; recurrence, holiday import preview and publication |
| ACD-05 | Parent-teacher meeting enhancements | P1 | Existing slots and bookings; reminders, reschedule/waitlist and attendance |
| ACD-06 | Competency-based assessments | P1 | Versioned rubric and outcomes with teacher review |
| FIN-01 | Automated recurring fee collection | P0 | Existing reviewed monthly invoice generation; scheduler with idempotency and pause |
| FIN-02 | UPI AutoPay and payment mandates | P0 | Existing hosted payments; provider sandbox mandates, explicit consent, revocation and reconciliation |
| FIN-03 | Advanced accounting and ledger | P0 | V29 school-scoped chart of accounts, immutable balanced two-leg manual journals, trial balance, reversals and period close; multi-leg and automated subledger posting, statutory statements remain |
| FIN-04 | Bank reconciliation | P1 | Import statement, match proposals, approval and reconciliation history |
| FIN-05 | Expense and budget management | P1 | Approval, cost centers, budget vs actual and ledger posting |
| FIN-06 | Vendor and purchase management | P1 | Existing suppliers and POs; receipts, invoices, three-way match |
| FIN-07 | Scholarship management | P1 | Approved eligibility rules and concessions, audit and appeal |
| FIN-08 | Financial forecasting | P2 | Budget scenarios, actuals and assumptions; no invented predictions |
| HR-01 | Employee recruitment portal | P1 | Vacancy, application, consent, review and offer workflow |
| HR-02 | Biometric staff attendance | P2 | Optional vendor device adapter; prefer non-biometric alternatives, explicit approval, minimal data |
| HR-03 | Automated salary calculation | P1 | Existing payroll record and net; approved pay rules and adjustments |
| HR-04 | Payslip generation | P1 | Paid-record PDFs already exist; employee authorized self-service and compliance |
| HR-05 | Performance appraisal | P1 | Goals, review cycle, human approval and employee acknowledgment |
| HR-06 | Employee self-service portal | P1 | Leave/payroll views, own profile and secure requests |
| HR-07 | Statutory payroll and tax reporting | P0 | Jurisdiction-specific validated rates, statutory exports and independent legal/accounting review |
| COM-01 | WhatsApp integration | P2 | Approved templates, opt-in, opt-out, verified webhook and provider sandbox |
| COM-02 | SMS and email automation enhancements | P1 | Existing delivery worker; template review, locale, scheduling and delivery metrics |
| COM-03 | Mobile push notifications | P1 | Device registration, opt-out, revoked tokens, minimal payloads |
| COM-04 | Real-time parent-teacher chat | P1 | Role-linked channels, safeguarding, retention and moderation |
| COM-05 | School discussion forums | P2 | Moderated school/class forums, reporting and abuse controls |
| COM-06 | Emergency announcements | P1 | Approved broadcast, priority queue, delivery status and drills |
| COM-07 | Multilingual notifications | P1 | Reviewed localized templates and per-user language |
| TRN-01 | Live GPS bus tracking | P2 | Existing routes and vehicles; device adapter, authorized active-trip access only |
| TRN-02 | Route optimization | P2 | Constraint-based proposals, human approval and safety checks |
| TRN-03 | Parent arrival notifications | P2 | Authorized geofence events, preferences and deduplication |
| TRN-04 | Student boarding and departure tracking | P1 | Authorized driver/attendant events, linked guardian access and correction |
| TRN-05 | Visitor QR code management | P1 | Existing visitor logs; expiring single-use passes and audited check-in |
| TRN-06 | Emergency incident management | P1 | Incident log, role escalation and resolution; no substitution for emergency services |
| LIB-01 | Barcode and RFID integration | P2 | Existing copy identifiers and stock; scanner adapters, duplicate checks |
| LIB-02 | Digital library | P1 | Licensed content, role access, metadata and private files |
| LIB-03 | Online book reservations enhancements | P1 | Existing reservations; queue, expiry, guardian access and availability |
| LIB-04 | Automated overdue reminders | P1 | Existing loans/fines; idempotent scheduled notifications and opt-out |
| LIB-05 | Asset lifecycle management | P1 | Existing inventory movements; asset register, assignment, repair, disposal |
| LIB-06 | Purchase orders and stock forecasting | P1/P2 | Existing PO workflow; reorder thresholds and historical forecast, human approval |

## Release order
1. Lifecycle and academic foundation; verify V27 with CI and UAT.
2. LMS and academic planning: question bank, assignments, course content, timetable and competencies.
3. Ledger, recurring fees and approved payment sandbox; then reconciliation, budget, procurement and scholarships.
4. HR and payroll with jurisdictional validation, then employee portal.
5. Messaging and guardian engagement; delivery safeguards and moderation.
6. Transport and library/inventory hardware integrations with sandbox device evidence.

For each PR: RLS and least privilege, explicit export/retention treatment, migration and rollback plan, input validation, audit trails, duplicate/concurrency tests, web accessibility, mobile compatibility where relevant, and acceptance evidence. Payments, messaging, GPS, biometrics, video and statutory payroll require real provider or jurisdiction-specific validation before production. Existing release gates in release-backlog.md still apply.
