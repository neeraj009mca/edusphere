# EduSphere | Business Requirements Document
**Version:** 1.0 • 28 November 2026 • Proposed baseline for review

## 1. Purpose and business context
EduSphere is a commercial multi-tenant school management SaaS, launching in India and designed for future regional expansion. It will unify school operations, improve the visibility of student progress and payments, and reduce administrative duplication. A tenant is a subscribing educational organization; a tenant may operate multiple schools, each with one or more branches. An independent school is represented as one tenant, one school and at least one branch. Tenant boundaries are security boundaries; school and branch boundaries are authorization scopes within a tenant.

### Confirmed product decisions
- Name: EduSphere (working commercial name; trademark and domain clearance pending).
- Market: India first, global expansion later. Target: all types of schools, including preschool, K–12, boarding, special-needs and multi-branch institutions. Colleges are not assumed in scope.
- Commercial subscription SaaS; React + TypeScript web; Android and iOS; Java 25 + Spring Boot; AWS.

### Proposed business decisions
- Shared core platform with configurable school types, grade labels, school calendars, languages, currencies, fee schedules and assessment models; avoid custom forks.
- Subscription per tenant, with versioned plans, feature entitlements, and an active-student limit. Pricing, taxes, trial duration, grace periods, and payment vendors require business approval. The SaaS bill and student tuition are separate financial domains. No merchant-of-record or pooled custody of tuition is assumed.
- Responsive web for administration; mobile apps initially focus on teacher, parent and student workflows. English and Hindi launch candidates; localized dates/numbers and accessible design from inception. Other languages and curricula follow demand.

## 2. Stakeholders and roles
| Stakeholder | Needs / accountability |
|---|---|
| Platform owner / product manager | Business policy, roadmap, pricing and final acceptance |
| Platform operations / billing / support | Tenant onboarding, availability, subscriptions, audited support |
| Tenant administrator | Organization-level policies, users, schools, branches and subscriptions |
| Principal / school administrator | School operations, approvals, academic outcomes |
| Teachers | Assigned rosters, attendance, homework, marks and communications |
| Accountant / admissions officer | Fees, reconciliation, admissions and reporting within scope |
| Parents / guardians | Verified access to linked children, dues, results, notices |
| Students | Access to their own published academic information |
| HR, librarian, transport, hostel, inventory staff | Specialized permissions, post-MVP modules |
| Engineering, QA, security and privacy leads | Reliable delivery, independent review, security and test evidence |

## 3. Business requirements
| ID | Business outcome | Proposed measure / acceptance |
|---|---|---|
| BR-01 | Multi-school onboarding and lifecycle | Independent tenant provisioned without engineering intervention in the standard case; no cross-tenant access |
| BR-02 | Secure, scoped digital access | All protected operations require current membership, entitlement and resource permissions; no critical isolation defect at release |
| BR-03 | Single student and staff record with history | Admissions, guardian links, assignments and enrollment history searchable within scope |
| BR-04 | Academic administration | School can configure term, class, section, subject and timetable without code changes |
| BR-05 | Attendance visibility | Teacher marks assigned roster; approved corrections and parent access are auditable |
| BR-06 | Transparent school finance | Invoice balances reconcile to posted allocations and reversals; receipts unique per configured scope |
| BR-07 | Academic outcomes | Configurable grading and controlled publishing, no draft grades exposed |
| BR-08 | Communication and access | Parents/students/teachers use web or mobile; authorized notices delivered with retry tracking |
| BR-09 | Commercial operations | Plan enforcement, subscription state, billing and support traceable |
| BR-10 | Trust, privacy and continuity | Data inventory, child privacy controls, backup restoration, and incident procedures evidenced before production |
| BR-11 | Operational reporting | Authorized school and platform reports reproducible for selected period and scope |
| BR-12 | Extensibility and localization | New school types, regional settings and advanced modules added without tenant-specific forks |

## 4. Release scope
| Capability | R0 foundation | R1 launch MVP | R2 expansion | R3 advanced |
|---|---|---|---|---|
| Identity, tenants, authorization, organization | Yes | Harden | SSO/custom branding | Regional cells |
| Plans and SaaS billing | Basic lifecycle | Hosted checkout, renewal | Coupons/enterprise billing | Multi-region tax |
| Academic setup, students, staff, guardians | | Yes | Advanced imports | Configurable extensions |
| Attendance and timetable | | Daily and manual scheduling | Period attendance, substitution | Optimization |
| Fees | | Invoices, offline/online payments, receipts, refunds | Scholarships, installment automation | Accounting integration |
| Examinations | | Marks, grading, publish reports | Advanced analytics | Board-specific exports |
| Homework, notices, web/mobile portals | | Basic homework/announcements, read portals | Submissions, feedback, messaging | Advanced LMS |
| Library, transport, inventory, HR/payroll, hostel | | Not included | Library, transport | HR/payroll, inventory, hostel |

R0 is an internal foundation, not a public commercial release. R1 requires Android and iOS release readiness, not merely a responsive website. Advanced needs of boarding and special-needs institutions are not fully served by R1; disclose the limits during sales. No biometric attendance, advertising profiles, student location tracking, automated high-stakes decisions, or live classes in MVP.

## 5. Critical workflows
1. Register organization -> verify administrator -> provision tenant and trial -> create school and branch -> configure academic year -> import staff/students -> activate subscription.
2. Admit student -> review duplicate candidate and required data -> verify guardian access -> enroll into section/year -> create history -> optionally generate applicable fee obligations.
3. Teacher opens assigned roster -> marks attendance -> submits -> correction through approval -> guardian views authorized attendance.
4. Accountant issues invoice -> accepts offline payment or redirects to school merchant's hosted checkout -> verifies payment event -> posts allocation -> generates receipt -> reconciles or reverses.
5. Exam setup -> teacher enters marks -> validates against maximum/grading -> principal reviews -> publishes -> guardian/student sees published version -> correction requires controlled republication.
6. Tenant cancellation -> billing settlement -> agreed read/export window -> legal hold/retention check -> authorized deletion lifecycle and backup expiration.

## 6. Commercial assumptions and measures
Pilot proposal: 3–5 schools of different sizes; gather actual onboarding time, attendance completion, payment reconciliation exceptions, active parent usage and support tickets. Initial goals (not validated): standard onboarding under one business day excluding external verification; 95% pilot daily attendance recorded by agreed cutoff; all posted payment amounts reconciled or in a documented exception queue; zero unresolved critical/high-risk authorization defects at launch. Evaluate revenue using paying tenants, average recurring revenue, churn and cost-to-serve rather than unvalidated price forecasts.

## 7. Privacy, India and international readiness
Design for India's DPDP Act and notified 2025 Rules, which have phased commencement. Build purpose and notice version records, verified guardian/consent workflows where legally required, data minimization, rights requests, security incident and deletion processes. Educational exceptions are limited and purpose-specific; do not assume schools or their vendors are exempt. Establish contractual fiduciary/processor responsibilities by processing purpose (EduSphere may have different roles for subscription contacts versus school records). No blanket retention period: approve schedule by record type, legal obligations and contract. Default India workload region proposed; this is a product decision, not a claim of universal statutory localization. Legal counsel must review commencement, school/board rules, taxes, payment arrangements and international expansion before launch. Do not collect Aadhaar by default or store card data. Ensure guardian identity checks avoid unnecessary document copies.

## 8. Risks and release approvals
| Risk | Mitigation / owner |
|---|---|
| Cross-tenant exposure | Security lead: RLS + scoped authorization + negative tests |
| School variations | Product: pilot different curricula and configurable rules |
| Duplicate payments | Finance engineering: idempotent webhook, reconciliation and immutable ledger |
| Data of minors | Privacy lead: purpose limitation, guardian controls, safe notifications |
| Bad imports | School operations: preview, row-level validation and reversible batches where possible |
| Commercial model uncertain | Product: validate pricing, terms, trial rules and support SLAs |
| App store / payment delays | Delivery: early sandbox testing and current policy review |
| Brand conflict | Business: domain and trademark due diligence |

Approval gates: product signs BRD and MVP boundaries; school pilot reps sign workflows; security/privacy leads approve controls; finance approves payment/ledger behavior; engineering and QA approve performance/restore evidence; app store review and production runbooks complete. No approvals or production claims are implied by this draft.

References: see 06-References-and-decisions.md.
