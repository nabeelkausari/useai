#!/usr/bin/env node

// CLI mode: handle setup commands before MCP server initialization
if (process.argv[2] === 'mcp') {
  const { runSetup } = await import('./setup.js');
  await runSetup(process.argv.slice(3));
  process.exit(0);
}

// Daemon mode: start HTTP server with StreamableHTTP transport
if (process.argv[2] === 'daemon') {
  const { startDaemon } = await import('./daemon.js');
  const portArg = process.argv.indexOf('--port');
  const port = portArg !== -1 ? parseInt(process.argv[portArg + 1]!, 10) : undefined;
  await startDaemon(port);
  // daemon runs until killed — don't fall through
  await new Promise(() => {}); // block forever
}

// ── MCP Server (stdio mode) ─────────────────────────────────────────────────

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { VERSION, ensureDir } from '@useai/shared';
import { SessionState } from './session-state.js';
import { registerTools } from './register-tools.js';

const session = new SessionState();
const server = new McpServer({
  name: 'UseAI',
  version: VERSION,
});

registerTools(server, session);

async function main() {
  ensureDir();

  try {
    session.initializeKeystore();
  } catch {
    // signingAvailable remains false
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('useai MCP server failed to start:', error);
  process.exit(1);
});
