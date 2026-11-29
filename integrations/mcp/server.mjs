import {readFile} from 'node:fs/promises';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {z} from 'zod';
import {configure, getSnapshot} from './snapshot.mjs';

async function run() {
  const config = configure(process.argv[2], process.env);
  const server = new McpServer({name: 'edusphere-ops', version: '0.1.0'});
  server.registerTool('get_operations_snapshot', {
    title: 'EduSphere operations snapshot',
    description: 'Read aggregate enrollment, attendance and fee totals for the configured EduSphere organization, or synthetic figures in demo mode.',
    inputSchema: z.strictObject({}),
    annotations: {readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: config.mode === 'sandbox'}
  }, async () => {
    try {
      const data = await getSnapshot(config);
      return {structuredContent: data, content: [{type: 'text', text: JSON.stringify(data)}]};
    } catch (error) {
      return {isError: true, content: [{type: 'text', text: error.message}]};
    }
  });
  const template = new URL('../../.agents/skills/edusphere-operations-brief/assets/operations-brief.md', import.meta.url);
  server.registerResource('operations-brief-template', 'edusphere://templates/operations-brief', {
    title: 'EduSphere operations brief template', mimeType: 'text/markdown'
  }, async uri => ({
    contents: [{uri: uri.href, mimeType: 'text/markdown', text: await readFile(template, 'utf8')}]
  }));
  await server.connect(new StdioServerTransport());
}
run().catch(error => {
  console.error(`EduSphere MCP: ${error.message}`);
  process.exitCode = 1;
});
