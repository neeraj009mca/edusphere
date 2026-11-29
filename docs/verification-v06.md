# v0.6 verification report — no commercial acceptance

## Executed on this environment
- Java 21 dependency-free domain checks: 193 passed (66 original + 26 operations + 41 completion + 33 release + 18 token + 9 PDF).
- TypeScript shared API/client tests: 40 passed. Total: 233 automated offline checks.
- JDK compiler syntax parsing: 23 Java source files. Not Spring dependency resolution or Java 25 compilation.
- TypeScript transpile syntax checks: web main, release tools, mobile App. Not full dependency-aware typecheck.
- Python smoke suite syntax compiled, not executed.
- JSON/XML/static SQL declaration checks: 46 tenant-protected table declarations; six additional AWS static assertions (private database, managed password, deletion protection, bucket block, MFA, code-only public clients).
- Generated synthetic report fixture parsed by pdfinfo: 3 A4 pages, PDF 1.4. Rendered page 1 visually inspected. No real student data. This is a raster PDF; accessibility and all script/font combinations are unverified.

## Source-level review
Cognito token use, subject, app client, exact scope, optional resource audience and required expiry checks; signature/issuer/timestamps remain Spring's responsibility. The report endpoint checks tenant membership and linked student ownership before fetching published marks. Payroll endpoints require tenant admin and paid record. SQL queries are parameterized. HTTP downloads are attachments with no-store. Terraform specifies private DB, restricted SG, encrypted private S3, MFA, admin-only signup. No provider schema validation. No independent review or penetration testing.

## Not executed
Maven build (Java 25, Maven absent; repo.maven.apache.org cannot resolve), Docker, PostgreSQL, live APIs, JUnit, React/Expo production dependency builds, Terraform init/validate/plan/apply, Cognito managed login, MFA/recovery, mobile devices, payment webhooks, scanner, security audit, performance, UAT. New API smoke tests cover unpublished results, authorized reports, unrelated student denial, cross-tenant denial, unpaid payslip rejection and paid payslip access. They must pass in real CI. AWS resource creation would incur charges and is not authorized by this package.

All 54 original requirements still have some implementation, not acceptance. None of the original NFRs has been formally validated. Refer to v0.6 release gates. Do not deploy real school/student data.
