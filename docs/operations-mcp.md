# EduSphere operations assistant

In the EduSphere web workspace, an administrator can open **Operations assistant**
to ask about enrollment, today's attendance, fee balances, or where to open a
workflow. This built-in chat supports a fixed set of topics. It reads the existing
dashboard API with the signed-in session for the selected organization. It sends
only the normal dashboard request; the question and chat history stay in memory
and clear when leaving the screen. It does not make changes or look up individual
records.

The separate, opt-in `edusphere-ops` MCP server supports local tools such as Codex
CLI. The browser chat does not require MCP. The repository skill
[`edusphere-operations-brief`](../.agents/skills/edusphere-operations-brief/SKILL.md)
formats a management brief using the template in its `assets` directory. The
server exposes the same template as the static MCP resource
`edusphere://templates/operations-brief`.

The **AI assistant** can also use the new private HTTP MCP adapter for aggregate
reports and administrator record tools. See [setup and verification](mcp-assistant.md).
The existing Operations assistant is unchanged and still does not require MCP.

## Try it with synthetic data

From the repository root, on Node.js 22.13 or later:

```sh
npm ci --prefix integrations/mcp
npm test --prefix integrations/mcp
codex mcp add edusphere-ops -- node /absolute/path/to/edusphere/integrations/mcp/server.mjs --demo
```

For another stdio-capable host, configure the same `node` command and arguments.
From the repository, try:
“Use `$edusphere-operations-brief` to show me a demo operations brief.”
The `get_operations_snapshot` tool takes no arguments. Demo mode reads no
EduSphere API and labels its output as synthetic.

## Connect an approved sandbox

Use `--sandbox` in place of `--demo` and pass these variables through your MCP
host's process environment:

| Variable | Value |
| --- | --- |
| `EDUSPHERE_MCP_API_ORIGIN` | Bare HTTPS origin for the approved sandbox API; HTTP is allowed only for loopback development. |
| `EDUSPHERE_MCP_TENANT_ID` | UUID of the one organization assigned to this local process. |
| `EDUSPHERE_MCP_ACCESS_TOKEN` | Short-lived access token from the approved identity provider for an active administrator in that organization. |

Use the host's secret-handling mechanism. Do not paste tokens into chat, commit
them, or place them in command arguments. Only use an approved sandbox and data
policy for the MCP host: tool results become visible to the host and may be
retained there.

The stdio process listens on no network port. Alongside the dashboard tool it now
exposes bounded student search, student details, attendance and fee reads through
fixed API routes. The API checks the user's membership, role, grants where
applicable, and tenant status on every call. Denied access or an expired token
returns an error, never synthetic figures. Demo mode remains aggregate-only.
Name updates require `EDUSPHERE_MCP_ALLOW_WRITES=true`, the exact previous name,
and `confirm:true`; the host must obtain the user's confirmation before calling
the update tool. HTTP access uses a separate internal-only listener described in
the setup guide. There is no public hosted endpoint, credential refresh, or
production rollout.

## What the numbers mean

- **Enrollment:** active students, staff members, schools, and classes across the
  organization. These are counts, not a comparison with earlier periods.
- **Attendance today:** present entries divided by all marked daily attendance
  entries. The date follows Asia/Kolkata. No marked entries means no rate.
- **Fees:** collected and outstanding balances for recorded invoices. The
  collection share is collected divided by collected plus outstanding. No invoice
  balance means no rate. Monetary values returned by the MCP tool are in paise
  (100 paise = ₹1). The web chat displays INR.
