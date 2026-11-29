# Reproducible client builds and local regression gate

The checked-in npm lockfiles are authoritative. CI and sandbox builds use `npm ci`; Playwright and TypeScript are taken from locked dependencies. The dependency-audit job reports the complete locked npm graph and fails on high/critical advisories or an unavailable audit response. Do not bypass a failed audit without remediation or documented approval.

After live synthetic integration tests, the disposable loopback load gate issues 320 reads with 16 concurrent workers, including authorized and unauthorized tenant queries. It verifies exact synthetic student records and forbidden response status, and requires p95 at most 5 seconds. This threshold is a deliberately conservative CI regression guard, not a production performance SLA, capacity certification, or external provider acceptance test. CI uploads the measured evidence. Never run this test against production.
