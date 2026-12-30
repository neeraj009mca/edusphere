import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {createMcpServer} from './server.mjs';
import {apiRequest} from './records.mjs';

export function httpOptions(env) {
  const apiOrigin = new URL(env.EDUSPHERE_MCP_API_ORIGIN ?? 'http://127.0.0.1:8080');
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(apiOrigin.hostname);
  if (apiOrigin.username || apiOrigin.password || apiOrigin.pathname !== '/' || apiOrigin.search || apiOrigin.hash ||
      (apiOrigin.protocol !== 'https:' && !(apiOrigin.protocol === 'http:' && (loopback || env.EDUSPHERE_MCP_ALLOW_INSECURE_HTTP === 'true')))) throw new Error('Configure a bare HTTPS API origin; internal development HTTP must be explicitly enabled.');
  const key = env.EDUSPHERE_MCP_SHARED_KEY ?? '';
  if (key.length < 32 || key.length > 256 || !/^[\x21-\x7e]+$/.test(key)) throw new Error('Configure a 32–256 character internal MCP shared key.');
  const host = env.EDUSPHERE_MCP_HOST ?? '127.0.0.1';
  const allowedHosts = (env.EDUSPHERE_MCP_ALLOWED_HOSTS ?? 'localhost,127.0.0.1,[::1]').split(',').map(s => s.trim());
  const port = Number(env.EDUSPHERE_MCP_PORT ?? '3001');
  if (!Number.isInteger(port) || port < 1 || port > 65535 || allowedHosts.some(s => !s)) throw new Error('Invalid MCP listener configuration.');
  return {apiOrigin, key, host, port, allowedHosts, allowWrites: env.EDUSPHERE_MCP_ALLOW_WRITES === 'true'};
}

export function createMcpHttpServer(options) {
  const http = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const reject = status => { res.writeHead(status, {'Content-Type': 'application/json'}); res.end(JSON.stringify({error: 'MCP request denied'})); };
    let transport, mcp;
    try {
      // This is an internal application adapter, never a browser-facing OAuth resource.
      const host = new URL(`http://${req.headers.host ?? ''}`);
      if (req.headers.origin || host.username || host.password || host.pathname !== '/' || host.search || host.hash || !options.allowedHosts.includes(host.hostname)) return reject(403);
      const key = String(req.headers['x-edusphere-mcp-key'] ?? '');
      if (Buffer.byteLength(key) !== Buffer.byteLength(options.key) || !timingSafeEqual(Buffer.from(key), Buffer.from(options.key))) return reject(401);
      const match = /^\/mcp\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i.exec(req.url ?? '');
      if (!match) return reject(404);
      if (req.method !== 'POST') {res.setHeader('Allow', 'POST'); return reject(405);}
      const auth = /^Bearer ([A-Za-z0-9._~+\/-]+=*)$/.exec(req.headers.authorization ?? '');
      if (!auth || auth[1].length > 16384) return reject(401);
      if (!(req.headers['content-type'] ?? '').startsWith('application/json')) return reject(415);
      let size = 0; const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 16384) return reject(413);
        chunks.push(chunk);
      }
      let body;
      try {body = JSON.parse(Buffer.concat(chunks).toString('utf8'));} catch {return reject(400);}
      if (!body || typeof body !== 'object' || Array.isArray(body)) return reject(400);
      const config = {mode: 'sandbox', url: new URL(`/api/v1/t/${match[1]}/dashboard`, options.apiOrigin), token: auth[1], allowWrites: options.allowWrites};
      // The API validates issuer, audience, expiry, active membership and tenant status.
      // Recheck on every HTTP message; no bearer token or tenant state is shared.
      try {if ((await apiRequest(config, 'assistant-records/capabilities'))?.authorized !== true) return reject(403);} catch {return reject(403);}
      mcp = createMcpServer(config);
      transport = new StreamableHTTPServerTransport({sessionIdGenerator: undefined, enableJsonResponse: true});
      res.once('close', () => {void transport.close(); void mcp.close();});
      await mcp.connect(transport);
      await transport.handleRequest(req, res, body);
    } catch {
      if (!res.headersSent) reject(400);
      else res.end();
      await transport?.close();
      await mcp?.close();
    }
  });
  http.requestTimeout = 10000;
  http.headersTimeout = 10000;
  return http;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = httpOptions(process.env);
    createMcpHttpServer(options).listen(options.port, options.host, () => console.error('EduSphere internal MCP listener ready.'));
  } catch (error) {console.error(error.message); process.exitCode = 1;}
}
