# EduSphere | Functional Requirements Document
**Version 1.0 • 28 November 2026 • Proposed baseline**

## 1. Interpretation and conventions
R0 = internal foundation; R1 = launch MVP; R2 = expansion; R3 = advanced. R0/R1 requirements are Must for their respective release unless formally changed. R2/R3 are deferred planned scope. Each functional requirement has an ID, business objective, actor, behavior, measurable acceptance and candidate API relative to `/api/v1`. APIs are design candidates, not frozen schemas. Every mutation requires permission, scope, input validation and audit where sensitive. Use synthetic test data. Cross-tenant denial and resource checks apply to all relevant requirements, even when not repeated in each row.

## 2. Functional catalogue
### R0 — 12 requirements

| ID / business objective | Actor | Required behavior | Acceptance criterion | Candidate endpoint |
|---|---|---|---|---|
| TEN-01 / BR-01 | Tenant administrator | Register an organization and verify its administrator before provisioning | Submit a verified unique registration twice; exactly one tenant is created and an unverified registration cannot activate. | `POST /platform/registrations` |
| TEN-02 / BR-01 | Platform operator | Provision initial tenant, trial entitlement and administrator membership with recoverable workflow | Simulate identity-provider timeout; retry completes the same tenant and does not duplicate membership. | `POST /platform/tenants/{id}/provision` |
| TEN-03 / BR-01 | Platform operator | Manage provisioning, trial, active, suspended, closing and closed tenant states independently of subscription state | Suspending a tenant blocks normal data access while allowing explicitly approved billing/export paths; transition is audited. | `PATCH /platform/tenants/{id}/status` |
| TEN-04 / BR-02 | Multi-school user | List authorized memberships and select a tenant and school context | User with A and B memberships can switch; revoked or unknown tenant returns denied without data. | `GET /me/memberships` |
| IAM-01 / BR-02 | User | Sign in through OIDC and recover credentials with verified identity; privileged staff require MFA | Expired or wrong-client token fails; privileged account cannot enter without required MFA; logout terminates local session. | `GET /me` |
| IAM-02 / BR-02 | Tenant administrator | Invite, activate, deactivate and revoke user memberships without deleting shared identity | Invitation is single-use and expires; deactivation blocks next protected request for that tenant only. | `POST /t/{tenant}/memberships/invitations` |
| IAM-03 / BR-02 | Tenant administrator | Assign predefined or custom roles within authorized school/branch scope | An administrator cannot grant permissions beyond their delegation; denied assignment makes no change. | `POST /t/{tenant}/role-assignments` |
| IAM-04 / BR-02 | Security administrator | Enforce tenant, permission and resource checks for all read/write, export and file operations | Known IDs from tenant B cannot be read, changed, counted or signed by A; missing tenant context fails closed. | `All protected endpoints` |
| ORG-01 / BR-01 | Tenant administrator | Create and manage schools and branches within the organization | Branch must reference a school in same tenant; duplicate school code in scope is rejected. | `POST /t/{tenant}/schools` |
| SUB-01 / BR-09 | Platform billing administrator | Maintain immutable published plan versions and entitlements | Changing plan version preserves existing subscription terms; new tenant gets explicitly chosen version. | `POST /platform/plan-versions` |
| SUB-02 / BR-09 | Tenant administrator | Enforce trial, paid, past-due, suspended and canceled subscription policy and feature limits | Concurrent student creation cannot exceed applicable active-student limit; grace period is applied from configured policy. | `GET /t/{tenant}/entitlements` |
| AUD-01 / BR-10 | Security administrator | Record append-only audit events for sensitive access and changes | Role change and support grant records identify actor, scope, action and timestamp; normal app role cannot update audit records. | `GET /t/{tenant}/audit-events` |

### R1 — 35 requirements

| ID / business objective | Actor | Required behavior | Acceptance criterion | Candidate endpoint |
|---|---|---|---|---|
| IAM-05 / BR-02 | Platform support operator | Request time-limited, reasoned tenant support access with approval and audit | Without active approval, operator cannot read tenant records; expiration removes access and audit identifies the real operator. | `POST /platform/support-grants` |
| ORG-02 / BR-12 | School administrator | Configure branding, locale, timezone, currency and academic calendar defaults | Changing display timezone does not alter stored instants; currency change is restricted after financial posting. | `PATCH /t/{tenant}/schools/{id}/settings` |
| SUB-03 / BR-09 | Tenant billing administrator | Purchase or renew subscription via hosted checkout and view SaaS invoices | Repeated verified payment event posts one renewal; failed event does not activate plan. | `POST /t/{tenant}/subscription/checkout` |
| ACD-01 / BR-04 | School administrator | Configure academic year, terms, class labels, sections and capacity | Overlapping active years follow explicit policy; capacity breach is denied or approved according to school setting. | `POST /t/{tenant}/academic-years` |
| ACD-02 / BR-04 | Academic coordinator | Configure subjects and teacher-section-subject assignment by year | Assignment cannot point to different school or tenant; unassigned teacher cannot access roster. | `POST /t/{tenant}/teacher-assignments` |
| ACD-03 / BR-04 | Academic coordinator | Close academic year and preserve read-only historical records | Closing year blocks standard edits; authorized correction requires reason and audit. | `POST /t/{tenant}/academic-years/{id}/close` |
| STU-01 / BR-03 | Admissions officer | Create student profile and unique school admission number with minimum data | Duplicate admission number in school returns conflict; unnecessary sensitive fields are not mandatory. | `POST /t/{tenant}/students` |
| STU-02 / BR-03 | Admissions officer | Preview and commit student/staff import with row validation and duplicate checks | Invalid rows show errors before commit; retrying a committed batch cannot recreate records. | `POST /t/{tenant}/imports` |
| STU-03 / BR-03 | School administrator | Enroll, promote, transfer or withdraw students while retaining dated history | Promotion creates new enrollment; old enrollment is unchanged; conflicting active enrollment is rejected. | `POST /t/{tenant}/enrollments` |
| STU-04 / BR-03 | Admissions officer | Manage verified guardian relationships, custody restrictions and portal access | Unverified or revoked guardian cannot view child; a guardian with two authorized children sees only those children. | `POST /t/{tenant}/student-guardian-links` |
| STU-05 / BR-10 | School administrator | Upload permitted student documents with scanning and authorization before download | Infected/quarantined object unavailable; signed URL issued only after resource authorization and expires quickly. | `POST /t/{tenant}/documents` |
| STF-01 / BR-03 | School administrator | Create staff profiles, employment status and school memberships | Inactive staff cannot perform new actions under terminated assignment; historical records retained. | `POST /t/{tenant}/employees` |
| ATT-01 / BR-05 | Teacher | Record daily attendance for enrolled students in assigned section | Submitting same session twice does not duplicate records; unassigned teacher denied; roster snapshot retained. | `PUT /t/{tenant}/attendance-sessions/{id}/records` |
| ATT-02 / BR-05 | Principal | Review attendance correction with reason, old/new values and approval | After submission, direct overwrite fails; approved correction creates history and updated effective record. | `POST /t/{tenant}/attendance-corrections/{id}/approve` |
| ATT-03 / BR-05 | Guardian | View linked child's attendance by date and receive absence notice | Notice sent only to eligible verified recipients; repeated event does not create duplicate notice. | `GET /t/{tenant}/students/{id}/attendance` |
| TT-01 / BR-04 | Academic coordinator | Create and publish timetable with teacher/room/section conflict detection | Two entries sharing teacher and overlapping time rejected; only published schedule visible to students. | `POST /t/{tenant}/timetables/{id}/publish` |
| FIN-01 / BR-06 | Accountant | Configure versioned fee structures, due dates, components and approved discounts | Changing a fee structure does not mutate issued invoices; discount must be within authorized rule. | `POST /t/{tenant}/fee-structures` |
| FIN-02 / BR-06 | Accountant | Issue invoices from fee rules with line items and auditable adjustments | Repeated generation for same obligation produces one invoice; total equals sum of lines and approved adjustments. | `POST /t/{tenant}/student-invoices` |
| FIN-03 / BR-06 | Accountant | Record offline payment and allocate it to invoices with receipt | Concurrent allocations cannot exceed available payment or invoice balance; receipt number unique in school series. | `POST /t/{tenant}/payments` |
| FIN-04 / BR-06 | Guardian | Pay through school merchant hosted checkout without EduSphere storing card details | Browser success alone never marks paid; verified matching provider event posts exactly once. | `POST /t/{tenant}/student-invoices/{id}/checkout` |
| FIN-05 / BR-06 | Accountant | Reconcile provider settlements, refunds and allocation reversals with approvals | Refund cannot exceed refundable amount; original posting remains; unmatched event enters review queue. | `POST /t/{tenant}/refunds` |
| EXM-01 / BR-07 | Academic coordinator | Configure exams, subject maxima, grading rules and publication schedule | Versioned grading rules support numeric and descriptive assessments; invalid maxima rejected. | `POST /t/{tenant}/exams` |
| EXM-02 / BR-07 | Teacher | Enter or import marks for assigned students and subjects | Out-of-range marks rejected; absent/exempt not silently represented as zero; draft marks not visible to parents. | `PUT /t/{tenant}/exams/{id}/marks` |
| EXM-03 / BR-07 | Principal | Approve, publish and revise report cards with version history | Publication fails if mandatory marks missing; revision creates new immutable published snapshot and audit. | `POST /t/{tenant}/exams/{id}/publish` |
| HW-01 / BR-08 | Teacher | Publish homework and materials for assigned classes | Draft homework hidden; authorized learners see published assignment and due date; inaccessible attachment denied. | `POST /t/{tenant}/homework` |
| COM-01 / BR-08 | School administrator | Publish targeted announcements to permitted audience | Recipients calculated within tenant and school; draft invisible; restricted content never sent to unrelated users. | `POST /t/{tenant}/announcements` |
| COM-02 / BR-08 | Guardian | Receive in-app/push/email notifications with preferences and delivery tracking | Push payload omits marks and sensitive student details; provider failures retry and eventually dead-letter. | `GET /t/{tenant}/notifications` |
| POR-01 / BR-08 | Guardian | Use Android, iOS and web to switch among authorized children and view published data and dues | After access revocation and refresh, child unavailable; locally cached restricted data cleared on logout. | `GET /t/{tenant}/portal/children` |
| POR-02 / BR-08 | Student | Use web and mobile to view own timetable, homework and published results | Student cannot access peers by changing identifier; unpublished results are not returned. | `GET /t/{tenant}/portal/student` |
| POR-03 / BR-08 | Teacher | Use web and mobile to view assigned classes, mark daily attendance and publish homework | Mobile retry after network interruption does not duplicate submission; offline writes are not promised in R1. | `GET /t/{tenant}/portal/teacher` |
| REP-01 / BR-11 | Principal | View scoped dashboard and export attendance, enrollment, dues and results | Export matches authorized filtered dataset; CSV formula injection neutralized and download expires. | `POST /t/{tenant}/report-jobs` |
| REP-02 / BR-11 | Platform operator | View aggregate tenant, plan and subscription metrics without browsing student records | Platform dashboard contains counts and commercial data only; tenant details require separate permission. | `GET /platform/metrics` |
| PRV-01 / BR-10 | Privacy administrator | Record notice version, purpose, guardian verification and consent or other documented legal basis where applicable | Consent withdrawal triggers review of affected purposes; legally required records are not silently erased. | `POST /t/{tenant}/privacy/processing-records` |
| PRV-02 / BR-10 | Privacy administrator | Track verified access, correction, erasure and grievance requests and legal holds | Erasure under hold is blocked and reason recorded; approved export includes only verified subject's eligible data. | `POST /t/{tenant}/privacy/requests` |
| PRV-03 / BR-10 | Tenant administrator | Request tenant export, closure and policy-driven disposal | Closing tenant cannot accept normal writes; deletion requires approvals and records backup expiry expectations. | `POST /t/{tenant}/closure-requests` |

### R2 — 4 requirements

| ID / business objective | Actor | Required behavior | Acceptance criterion | Candidate endpoint |
|---|---|---|---|---|
| LIB-01 / BR-12 | Librarian | Manage catalogue, book copies, issue, return and fines | Same physical copy cannot be loaned twice; returns calculate configured fines. | `POST /t/{tenant}/library/loans` |
| TRN-01 / BR-12 | Transport manager | Manage vehicles, routes, stops and student allocations | Capacity limit and overlapping assignments validated; no GPS tracking by default. | `POST /t/{tenant}/transport/allocations` |
| HW-02 / BR-08 | Student | Submit homework and receive teacher feedback | Only assigned student can submit; file scanning applies; feedback visible only to permitted parties. | `POST /t/{tenant}/homework/{id}/submissions` |
| ATT-04 / BR-05 | Teacher | Record period-wise attendance and manage leave | Period attendance distinct from daily record; approved leave follows configured policy. | `POST /t/{tenant}/period-attendance` |

### R3 — 3 requirements

| ID / business objective | Actor | Required behavior | Acceptance criterion | Candidate endpoint |
|---|---|---|---|---|
| HR-01 / BR-12 | HR manager | Manage leave, payroll preparation and restricted salary records | Unauthorized teachers cannot read salaries; payroll finalization requires approval. | `POST /t/{tenant}/payroll-runs` |
| INV-01 / BR-12 | Inventory manager | Manage assets, stock receipts/issues and supplier records | Stock transactions cannot create negative stock unless approved policy permits. | `POST /t/{tenant}/stock-movements` |
| HST-01 / BR-12 | Hostel warden | Manage rooms, beds, dated allocations and hostel fees | Overlapping bed allocation rejected and resident records restricted to authorized staff. | `POST /t/{tenant}/hostel/allocations` |

## 3. Cross-module business rules
- Tenant lifecycle and billing lifecycle are independent state machines. Entitlements evaluated from effective plan version + approved override; no user-supplied override. Suspended/closing tenants use explicit restricted operations only.
- Scope model: platform roles cannot automatically browse school records; tenant administrators grant only delegated permissions; school/branch roles and student/guardian resource links further narrow access.
- Academic year and enrollment history are not overwritten by promotion. Teacher assignment valid for requested date and scope. Submitted attendance and published report cards require approved versioned correction.
- Fees: separate school tuition ledger from SaaS subscription ledger. Invoice outstanding = issued amount + adjustments minus effective posted allocations; refunds reverse allocations as appropriate. Amount/currency and merchant verified. Maintain reconciliation exceptions; no direct edits to posted money.
- Notices: audience evaluated server-side, consent/preferences and mandatory purpose checked; queue failures visible. Sensitive marks/health/fees not shown in lock-screen push payload. No public document buckets.
- Imports: explicit template version, row validation and preview, idempotency, error report; no silent coercion. Exports are asynchronous for large data, with scope rechecked before access.
- Status transitions require defined permissions and audit. Retention/disposal follows approved policy and legal holds; ordinary archive is not legal erasure.

## 4. Non-functional requirements
| ID / business objective | Release | Area | Target | Verification |
|---|---|---|---|---|
| NFR-01 / BR-02 | R0 | Isolation | All tenant operations fail closed without validated context; RLS + scoped authorization; no cross-tenant data through exports or files. | Real PostgreSQL restricted-role two-tenant suite including pool reuse and asynchronous jobs. |
| NFR-02 / BR-10 | R1 | Security | TLS in transit, KMS at rest, privileged MFA, least privilege, secrets rotation, dependency and application scanning. | Security review and penetration test; no unresolved critical/high-risk findings. |
| NFR-03 / BR-10 | R1 | Availability | Proposed 99.9% monthly API availability SLO; define measurement and exclusions before contractual SLA. | Synthetic monitoring, multi-AZ failover exercise and pilot SLO reports. |
| NFR-04 / BR-11 | R1 | Performance | Proposed p95 &lt;=500 ms for representative CRUD requests at 100 concurrent users, 50 tenants and 50,000 seeded students; exports asynchronous; external provider latency excluded from CRUD baseline. | Repeatable load test with documented dataset, traffic mix and error-rate target &lt;1%; revise after pilot sizing. |
| NFR-05 / BR-10 | R1 | Recovery | Initial RPO &lt;=15 minutes, RTO &lt;=4 hours for primary-region recoverable outage; regional disaster separate. | Timed restore drill and data loss verification; cross-region recovery policy pending. |
| NFR-06 / BR-10 | R1 | Privacy | Minimize student data, process authorized rights requests, approved retention/deletion, restricted logging and notice/consent where required. | Privacy review, synthetic data exercise, verified request and legal hold test. |
| NFR-07 / BR-12 | R1 | Localization | English/Hindi candidates, configurable timezone and currency, local school dates and translation keys. | Locale tests for date, amount, Unicode names and school-local attendance boundaries. |
| NFR-08 / BR-08 | R1 | Accessibility | Web WCAG 2.2 AA target; mobile screen reader, scalable text, keyboard/focus where applicable and contrast. | Automated + manual accessibility audits on primary workflows. |
| NFR-09 / BR-09 | R1 | Observability | Structured redacted logs, trace IDs, alarms for error rate, latency, queue age, failed payments and backups. | Staging fault injection verifies alerts and runbook response. |
| NFR-10 / BR-12 | R0 | Maintainability | Versioned API, repeatable migrations, module boundaries, pinned dependencies, testable adapters. | CI passes architecture checks, migration tests, API compatibility and build. |
| NFR-11 / BR-06 | R1 | Financial integrity | Integer minor units or fixed decimal; immutable posting/reversal; atomic allocations; dedupe provider events. | Concurrent payment and duplicate/out-of-order webhook tests with balance invariants. |
| NFR-12 / BR-08 | R1 | Client reliability | Web responsive; Android/iOS supported versions pinned at build; recover from network interruption; no unencrypted sensitive cache. | Device/browser matrix and interrupted-request retry, logout and cache-clearing tests. |

All quantitative NFRs are proposed engineering acceptance targets, not measured results or customer SLAs.
