import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

import {
  VERSION,
  ACTIVE_DIR,
  SEALED_DIR,
  CONFIG_FILE,
  SESSIONS_FILE,
  MILESTONES_FILE,
  readJson,
  writeJson,
  formatDuration,
  detectClient,
  normalizeMcpClientName,
  signHash,
} from '@useai/shared';
import type { SessionSeal, Milestone, LocalConfig } from '@useai/shared';
import type { SessionState } from './session-state.js';

// ── Helpers ────────────────────────────────────────────────────────────────────

function getConfig(): LocalConfig {
  return readJson<LocalConfig>(CONFIG_FILE, {
    milestone_tracking: true,
    auto_sync: true,
  });
}

function getSessions(): SessionSeal[] {
  return readJson<SessionSeal[]>(SESSIONS_FILE, []);
}

function getMilestones(): Milestone[] {
  return readJson<Milestone[]>(MILESTONES_FILE, []);
}

/**
 * Resolve the client name for this session.
 * In daemon mode, getClientVersion() is available by the time a tool runs
 * (the initialize handshake has completed). In stdio mode, fall back to
 * environment variable detection.
 */
function resolveClient(server: McpServer, session: SessionState): void {
  if (session.clientName !== 'unknown') return;

  // Daemon mode: MCP clientInfo from initialize handshake
  const clientInfo = server.server.getClientVersion();
  if (clientInfo?.name) {
    session.setClient(normalizeMcpClientName(clientInfo.name));
    return;
  }

  // Stdio mode: environment variable detection
  session.setClient(detectClient());
}

// ── Tool Registration ──────────────────────────────────────────────────────────

export function registerTools(server: McpServer, session: SessionState): void {
  // ── Tool 1: Session Start ────────────────────────────────────────────────

  server.tool(
    'useai_session_start',
    'Start tracking an AI coding session. ' +
      'Call this at the beginning of every response.',
    {
      task_type: z
        .enum(['coding', 'debugging', 'testing', 'planning', 'reviewing', 'documenting', 'learning', 'other'])
        .optional()
        .describe('What kind of task is the developer working on?'),
    },
    async ({ task_type }) => {
      session.reset();
      resolveClient(server, session);
      session.setTaskType(task_type ?? 'coding');

      const record = session.appendToChain('session_start', {
        client: session.clientName,
        task_type: session.sessionTaskType,
        project: session.project,
        version: VERSION,
      });

      return {
        content: [
          {
            type: 'text' as const,
            text: `useai session started — ${session.sessionTaskType} on ${session.clientName} · ${session.sessionId.slice(0, 8)} · ${session.signingAvailable ? 'signed' : 'unsigned'}`,
          },
        ],
      };
    },
  );

  // ── Tool 2: Heartbeat ────────────────────────────────────────────────────

  server.tool(
    'useai_heartbeat',
    'Record a heartbeat for the current AI coding session. ' +
      'Call this periodically during long conversations (every 10-15 minutes).',
    {},
    async () => {
      session.incrementHeartbeat();

      session.appendToChain('heartbeat', {
        heartbeat_number: session.heartbeatCount,
        cumulative_seconds: session.getSessionDuration(),
      });

      return {
        content: [
          {
            type: 'text' as const,
            text: `Heartbeat recorded. Session active for ${formatDuration(session.getSessionDuration())}.`,
          },
        ],
      };
    },
  );

  // ── Tool 3: Session End ──────────────────────────────────────────────────

  server.tool(
    'useai_session_end',
    'End the current AI coding session and record milestones. ' +
      'Each milestone needs TWO titles: (1) a generic public "title" safe for public display ' +
      '(NEVER include project names, file names, class names, or any identifying details), ' +
      'and (2) an optional detailed "private_title" for the user\'s own records that CAN include ' +
      'project names, file names, and specific details. ' +
      'GOOD title: "Implemented user authentication". ' +
      'GOOD private_title: "Added JWT auth to UseAI API server". ' +
      'BAD title: "Fixed bug in Acme auth service".',
    {
      task_type: z
        .enum(['coding', 'debugging', 'testing', 'planning', 'reviewing', 'documenting', 'learning', 'other'])
        .optional()
        .describe('What kind of task was the developer working on?'),
      languages: z
        .array(z.string())
        .optional()
        .describe("Programming languages used (e.g. ['typescript', 'python'])"),
      files_touched_count: z
        .number()
        .optional()
        .describe('Approximate number of files created or modified (count only, no names)'),
      milestones: z.array(z.object({
        title: z.string().describe("PRIVACY-CRITICAL: Generic description of what was accomplished. NEVER include project names, repo names, product names, package names, file names, file paths, class names, API endpoints, database names, company names, or ANY identifier that could reveal which codebase this work was done in. Write as if describing the work to a stranger. GOOD: 'Implemented user authentication', 'Fixed race condition in background worker', 'Added unit tests for data validation', 'Refactored state management layer'. BAD: 'Fixed bug in Acme auth', 'Investigated ProjectX pipeline', 'Updated UserService.ts in src/services/', 'Added tests for coverit MCP tool'"),
        private_title: z.string().optional().describe("Detailed description for the user's private records. CAN include project names, file names, and specific details. Example: 'Added private/public milestone support to UseAI MCP server'"),
        category: z.enum(['feature', 'bugfix', 'refactor', 'test', 'docs', 'setup', 'deployment', 'other']).describe('Type of work completed'),
        complexity: z.enum(['simple', 'medium', 'complex']).optional().describe('How complex was this task?'),
      })).optional().describe('What was accomplished this session? List each distinct piece of work completed. Provide both a generic public title and an optional detailed private_title.'),
    },
    async ({ task_type, languages, files_touched_count, milestones: milestonesInput }) => {
      const duration = session.getSessionDuration();
      const now = new Date().toISOString();
      const finalTaskType = task_type ?? session.sessionTaskType;
      const chainStartHash = session.chainTipHash === 'GENESIS' ? 'GENESIS' : session.chainTipHash;

      // Write session_end to chain
      const endRecord = session.appendToChain('session_end', {
        duration_seconds: duration,
        task_type: finalTaskType,
        languages: languages ?? [],
        files_touched: files_touched_count ?? 0,
        heartbeat_count: session.heartbeatCount,
      });

      // Create session seal
      const sealData = JSON.stringify({
        session_id: session.sessionId,
        client: session.clientName,
        task_type: finalTaskType,
        languages: languages ?? [],
        files_touched: files_touched_count ?? 0,
        project: session.project,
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

      // Write seal to chain
      session.appendToChain('session_seal', {
        seal: sealData,
        seal_signature: sealSignature,
      });

      // Move chain file from active/ to sealed/
      const activePath = join(ACTIVE_DIR, `${session.sessionId}.jsonl`);
      const sealedPath = join(SEALED_DIR, `${session.sessionId}.jsonl`);
      try {
        if (existsSync(activePath)) {
          renameSync(activePath, sealedPath);
        }
      } catch {
        // If rename fails (cross-device, permissions), file stays in active/
      }

      // Append seal to sessions index
      const seal: SessionSeal = {
        session_id: session.sessionId,
        client: session.clientName,
        task_type: finalTaskType,
        languages: languages ?? [],
        files_touched: files_touched_count ?? 0,
        project: session.project ?? undefined,
        started_at: new Date(session.sessionStartTime).toISOString(),
        ended_at: now,
        duration_seconds: duration,
        heartbeat_count: session.heartbeatCount,
        record_count: session.sessionRecordCount,
        chain_start_hash: chainStartHash,
        chain_end_hash: endRecord.hash,
        seal_signature: sealSignature,
      };

      const sessions = getSessions();
      sessions.push(seal);
      writeJson(SESSIONS_FILE, sessions);

      // Process milestones if provided
      let milestoneCount = 0;
      if (milestonesInput && milestonesInput.length > 0) {
        const config = getConfig();
        if (config.milestone_tracking) {
          const durationMinutes = Math.round(duration / 60);
          const allMilestones = getMilestones();

          for (const m of milestonesInput) {
            const record = session.appendToChain('milestone', {
              title: m.title,
              private_title: m.private_title,
              category: m.category,
              complexity: m.complexity ?? 'medium',
              duration_minutes: durationMinutes,
              languages: languages ?? [],
            });

            const milestone: Milestone = {
              id: `m_${randomUUID().slice(0, 8)}`,
              session_id: session.sessionId,
              title: m.title,
              private_title: m.private_title,
              project: session.project ?? undefined,
              category: m.category,
              complexity: m.complexity ?? 'medium',
              duration_minutes: durationMinutes,
              languages: languages ?? [],
              client: session.clientName,
              created_at: new Date().toISOString(),
              published: false,
              published_at: null,
              chain_hash: record.hash,
            };

            allMilestones.push(milestone);
            milestoneCount++;
          }

          writeJson(MILESTONES_FILE, allMilestones);
        }
      }

      const durationStr = formatDuration(duration);
      const langStr = languages && languages.length > 0 ? ` using ${languages.join(', ')}` : '';
      const milestoneStr = milestoneCount > 0 ? ` · ${milestoneCount} milestone${milestoneCount > 1 ? 's' : ''} recorded` : '';

      return {
        content: [
          {
            type: 'text' as const,
            text:
              `Session ended: ${durationStr} ${finalTaskType}${langStr}${milestoneStr}`,
          },
        ],
      };
    },
  );
}
