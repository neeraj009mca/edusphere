# Generative AI pilot
The existing rule-based Operations assistant and optional local MCP server remain available independently. The separate AI assistant uses Spring AI 2.0.3 (Boot 4.0) and one configured OpenAI, Anthropic or Google GenAI model. No provider calls occur with the default configuration.

## Enable in an approved synthetic-data sandbox
1. Obtain an approved provider account and key. Review provider retention, regional processing, child-data restrictions, costs and your organization's authorization before real data. Never commit keys or send individual student data.
2. Set AI_PROVIDER to openai, anthropic or google-genai. Configure the matching OPENAI_API_KEY, ANTHROPIC_API_KEY or GOOGLE_API_KEY through a secret manager or local environment. Override AI_OPENAI_MODEL, AI_ANTHROPIC_MODEL or AI_GOOGLE_MODEL as needed.
3. Set AI_TENANTS to the comma-separated approved tenant UUIDs; the default empty list denies every tenant. AI_DAILY_REQUESTS defaults to 30 per tenant per UTC day (including failed and pending calls).
4. Set AI_INPUT_USD_PER_MILLION and AI_OUTPUT_USD_PER_MILLION to current provider-specific rates. When either is unset, estimated cost is null, never a fabricated zero.
5. Open AI assistant. Select a topic. Administrators can generate an aggregate report; teachers and families get approved generic workflow help only. Follow-ups reuse the last topic, not a raw transcript. Topic memory expires after 15 minutes, is scoped to tenant, subject, role and random conversation, is process-local and capped at 2048 entries. Clear or navigation starts a new client conversation.
6. Optional pgvector: install pgvector on PostgreSQL, run infra/ai/pgvector.sql as DBA, then set AI_PGVECTOR=true. Default retrieval ranks reviewed guides in-process; pgvector ranks persisted 128-dimensional hashed lexical vectors of the same non-private guide corpus. This is not semantic LLM embedding retrieval, and no student data or arbitrary documents are indexed.

## Security and limitations
Only predefined topics and follow-ups are accepted: no arbitrary prompt, names or uploaded documents go to the provider. No tenant identity, actor ID, raw records or credentials are included in prompts. Administrator aggregate figures come from tenant-scoped SQL, limited by topic. Provider calls occur outside the tenant transaction; authorization is checked again before returning. Usage and audit events record request metadata, not text. Responses are plain text and advisory, not commands or student decisions. No provider fallback or automatic retries by the application. External provider SDK behavior and billing must be verified in the sandbox.
With the optional [internal MCP adapter](mcp-assistant.md) enabled for a tenant,
administrator reports retrieve their topic-filtered aggregate context through
MCP. Without it, the existing direct dashboard read remains in use. A separate
School records panel in AI assistant lets administrators search students, read
attendance and fees, and preview/confirm student name updates. These record
results are displayed directly and never included in model prompts. This is a
user-directed tool workflow, not an unrestricted LLM-controlled mutation loop.
No production deployment, live provider verification, persistent conversation
history, semantic embeddings, school-document ingestion, or streaming is claimed.
