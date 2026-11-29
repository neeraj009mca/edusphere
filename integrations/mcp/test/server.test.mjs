import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {configure} from '../snapshot.mjs';

const server = fileURLToPath(new URL('../server.mjs', import.meta.url));
const tenantId = '12345678-1234-1234-1234-123456789abc';
const token = 'sandbox-fixture-token';
const totals = {
  students: 32, staff: 7, schools: 1, classes: 2, present_today: 24, marked_today: 30,
  collected_minor: 10000, outstanding_minor: 15000
};

async function connect(t, mode, env) {
  const client = new Client({name: 'edusphere-verification', version: '1.0.0'});
  const transport = new StdioClientTransport({command: process.execPath, args: [server, mode], env, stderr: 'pipe'});
  t.after(() => client.close());
  await client.connect(transport);
  return client;
}
async function sandbox(t, handler) {
  const http = createServer(handler);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  t.after(() => { http.closeAllConnections(); return new Promise(resolve => http.close(resolve)); });
  return {
    EDUSPHERE_MCP_API_ORIGIN: `http://127.0.0.1:${http.address().port}`,
    EDUSPHERE_MCP_TENANT_ID: tenantId, EDUSPHERE_MCP_ACCESS_TOKEN: token
  };
}
const call = (client, args = {}) => client.callTool({name: 'get_operations_snapshot', arguments: args});

test('demo exposes one read-only tool and the reusable report template', async t => {
  const client = await connect(t, '--demo');
  const {tools} = await client.listTools();
  assert.deepEqual(tools.map(tool => tool.name), ['get_operations_snapshot']);
  assert.equal(tools[0].annotations.readOnlyHint, true);
  const result = (await call(client)).structuredContent;
  assert.equal(result.source, 'synthetic-demo');
  assert.equal(result.attendance.presentPercent, 91);
  assert.equal(result.fees.collectedPercent, 82);
  const {resources} = await client.listResources();
  const {contents} = await client.readResource({uri: resources[0].uri});
  assert.match(contents[0].text, /Attendance today \(IST\)/);
});

test('sandbox only reads the configured dashboard and strips fields outside the aggregate contract', async t => {
  const requests = [];
  const env = await sandbox(t, (req, res) => {
    requests.push([req.method, req.url, req.headers.authorization]);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({...totals, marked_today: 0, present_today: 0, student: 'not exported'}));
  });
  const client = await connect(t, '--sandbox', env);
  const denied = await call(client, {tenant: 'another-tenant'});
  assert.equal(denied.isError, true);
  assert.equal(requests.length, 0);
  const data = await call(client);
  assert.deepEqual(requests, [['GET', `/api/v1/t/${tenantId}/dashboard`, 'Bearer ' + token]]);
  assert.equal(data.structuredContent.attendance.presentPercent, null);
  assert.equal(data.structuredContent.fees.collectedPercent, 40);
  assert.equal(data.structuredContent.source, 'sandbox-dashboard');
  assert.doesNotMatch(JSON.stringify(data), /not exported|sandbox-fixture-token/);
});

test('forbidden responses, redirects and invalid metrics fail without leaking response data', async t => {
  let upstreamHits = 0;
  const env = await sandbox(t, (req, res) => {
    upstreamHits++;
    if (upstreamHits === 1) { res.writeHead(403); res.end('private upstream error'); }
    else if (upstreamHits === 2) { res.writeHead(302, {Location: '/unexpected'}); res.end(); }
    else { res.end(JSON.stringify({...totals, students: -1})); }
  });
  const client = await connect(t, '--sandbox', env);
  for (const expected of [/denied dashboard access/, /Unable to reach/, /invalid metrics/]) {
    const result = await call(client);
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, expected);
    assert.doesNotMatch(JSON.stringify(result), /private upstream error|sandbox-fixture-token/);
  }
  assert.equal(upstreamHits, 3);
});

test('sandbox startup rejects missing credentials and non-HTTPS non-loopback origins', () => {
  const env = {EDUSPHERE_MCP_API_ORIGIN: 'https://sandbox.example.com', EDUSPHERE_MCP_TENANT_ID: tenantId};
  assert.throws(() => configure('--sandbox', env), /short-lived sandbox access token/);
  assert.throws(() => configure('--sandbox', {...env, EDUSPHERE_MCP_API_ORIGIN: 'http://sandbox.example.com'}), /bare HTTPS/);
  assert.throws(() => configure(undefined, {}), /Select --demo or --sandbox/);
});
