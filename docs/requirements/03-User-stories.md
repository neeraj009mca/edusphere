# EduSphere | User stories and acceptance backlog
**Version 1.0 • 28 November 2026**

Each story maps one functional requirement to a user goal and acceptance test. R0/R1 are required in the respective release; R2/R3 are deferred. Negative scope, permissions and concurrency tests are mandatory where applicable. Estimates and sprint assignments are intentionally not invented.

## R0 — 12 stories

### US-TEN-01 — Register an organization and verify its administrator before provisioning
**As a** tenant administrator, **I want to** register an organization and verify its administrator before provisioning **so that** the corresponding business outcome (BR-01) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Submit a verified unique registration twice; exactly one tenant is created and an unverified registration cannot activate.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TEN-01, BR-01, test `TC-TEN-01`.

### US-TEN-02 — Provision initial tenant, trial entitlement and administrator membership with recoverable workflow
**As a** platform operator, **I want to** provision initial tenant, trial entitlement and administrator membership with recoverable workflow **so that** the corresponding business outcome (BR-01) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Simulate identity-provider timeout; retry completes the same tenant and does not duplicate membership.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TEN-02, BR-01, test `TC-TEN-02`.

### US-TEN-03 — Manage provisioning, trial, active, suspended, closing and closed tenant states independently of subscription state
**As a** platform operator, **I want to** manage provisioning, trial, active, suspended, closing and closed tenant states independently of subscription state **so that** the corresponding business outcome (BR-01) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Suspending a tenant blocks normal data access while allowing explicitly approved billing/export paths; transition is audited.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TEN-03, BR-01, test `TC-TEN-03`.

### US-TEN-04 — List authorized memberships and select a tenant and school context
**As a** multi-school user, **I want to** list authorized memberships and select a tenant and school context **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** User with A and B memberships can switch; revoked or unknown tenant returns denied without data.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TEN-04, BR-02, test `TC-TEN-04`.

### US-IAM-01 — Sign in through OIDC and recover credentials with verified identity; privileged staff require MFA
**As a** user, **I want to** sign in through OIDC and recover credentials with verified identity; privileged staff require MFA **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Expired or wrong-client token fails; privileged account cannot enter without required MFA; logout terminates local session.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** IAM-01, BR-02, test `TC-IAM-01`.

### US-IAM-02 — Invite, activate, deactivate and revoke user memberships without deleting shared identity
**As a** tenant administrator, **I want to** invite, activate, deactivate and revoke user memberships without deleting shared identity **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Invitation is single-use and expires; deactivation blocks next protected request for that tenant only.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** IAM-02, BR-02, test `TC-IAM-02`.

### US-IAM-03 — Assign predefined or custom roles within authorized school/branch scope
**As a** tenant administrator, **I want to** assign predefined or custom roles within authorized school/branch scope **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** An administrator cannot grant permissions beyond their delegation; denied assignment makes no change.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** IAM-03, BR-02, test `TC-IAM-03`.

### US-IAM-04 — Enforce tenant, permission and resource checks for all read/write, export and file operations
**As a** security administrator, **I want to** enforce tenant, permission and resource checks for all read/write, export and file operations **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Known IDs from tenant B cannot be read, changed, counted or signed by A; missing tenant context fails closed.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** IAM-04, BR-02, test `TC-IAM-04`.

### US-ORG-01 — Create and manage schools and branches within the organization
**As a** tenant administrator, **I want to** create and manage schools and branches within the organization **so that** the corresponding business outcome (BR-01) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Branch must reference a school in same tenant; duplicate school code in scope is rejected.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ORG-01, BR-01, test `TC-ORG-01`.

### US-SUB-01 — Maintain immutable published plan versions and entitlements
**As a** platform billing administrator, **I want to** maintain immutable published plan versions and entitlements **so that** the corresponding business outcome (BR-09) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Changing plan version preserves existing subscription terms; new tenant gets explicitly chosen version.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** SUB-01, BR-09, test `TC-SUB-01`.

### US-SUB-02 — Enforce trial, paid, past-due, suspended and canceled subscription policy and feature limits
**As a** tenant administrator, **I want to** enforce trial, paid, past-due, suspended and canceled subscription policy and feature limits **so that** the corresponding business outcome (BR-09) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Concurrent student creation cannot exceed applicable active-student limit; grace period is applied from configured policy.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** SUB-02, BR-09, test `TC-SUB-02`.

### US-AUD-01 — Record append-only audit events for sensitive access and changes
**As a** security administrator, **I want to** record append-only audit events for sensitive access and changes **so that** the corresponding business outcome (BR-10) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Role change and support grant records identify actor, scope, action and timestamp; normal app role cannot update audit records.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** AUD-01, BR-10, test `TC-AUD-01`.

## R1 — 35 stories

### US-IAM-05 — Request time-limited, reasoned tenant support access with approval and audit
**As a** platform support operator, **I want to** request time-limited, reasoned tenant support access with approval and audit **so that** the corresponding business outcome (BR-02) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Without active approval, operator cannot read tenant records; expiration removes access and audit identifies the real operator.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** IAM-05, BR-02, test `TC-IAM-05`.

### US-ORG-02 — Configure branding, locale, timezone, currency and academic calendar defaults
**As a** school administrator, **I want to** configure branding, locale, timezone, currency and academic calendar defaults **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Changing display timezone does not alter stored instants; currency change is restricted after financial posting.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ORG-02, BR-12, test `TC-ORG-02`.

### US-SUB-03 — Purchase or renew subscription via hosted checkout and view SaaS invoices
**As a** tenant billing administrator, **I want to** purchase or renew subscription via hosted checkout and view SaaS invoices **so that** the corresponding business outcome (BR-09) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Repeated verified payment event posts one renewal; failed event does not activate plan.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** SUB-03, BR-09, test `TC-SUB-03`.

### US-ACD-01 — Configure academic year, terms, class labels, sections and capacity
**As a** school administrator, **I want to** configure academic year, terms, class labels, sections and capacity **so that** the corresponding business outcome (BR-04) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Overlapping active years follow explicit policy; capacity breach is denied or approved according to school setting.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ACD-01, BR-04, test `TC-ACD-01`.

### US-ACD-02 — Configure subjects and teacher-section-subject assignment by year
**As a** academic coordinator, **I want to** configure subjects and teacher-section-subject assignment by year **so that** the corresponding business outcome (BR-04) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Assignment cannot point to different school or tenant; unassigned teacher cannot access roster.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ACD-02, BR-04, test `TC-ACD-02`.

### US-ACD-03 — Close academic year and preserve read-only historical records
**As a** academic coordinator, **I want to** close academic year and preserve read-only historical records **so that** the corresponding business outcome (BR-04) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Closing year blocks standard edits; authorized correction requires reason and audit.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ACD-03, BR-04, test `TC-ACD-03`.

### US-STU-01 — Create student profile and unique school admission number with minimum data
**As a** admissions officer, **I want to** create student profile and unique school admission number with minimum data **so that** the corresponding business outcome (BR-03) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Duplicate admission number in school returns conflict; unnecessary sensitive fields are not mandatory.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STU-01, BR-03, test `TC-STU-01`.

### US-STU-02 — Preview and commit student/staff import with row validation and duplicate checks
**As a** admissions officer, **I want to** preview and commit student/staff import with row validation and duplicate checks **so that** the corresponding business outcome (BR-03) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Invalid rows show errors before commit; retrying a committed batch cannot recreate records.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STU-02, BR-03, test `TC-STU-02`.

### US-STU-03 — Enroll, promote, transfer or withdraw students while retaining dated history
**As a** school administrator, **I want to** enroll, promote, transfer or withdraw students while retaining dated history **so that** the corresponding business outcome (BR-03) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Promotion creates new enrollment; old enrollment is unchanged; conflicting active enrollment is rejected.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STU-03, BR-03, test `TC-STU-03`.

### US-STU-04 — Manage verified guardian relationships, custody restrictions and portal access
**As a** admissions officer, **I want to** manage verified guardian relationships, custody restrictions and portal access **so that** the corresponding business outcome (BR-03) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Unverified or revoked guardian cannot view child; a guardian with two authorized children sees only those children.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STU-04, BR-03, test `TC-STU-04`.

### US-STU-05 — Upload permitted student documents with scanning and authorization before download
**As a** school administrator, **I want to** upload permitted student documents with scanning and authorization before download **so that** the corresponding business outcome (BR-10) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Infected/quarantined object unavailable; signed URL issued only after resource authorization and expires quickly.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STU-05, BR-10, test `TC-STU-05`.

### US-STF-01 — Create staff profiles, employment status and school memberships
**As a** school administrator, **I want to** create staff profiles, employment status and school memberships **so that** the corresponding business outcome (BR-03) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Inactive staff cannot perform new actions under terminated assignment; historical records retained.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** STF-01, BR-03, test `TC-STF-01`.

### US-ATT-01 — Record daily attendance for enrolled students in assigned section
**As a** teacher, **I want to** record daily attendance for enrolled students in assigned section **so that** the corresponding business outcome (BR-05) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Submitting same session twice does not duplicate records; unassigned teacher denied; roster snapshot retained.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ATT-01, BR-05, test `TC-ATT-01`.

### US-ATT-02 — Review attendance correction with reason, old/new values and approval
**As a** principal, **I want to** review attendance correction with reason, old/new values and approval **so that** the corresponding business outcome (BR-05) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** After submission, direct overwrite fails; approved correction creates history and updated effective record.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ATT-02, BR-05, test `TC-ATT-02`.

### US-ATT-03 — View linked child's attendance by date and receive absence notice
**As a** guardian, **I want to** view linked child's attendance by date and receive absence notice **so that** the corresponding business outcome (BR-05) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Notice sent only to eligible verified recipients; repeated event does not create duplicate notice.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ATT-03, BR-05, test `TC-ATT-03`.

### US-TT-01 — Create and publish timetable with teacher/room/section conflict detection
**As a** academic coordinator, **I want to** create and publish timetable with teacher/room/section conflict detection **so that** the corresponding business outcome (BR-04) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Two entries sharing teacher and overlapping time rejected; only published schedule visible to students.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TT-01, BR-04, test `TC-TT-01`.

### US-FIN-01 — Configure versioned fee structures, due dates, components and approved discounts
**As a** accountant, **I want to** configure versioned fee structures, due dates, components and approved discounts **so that** the corresponding business outcome (BR-06) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Changing a fee structure does not mutate issued invoices; discount must be within authorized rule.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** FIN-01, BR-06, test `TC-FIN-01`.

### US-FIN-02 — Issue invoices from fee rules with line items and auditable adjustments
**As a** accountant, **I want to** issue invoices from fee rules with line items and auditable adjustments **so that** the corresponding business outcome (BR-06) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Repeated generation for same obligation produces one invoice; total equals sum of lines and approved adjustments.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** FIN-02, BR-06, test `TC-FIN-02`.

### US-FIN-03 — Record offline payment and allocate it to invoices with receipt
**As a** accountant, **I want to** record offline payment and allocate it to invoices with receipt **so that** the corresponding business outcome (BR-06) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Concurrent allocations cannot exceed available payment or invoice balance; receipt number unique in school series.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** FIN-03, BR-06, test `TC-FIN-03`.

### US-FIN-04 — Pay through school merchant hosted checkout without EduSphere storing card details
**As a** guardian, **I want to** pay through school merchant hosted checkout without EduSphere storing card details **so that** the corresponding business outcome (BR-06) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Browser success alone never marks paid; verified matching provider event posts exactly once.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** FIN-04, BR-06, test `TC-FIN-04`.

### US-FIN-05 — Reconcile provider settlements, refunds and allocation reversals with approvals
**As a** accountant, **I want to** reconcile provider settlements, refunds and allocation reversals with approvals **so that** the corresponding business outcome (BR-06) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Refund cannot exceed refundable amount; original posting remains; unmatched event enters review queue.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** FIN-05, BR-06, test `TC-FIN-05`.

### US-EXM-01 — Configure exams, subject maxima, grading rules and publication schedule
**As a** academic coordinator, **I want to** configure exams, subject maxima, grading rules and publication schedule **so that** the corresponding business outcome (BR-07) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Versioned grading rules support numeric and descriptive assessments; invalid maxima rejected.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** EXM-01, BR-07, test `TC-EXM-01`.

### US-EXM-02 — Enter or import marks for assigned students and subjects
**As a** teacher, **I want to** enter or import marks for assigned students and subjects **so that** the corresponding business outcome (BR-07) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Out-of-range marks rejected; absent/exempt not silently represented as zero; draft marks not visible to parents.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** EXM-02, BR-07, test `TC-EXM-02`.

### US-EXM-03 — Approve, publish and revise report cards with version history
**As a** principal, **I want to** approve, publish and revise report cards with version history **so that** the corresponding business outcome (BR-07) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Publication fails if mandatory marks missing; revision creates new immutable published snapshot and audit.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** EXM-03, BR-07, test `TC-EXM-03`.

### US-HW-01 — Publish homework and materials for assigned classes
**As a** teacher, **I want to** publish homework and materials for assigned classes **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Draft homework hidden; authorized learners see published assignment and due date; inaccessible attachment denied.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** HW-01, BR-08, test `TC-HW-01`.

### US-COM-01 — Publish targeted announcements to permitted audience
**As a** school administrator, **I want to** publish targeted announcements to permitted audience **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Recipients calculated within tenant and school; draft invisible; restricted content never sent to unrelated users.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** COM-01, BR-08, test `TC-COM-01`.

### US-COM-02 — Receive in-app/push/email notifications with preferences and delivery tracking
**As a** guardian, **I want to** receive in-app/push/email notifications with preferences and delivery tracking **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Push payload omits marks and sensitive student details; provider failures retry and eventually dead-letter.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** COM-02, BR-08, test `TC-COM-02`.

### US-POR-01 — Use Android, iOS and web to switch among authorized children and view published data and dues
**As a** guardian, **I want to** use Android, iOS and web to switch among authorized children and view published data and dues **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** After access revocation and refresh, child unavailable; locally cached restricted data cleared on logout.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** POR-01, BR-08, test `TC-POR-01`.

### US-POR-02 — Use web and mobile to view own timetable, homework and published results
**As a** student, **I want to** use web and mobile to view own timetable, homework and published results **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Student cannot access peers by changing identifier; unpublished results are not returned.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** POR-02, BR-08, test `TC-POR-02`.

### US-POR-03 — Use web and mobile to view assigned classes, mark daily attendance and publish homework
**As a** teacher, **I want to** use web and mobile to view assigned classes, mark daily attendance and publish homework **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Mobile retry after network interruption does not duplicate submission; offline writes are not promised in R1.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** POR-03, BR-08, test `TC-POR-03`.

### US-REP-01 — View scoped dashboard and export attendance, enrollment, dues and results
**As a** principal, **I want to** view scoped dashboard and export attendance, enrollment, dues and results **so that** the corresponding business outcome (BR-11) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Export matches authorized filtered dataset; CSV formula injection neutralized and download expires.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** REP-01, BR-11, test `TC-REP-01`.

### US-REP-02 — View aggregate tenant, plan and subscription metrics without browsing student records
**As a** platform operator, **I want to** view aggregate tenant, plan and subscription metrics without browsing student records **so that** the corresponding business outcome (BR-11) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Platform dashboard contains counts and commercial data only; tenant details require separate permission.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** REP-02, BR-11, test `TC-REP-02`.

### US-PRV-01 — Record notice version, purpose, guardian verification and consent or other documented legal basis where applicable
**As a** privacy administrator, **I want to** record notice version, purpose, guardian verification and consent or other documented legal basis where applicable **so that** the corresponding business outcome (BR-10) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Consent withdrawal triggers review of affected purposes; legally required records are not silently erased.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** PRV-01, BR-10, test `TC-PRV-01`.

### US-PRV-02 — Track verified access, correction, erasure and grievance requests and legal holds
**As a** privacy administrator, **I want to** track verified access, correction, erasure and grievance requests and legal holds **so that** the corresponding business outcome (BR-10) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Erasure under hold is blocked and reason recorded; approved export includes only verified subject's eligible data.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** PRV-02, BR-10, test `TC-PRV-02`.

### US-PRV-03 — Request tenant export, closure and policy-driven disposal
**As a** tenant administrator, **I want to** request tenant export, closure and policy-driven disposal **so that** the corresponding business outcome (BR-10) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Closing tenant cannot accept normal writes; deletion requires approvals and records backup expiry expectations.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** PRV-03, BR-10, test `TC-PRV-03`.

## R2 — 4 stories

### US-LIB-01 — Manage catalogue, book copies, issue, return and fines
**As a** librarian, **I want to** manage catalogue, book copies, issue, return and fines **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Same physical copy cannot be loaned twice; returns calculate configured fines.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** LIB-01, BR-12, test `TC-LIB-01`.

### US-TRN-01 — Manage vehicles, routes, stops and student allocations
**As a** transport manager, **I want to** manage vehicles, routes, stops and student allocations **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Capacity limit and overlapping assignments validated; no GPS tracking by default.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** TRN-01, BR-12, test `TC-TRN-01`.

### US-HW-02 — Submit homework and receive teacher feedback
**As a** student, **I want to** submit homework and receive teacher feedback **so that** the corresponding business outcome (BR-08) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Only assigned student can submit; file scanning applies; feedback visible only to permitted parties.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** HW-02, BR-08, test `TC-HW-02`.

### US-ATT-04 — Record period-wise attendance and manage leave
**As a** teacher, **I want to** record period-wise attendance and manage leave **so that** the corresponding business outcome (BR-05) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Period attendance distinct from daily record; approved leave follows configured policy.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** ATT-04, BR-05, test `TC-ATT-04`.

## R3 — 3 stories

### US-HR-01 — Manage leave, payroll preparation and restricted salary records
**As a** hr manager, **I want to** manage leave, payroll preparation and restricted salary records **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Unauthorized teachers cannot read salaries; payroll finalization requires approval.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** HR-01, BR-12, test `TC-HR-01`.

### US-INV-01 — Manage assets, stock receipts/issues and supplier records
**As a** inventory manager, **I want to** manage assets, stock receipts/issues and supplier records **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Stock transactions cannot create negative stock unless approved policy permits.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** INV-01, BR-12, test `TC-INV-01`.

### US-HST-01 — Manage rooms, beds, dated allocations and hostel fees
**As a** hostel warden, **I want to** manage rooms, beds, dated allocations and hostel fees **so that** the corresponding business outcome (BR-12) can be achieved within my authorized scope.

- **Given:** an authenticated actor with the required scope and valid prerequisite records (or an eligible registration for TEN-01).
- **When / then:** Overlapping bed allocation rejected and resident records restricted to authorized staff.
- **Negative case:** for protected operations, verify unauthorized scope or role cannot read or change the resource; for public operations, verify invalid credentials or input cannot activate or mutate a tenant.
- **Traceability:** HST-01, BR-12, test `TC-HST-01`.

## Release gates and definition of done
- Story implemented and reviewed; acceptance and negative tests pass with synthetic data; API and UI behavior documented; migrations reviewed and repeatable; audit and observability verified.
- R0 exit: two-tenant provisioning and access separation proven using real database and restricted role, membership revocation and plan limits verified; CI green.
- R1 exit: R0 + core school workflows, Android and iOS release builds, payment sandbox/reconciliation, privacy/security sign-off, performance and restore tests, pilot UAT and store approval.
- R2/R3 stories require additional detailed workflow discovery before scheduling.
