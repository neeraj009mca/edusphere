---
name: edusphere-operations-brief
description: Draft an EduSphere school operations brief from administrator dashboard totals for enrollment, attendance, and fee collection. Use for school leadership updates, interpreting dashboard KPIs, or demonstrating aggregate reporting. Do not use for individual student records or modifying EduSphere.
---

1. Confirm the reporting organization and whether the user wants real sandbox totals or a demo. If the user already supplied the necessary dashboard totals, use those.
2. When the opted-in `edusphere-ops` MCP server is available, call `get_operations_snapshot` for the configured organization. Respect its `source` field. If the server is unavailable, denied, or configured for a different organization, ask for authorized dashboard totals. Do not silently substitute demo figures.
3. Use [the brief template](assets/operations-brief.md) and [metric definitions](../../../docs/operations-mcp.md#what-the-numbers-mean) to interpret the figures. Convert paise to INR for human readers. Label a zero denominator as “no records” rather than presenting it as a 0% rate.
4. State the source and reporting scope, distinguish facts from follow-up suggestions, and label demo results clearly. Do not infer trends from one snapshot or include individual names, credentials, or raw records.
