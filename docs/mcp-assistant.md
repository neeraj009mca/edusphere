# MCP in EduSphere's AI assistant

The existing Node MCP server now supports EduSphere's own Java backend over a
private, stateless Streamable HTTP endpoint. The web AI assistant provides a
School records panel for administrators. The existing Operations assistant,
web/mobile CRUD APIs and base Compose file remain unchanged. All new integration
settings default to disabled; no database migration or AI-provider dependency is
needed for the record panel.

## Supported operations

| Tool | Behavior |
| --- | --- |
| `get_operations_snapshot` | Existing aggregate enrollment, attendance and fee snapshot. |
| `search_students` | Server-side name/admission-number search with bounded pages. |
| `get_student` | One authorized student record. |
| `get_student_attendance` | Student daily attendance within an ordered date range of at most 366 days, with pages. |
| `get_student_fees` | Paged invoices and totals calculated across all the student's invoices, in INR paise. |
| `update_student_name` | Optional compare-and-set name change, requiring a preview and explicit confirmation in the application. |

Record tools in the application require an active tenant administrator. Teachers,
parents and students retain their existing assistant topics and portal access.
Directory search in a separately configured stdio host retains the directory
API's existing grant checks. Demo stdio mode still exposes only the aggregate
snapshot and report template.

## Start a synthetic-data sandbox

Keep using `docker compose up -d --build` for the existing application without
MCP. To opt in, set the following environment variables through a local secret
store or shell environment (never commit a real key):

| Variable | Value |
| --- | --- |
| `MCP_SHARED_KEY` | Private random ASCII secret, 32–256 characters; shared only by the API and MCP container. |
| `MCP_TENANTS` | Comma-separated UUIDs of approved sandbox tenants. Default empty list enables none. Provision a tenant through the existing operator workflow first. |
| `MCP_ALLOW_WRITES` | `false` by default. Set `true` to enable student name previews and confirmed updates in both services. |

```sh
docker compose -f compose.yaml -f compose.mcp.yaml up -d --build
```

Sign in as an administrator of an enabled tenant and open **AI assistant**.
Use **Find student**, choose a returned record, then view attendance or fees.
Enable writes only when needed: enter a different name, preview the change,
check the student/admission number and both names, then confirm. A preview
expires after five minutes and cannot be used by another user or tenant. Editing
the name invalidates the visible preview. Confirmations are consumed once,
including when a network response is lost. Refresh before preparing a new
update. A concurrent name change returns a conflict instead of being overwritten.

The record panel works without an external AI provider. When the generative AI
pilot is separately enabled, administrator report topics obtain aggregate context
through MCP; only the fields for the selected topic are supplied to the provider.
Individual record results and updates are never sent to that provider. Tool
selection and mutation confirmation are user-directed; there is no autonomous
LLM write loop or arbitrary natural-language record query.

## Native development settings

Run `npm ci --prefix integrations/mcp`, then
`npm run start:http --prefix integrations/mcp` with:

| MCP process setting | Default / meaning |
| --- | --- |
| `EDUSPHERE_MCP_API_ORIGIN` | `http://127.0.0.1:8080`; fixed bare API origin. HTTPS required except loopback. |
| `EDUSPHERE_MCP_SHARED_KEY` | Required internal secret matching the API's `MCP_SHARED_KEY`. |
| `EDUSPHERE_MCP_ALLOW_WRITES` | `false`. |
| `EDUSPHERE_MCP_HOST` / `EDUSPHERE_MCP_PORT` | `127.0.0.1` / `3001`. |
| `EDUSPHERE_MCP_ALLOWED_HOSTS` | `localhost,127.0.0.1,[::1]`; literal allowed Host header hostnames. |
| `EDUSPHERE_MCP_ALLOW_INSECURE_HTTP` | `false`; the Compose override explicitly enables internal development HTTP. |

For the Java process, set `MCP_ORIGIN=http://127.0.0.1:3001`, the same secret,
`MCP_TENANTS`, and optionally `MCP_ALLOW_WRITES=true`. Non-loopback internal HTTP
also requires `MCP_ALLOW_INSECURE_HTTP=true`. Use TLS and private networking for
any deployment beyond disposable local development.

## Request boundaries

The browser calls its existing API origin. The Java gateway initializes the
pinned MCP `2025-11-25` JSON-response binding, sends `notifications/initialized`,
then calls an allowlisted tool at `/mcp/{tenant}`. Every HTTP message requires the
internal key and the current user's EduSphere bearer token. The adapter checks
administrator authorization through the API on every message; each operation
then passes the same API authorization and tenant/RLS checks. The API rechecks
authorization before returning tool results. No service-account token, shared
client session, or caller-selected upstream URL is used.

This listener is part of the same application trust boundary, not a public OAuth
MCP server for arbitrary clients. The Compose override publishes no MCP port.
It rejects browser Origin headers, unexpected Host headers, redirects, oversized
requests/results, invalid schemas and failed authorization. Tokens and upstream
error bodies are not included in tool responses or logs. Writes retain the
existing `STUDENT_UPDATE` audit event; names are not stored in audit metadata.
HTTP and upstream requests have timeouts, and there are no automatic write retries.
Pending confirmations are process-local (maximum 2048); sticky API routing is
required if running multiple replicas, and restarting the API invalidates previews.

## Verification

Run existing checks as before, plus:

```sh
npm ci --prefix integrations/mcp
npm test --prefix integrations/mcp
mvn -B -f backend/pom.xml verify
npm run build --prefix apps/web
```

For the assistant browser suite, start Vite on localhost:5173, copy
`tests/assistant-records-browser.mjs` into `apps/web`, then run it there with Node.
Install the locked Playwright Chromium build first, or set `EDU_CHROMIUM_PATH` to
a supported installed Chromium executable. The suite creates temporary harness
files and removes them on exit. It uses synthetic API fixtures, not a live school
database. CI runs the MCP transport tests and this browser suite separately from
the existing full backend/Compose verification.

Compatibility tests cover disabled MCP using the original aggregate SQL path,
topic filtering when enabled, unchanged name-only updates and 404s, stale-name
conflicts, authorization before/after network calls, tenant/user binding, expired
and replayed confirmations, and no retry after failed writes. The Node suite uses
the official MCP client against the HTTP listener and retains all original stdio
tests. Live identity/database/provider and container deployment checks remain
separate from these fixture-based tests.
