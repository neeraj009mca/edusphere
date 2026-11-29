# EduSphere 0.3.0 – implementation and verification

## Delivered changes
- Additive Flyway V3 introduces seven tenant-owned tables: transport routes, vehicles and allocations; hostel rooms and allocations; manual payroll records; attendance corrections. Same-school composite foreign keys, tenant RLS, unique active allocations, capacity checks under the existing tenant transaction lock, payroll state transitions and immutable attendance history (runtime role has no UPDATE grant on history).
- Admin-only API and web forms for creating/listing/closing transport and hostel allocations, recording payroll and transitioning draft → approved → paid, and correcting attendance with reason and original/new status.
- Platform operator aggregate metrics (tenant counts by status, configured capacity), no student rows. Web table CSV export of the already-authorized filtered loaded rows, with quoting and formula neutralization. No export of records outside the loaded dataset.
- Existing v0.2 features retained. New functionality is web-admin only; no new native mobile screens.

## Executed checks
- Java 21 standalone rule harness: 66 existing plus 26 new checks = 92 passing.
- TypeScript shared helper compile and Node tests: 40 passing (35 existing, 5 new).
- 9 Java source files parsed for syntax, 6 TypeScript files transpiled for syntax; Python live smoke suite syntax checked.
- Static configuration checks: 30 RLS table declarations, matching policy predicates, runtime role declarations, and existing scope checks. These are source checks only, not PostgreSQL execution.
- See offline-test-output.txt. No full-stack runtime test was performed. Added live smoke cases for capacity, cross-tenant access, duplicate payroll, transitions, attendance correction history and platform metrics. CI must execute these against a real Compose stack.

## Review decisions and remaining scope
- Transport and hostel are current occupancy registers, not date-based reservation calendars. New allocation dates must follow existing student allocation history, but scheduled capacity across historical/future periods is not enforced. Route stops, drivers, hostel beds, billing, resident portals, granular roles, update/deletion workflows remain open.
- Payroll accepts manually entered gross and deduction amounts in paise. Approval and paid reference are bookkeeping states only; no bank transfer, statutory tax/EPF/ESI calculations, payroll slips, leave, employee-level authorization or segregation of duties. Tenant administrator can approve their own draft, which is not acceptable for many production policies.
- Attendance correction is an immediate authorized admin operation with history, not a separate request/approval workflow. Teacher requests and principal approval are pending.
- CSV contains loaded rows (typically max 200); no server export jobs, signed URLs, download audit, global search or retention policy. Authorized users should handle downloads as sensitive data.
- Aggregate platform metrics have counts and capacity only; commercial plan/revenue statistics pending.
- No verified Java 25/Maven build, Flyway runtime, database integration, authenticated browser run, React production build, native builds, AWS deployment or independent security audit. JDK 21, Node and TypeScript are available; Maven, Docker, PostgreSQL, Terraform and Java 25 are not. Production deployment requires credentials and approved provider configuration. See coverage.md for all gaps.
- No real student data or payments should be used until release gates pass. This is an engineering increment, not a complete commercial release.
