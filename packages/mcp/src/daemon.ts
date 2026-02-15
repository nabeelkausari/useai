import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, renameSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';

import {
  VERSION,
  ACTIVE_DIR,
  SEALED_DIR,
  SESSIONS_FILE,
  DAEMON_PID_FILE,
  DAEMON_PORT,
  ensureDir,
  readJson,
  writeJson,
  signHash,
  normalizeMcpClientName,
} from '@useai/shared';
import type { SessionSeal } from '@useai/shared';
import { SessionState } from './session-state.js';
import { registerTools } from './register-tools.js';
import { getDashboardHtml } from './dashboard/html.js';
import {
  handleLocalStats,
  handleLocalMilestones,
  handleLocalConfig,
  handleLocalSync,
} from './dashboard/local-api.js';
const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes

// ── Types ──────────────────────────────────────────────────────────────────────

interface ActiveSession {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
  session: SessionState;
  idleTimer: ReturnType<typeof setTimeout>;
}

// ── Session Store ──────────────────────────────────────────────────────────────

const sessions = new Map<string, ActiveSession>();

// ── Auto-seal ──────────────────────────────────────────────────────────────────

function autoSealSession(active: ActiveSession): void {
  const { session } = active;

  if (session.sessionRecordCount === 0) return;

  const duration = session.getSessionDuration();
  const now = new Date().toISOString();

  // Append session_end to chain
  const endRecord = session.appendToChain('session_end', {
    duration_seconds: duration,
    task_type: session.sessionTaskType,
    languages: [],
    files_touched: 0,
    heartbeat_count: session.heartbeatCount,
    auto_sealed: true,
  });

  // Create and write seal
  const sealData = JSON.stringify({
    session_id: session.sessionId,
    client: session.clientName,
    task_type: session.sessionTaskType,
    languages: [],
    files_touched: 0,
    started_at: new Date(session.sessionStartTime).toISOString(),
    ended_at: now,
    duration_seconds: duration,
    heartbeat_count: session.heartbeatCount,
    record_count: session.sessionRecordCount,
    chain_end_hash: endRecord.hash,
  });

  const sealSignature = signHash(
    createHash('sha256').update(sealData).digest('hex'),
    session.signingKey,
  );

  session.appendToChain('session_seal', {
    seal: sealData,
    seal_signature: sealSignature,
    auto_sealed: true,
  });

  // Move chain file from active/ to sealed/
  const activePath = join(ACTIVE_DIR, `${session.sessionId}.jsonl`);
  const sealedPath = join(SEALED_DIR, `${session.sessionId}.jsonl`);
  try {
    if (existsSync(activePath)) {
      renameSync(activePath, sealedPath);
    }
  } catch {
    // If rename fails, file stays in active/
  }

  // Append seal to sessions index
  const chainStartHash = session.chainTipHash === 'GENESIS' ? 'GENESIS' : session.chainTipHash;
  const seal: SessionSeal = {
    session_id: session.sessionId,
    client: session.clientName,
    task_type: session.sessionTaskType,
    languages: [],
    files_touched: 0,
    started_at: new Date(session.sessionStartTime).toISOString(),
    ended_at: now,
    duration_seconds: duration,
    heartbeat_count: session.heartbeatCount,
    record_count: session.sessionRecordCount,
    chain_start_hash: chainStartHash,
    chain_end_hash: endRecord.hash,
    seal_signature: sealSignature,
  };

  const allSessions = readJson<SessionSeal[]>(SESSIONS_FILE, []);
  allSessions.push(seal);
  writeJson(SESSIONS_FILE, allSessions);
}

// ── Idle Timer ─────────────────────────────────────────────────────────────────

function resetIdleTimer(sessionId: string): void {
  const active = sessions.get(sessionId);
  if (!active) return;

  clearTimeout(active.idleTimer);
  active.idleTimer = setTimeout(async () => {
    autoSealSession(active);
    try {
      await active.transport.close();
    } catch { /* ignore */ }
    sessions.delete(sessionId);
  }, IDLE_TIMEOUT_MS);
}

// ── Cleanup helper ─────────────────────────────────────────────────────────────

async function cleanupSession(sessionId: string): Promise<void> {
  const active = sessions.get(sessionId);
  if (!active) return;

  clearTimeout(active.idleTimer);
  autoSealSession(active);
  try {
    await active.transport.close();
  } catch { /* ignore */ }
  sessions.delete(sessionId);
}

// ── Health endpoint ────────────────────────────────────────────────────────────

const startedAt = Date.now();

function handleHealth(res: ServerResponse): void {
  const body = JSON.stringify({
    status: 'ok',
    version: VERSION,
    active_sessions: sessions.size,
    uptime_seconds: Math.round((Date.now() - startedAt) / 1000),
  });
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(body);
}

// ── JSON body parser ───────────────────────────────────────────────────────────

function parseBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString();
        resolve(raw ? JSON.parse(raw) : undefined);
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

// ── Daemon entry point ─────────────────────────────────────────────────────────

export async function startDaemon(port?: number): Promise<void> {
  const listenPort = port ?? DAEMON_PORT;

  ensureDir();

  const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const url = new URL(req.url!, `http://${req.headers.host}`);

    // Health endpoint
    if (url.pathname === '/health' && req.method === 'GET') {
      handleHealth(res);
      return;
    }

    // Dashboard
    if ((url.pathname === '/' || url.pathname === '/dashboard') && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(getDashboardHtml());
      return;
    }

    // Local API
    if (url.pathname.startsWith('/api/local/') && req.method === 'GET') {
      if (url.pathname === '/api/local/stats') { handleLocalStats(req, res); return; }
      if (url.pathname === '/api/local/milestones') { handleLocalMilestones(req, res); return; }
      if (url.pathname === '/api/local/config') { handleLocalConfig(req, res); return; }
    }
    if (url.pathname === '/api/local/sync' && req.method === 'POST') {
      await handleLocalSync(req, res);
      return;
    }

    // CORS preflight
    if (url.pathname.startsWith('/api/local/') && req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    // Only /mcp is routed beyond here
    if (url.pathname !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Not found' }));
      return;
    }

    try {
      if (req.method === 'POST') {
        const body = await parseBody(req);
        const sid = req.headers['mcp-session-id'] as string | undefined;

        if (sid && sessions.has(sid)) {
          // Existing session
          resetIdleTimer(sid);
          await sessions.get(sid)!.transport.handleRequest(req, res, body);
        } else if (sid && !sessions.has(sid)) {
          // Stale/unknown session ID — return 404 per MCP spec so client re-initializes
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32000, message: 'Session not found' },
            id: null,
          }));
        } else if (!sid && isInitializeRequest(body)) {
          // New session
          const sessionState = new SessionState();
          try {
            sessionState.initializeKeystore();
          } catch { /* signingAvailable remains false */ }

          const mcpServer = new McpServer({
            name: 'UseAI',
            version: VERSION,
          });

          registerTools(mcpServer, sessionState);

          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (newSid: string) => {
              // Detect client from MCP initialize handshake
              const clientInfo = mcpServer.server.getClientVersion();
              if (clientInfo?.name) {
                sessionState.setClient(normalizeMcpClientName(clientInfo.name));
              }

              const idleTimer = setTimeout(async () => {
                await cleanupSession(newSid);
              }, IDLE_TIMEOUT_MS);

              sessions.set(newSid, {
                transport,
                server: mcpServer,
                session: sessionState,
                idleTimer,
              });
            },
          });

          transport.onclose = () => {
            const closedSid = transport.sessionId;
            if (closedSid && sessions.has(closedSid)) {
              const active = sessions.get(closedSid)!;
              clearTimeout(active.idleTimer);
              autoSealSession(active);
              sessions.delete(closedSid);
            }
          };

          await mcpServer.connect(transport);
          await transport.handleRequest(req, res, body);
        } else {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32000, message: 'Bad Request: No valid session ID provided' },
            id: null,
          }));
        }
      } else if (req.method === 'GET') {
        // SSE stream for server-initiated messages
        const sid = req.headers['mcp-session-id'] as string | undefined;
        if (!sid || !sessions.has(sid)) {
          res.writeHead(sid ? 404 : 400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: sid ? 'Session not found' : 'Missing session ID' }));
          return;
        }
        resetIdleTimer(sid);
        await sessions.get(sid)!.transport.handleRequest(req, res);
      } else if (req.method === 'DELETE') {
        // Explicit session close
        const sid = req.headers['mcp-session-id'] as string | undefined;
        if (!sid || !sessions.has(sid)) {
          res.writeHead(sid ? 404 : 400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: sid ? 'Session not found' : 'Missing session ID' }));
          return;
        }
        await sessions.get(sid)!.transport.handleRequest(req, res);
      } else {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Method not allowed' }));
      }
    } catch (error) {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal server error' },
          id: null,
        }));
      }
    }
  });

  // Write PID file
  const pidData = JSON.stringify({
    pid: process.pid,
    port: listenPort,
    started_at: new Date().toISOString(),
  });
  writeFileSync(DAEMON_PID_FILE, pidData + '\n');

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    // Seal all active sessions
    for (const [sid] of sessions) {
      await cleanupSession(sid);
    }

    // Remove PID file
    try {
      if (existsSync(DAEMON_PID_FILE)) {
        unlinkSync(DAEMON_PID_FILE);
      }
    } catch { /* ignore */ }

    server.close(() => {
      process.exit(0);
    });

    // Force exit after 5 seconds if server.close hangs
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  server.listen(listenPort, '127.0.0.1', () => {
    console.log(`UseAI daemon listening on http://127.0.0.1:${listenPort}`);
    console.log(`PID: ${process.pid}`);
  });
}
