# EduSphere | Decisions, open issues and references
**Version 1.0 • 28 November 2026**

| ADR | Proposed decision | Alternative / reason | Status |
|---|---|---|---|
| ADR-01 | Modular monolith + worker | Microservices add deployment and transaction complexity before demand | Proposed |
| ADR-02 | Pool PostgreSQL with RLS and scoped FKs | Separate DB/schema increases cost and operational burden; reserve silo option | Proposed |
| ADR-03 | Cognito OIDC with BFF and native PKCE | Keycloak offers more control but requires operating identity infrastructure | Proposed, validate cost and UX |
| ADR-04 | React Native + Expo for both mobile apps | Native Kotlin/Swift doubles app-specific implementation; validate required SDKs | Proposed |
| ADR-05 | ECS Fargate, RDS, S3, SQS | EKS/EC2 operational complexity not justified yet | Proposed |
| ADR-06 | Outbox + idempotent consumers | Direct broker publish risks dual-write loss; no Kafka at launch | Proposed |
| ADR-07 | Separate subscription and student finance domains | Avoid mixing EduSphere revenue and school tuition | Proposed |
| ADR-08 | Tenant organization > school > branch | A school-only tenant model cannot express school groups cleanly | Proposed |
| ADR-09 | India-first primary region, regional configuration | Avoid premature multi-region deployments; evaluate expansion by geography | Proposed |
| ADR-10 | Launch core web and both mobile apps; defer advanced modules | Broad simultaneous implementation increases risk | Proposed |

Confirmed by product requester: name, India-first/global later, all school types, Java 25 + Spring Boot, React + TypeScript, web/Android/iOS, commercial SaaS and AWS. All other architecture/business choices are recommendations, not decisions already approved by requester.

## Decisions required before pilot / launch
1. Trademark/domain availability and product identity; pricing, free trial, feature limits, cancellation/grace policy, support levels and taxes.
2. Pilot school types/boards, school terms and grading rules, admission data requirements, preferred languages and accessibility review.
3. Payment provider and merchant structure, refund and reconciliation procedures, tax invoicing, India SMS/DLT, and mobile store payment policy; no provider contract assumed.
4. Privacy counsel review of DPDP phased commencement, consent/exemptions, fiduciary/processor contract, retention schedule, incident notification and international data transfers. Confirm school-specific rules. Legal sign-off not performed.
5. AWS budget, actual launch scale, identity provider costs and token validation, pinned versions, backups/residency, availability/RPO/RTO commitments. Test NFRs before promising contractual SLAs.
6. App developer accounts, distribution and store approvals, support contact and real pilot feedback. No cloud resources or store accounts provisioned.

## Primary technical and policy references
Consulted on 28 November 2026; links may change. These are design inputs, not evidence of implementation or legal compliance.
- Spring Boot system requirements: https://docs.spring.io/spring-boot/4.0/system-requirements.html — compatibility with Java 25; stable BOM still to pin.
- Spring Modulith verification: https://docs.spring.io/spring-modulith/reference/verification.html — module boundaries and cycle verification.
- AWS pooled PostgreSQL guidance: https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/ — pool/bridge/silo tradeoffs.
- AWS RLS recommendations: https://docs.aws.amazon.com/prescriptive-guidance/latest/saas-multitenant-managed-postgresql/rls.html — tenant context and database isolation.
- PostgreSQL 18 row security: https://www.postgresql.org/docs/18/ddl-rowsecurity.html — owner bypass, FORCE RLS and policy behavior.
- Amazon Cognito PKCE: https://docs.aws.amazon.com/cognito/latest/developerguide/using-pkce-in-authorization-code.html — public-client code grant.
- AWS SaaS architecture guidance: https://docs.aws.amazon.com/solutions/multi-tenant-architectures-on-aws/ — isolation models.
- Expo framework repository: https://github.com/expo/expo/blob/main/packages/expo/README.md — React Native cross-platform framework.
- Government of India PIB DPDP Rules announcement: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190655&lang=1&reg=3 — rules and child-data safeguards.
- MeitY official rules page: https://www.meity.gov.in/documents/act-and-policies/digital-personal-data-protection-rules-2025-gDOxUjMtQWa?pageTitle=Digital-Personal-Data-Protection-Rules-2025 — legal review source.
