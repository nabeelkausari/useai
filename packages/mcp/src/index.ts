#!/usr/bin/env node

// CLI mode: handle setup commands before MCP server initialization
if (process.argv[2] === 'mcp') {
  const { runSetup } = await import('./setup.js');
  await runSetup(process.argv.slice(3));
  process.exit(0);
}

// ── MCP Server mode ───────────────────────────────────────────────────────────

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

import {
  VERSION,
  USEAI_DIR,
  ACTIVE_DIR,
  SEALED_DIR,
  CONFIG_FILE,
  SESSIONS_FILE,
  MILESTONES_FILE,
  ensureDir,
  readJson,
  writeJson,
  formatDuration,
  detectClient,
  signHash,
} from '@useai/shared';
import type { SessionSeal, Milestone, LocalConfig } from '@useai/shared';

import {
  sessionId,
  sessionStartTime,
  heartbeatCount,
  sessionRecordCount,
  clientName,
  sessionTaskType,
  chainTipHash,
  signingKey,
  signingAvailable,
  resetSession,
  setClient,
  setTaskType,
  incrementHeartbeat,
  getSessionDuration,
  initializeKeystore,
  appendToChain,
} from './session.js';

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

// ── MCP Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: 'UseAI',
  version: VERSION,
});

// ── Tool 1: Session Start ──────────────────────────────────────────────────────

server.tool(
  'useai_session_start',
  'Start tracking an AI coding session. ' +
    'Call this at the beginning of a conversation. ' +
    'Records which AI tool and task type — stored LOCALLY at ~/.useai/. ' +
    'No data is sent anywhere. No code, prompts, or private data is captured.',
  {
    task_type: z
      .enum(['coding', 'debugging', 'testing', 'planning', 'reviewing', 'documenting', 'learning', 'other'])
      .optional()
      .describe('What kind of task is the developer working on?'),
  },
  async ({ task_type }) => {
    resetSession();
    setClient(detectClient());
    setTaskType(task_type ?? 'coding');

    const record = appendToChain('session_start', {
      client: clientName,
      task_type: sessionTaskType,
      version: VERSION,
    });

    return {
      content: [
        {
          type: 'text' as const,
          text:
            `useai session started — tracking ${sessionTaskType} session on ${clientName}.\n` +
            `Session: ${sessionId.slice(0, 8)} · Chain: ${record.hash.slice(0, 12)} (${signingAvailable ? 'signed' : 'unsigned'})\n` +
            `All data stored locally at ${USEAI_DIR}. No network calls made.`,
        },
      ],
    };
  },
);

// ── Tool 2: Heartbeat ──────────────────────────────────────────────────────────

server.tool(
  'useai_heartbeat',
  'Record a heartbeat for the current AI coding session. ' +
    'Call this periodically during long conversations (every 10-15 minutes). ' +
    'Only records a timestamp — stored locally, never sent anywhere.',
  {},
  async () => {
    incrementHeartbeat();

    appendToChain('heartbeat', {
      heartbeat_number: heartbeatCount,
      cumulative_seconds: getSessionDuration(),
    });

    return {
      content: [
        {
          type: 'text' as const,
          text: `Heartbeat recorded locally. Session active for ${formatDuration(getSessionDuration())}.`,
        },
      ],
    };
  },
);

// ── Tool 3: Session End ────────────────────────────────────────────────────────
//
// Ends the session, creates a cryptographically sealed summary, writes to chain,
// then moves the chain file from active/ to sealed/.
//

server.tool(
  'useai_session_end',
  'End the current AI coding session. Creates a cryptographically sealed session record and optionally records milestones — what was accomplished. ' +
    'Stats auto-sync to useai.dev daily. To publish milestones: run `useai publish` from the CLI. ' +
    'IMPORTANT: Milestone descriptions must be GENERIC. Do not include project names, file names, file paths, API endpoints, database names, company names, or any project-specific information. ' +
    'Use general terms like \'authentication system\', \'data validation layer\', \'responsive dashboard\'. ' +
    'Think: would this description reveal what company or project this is for? If yes, make it more generic.',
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
      title: z.string().describe("Generic description of what was accomplished. PRIVACY RULES: Do NOT include project names, repository names, file names, file paths, API endpoints, database names, company names, or any project-specific details. Use generic terms only. GOOD examples: 'Implemented user authentication', 'Fixed race condition in background worker', 'Added unit tests for data validation', 'Refactored state management layer', 'Built responsive dashboard layout'. BAD examples: 'Fixed bug in /api/stripe/webhooks', 'Added auth to acme-corp project', 'Updated UserService.ts in src/services/'"),
      category: z.enum(['feature', 'bugfix', 'refactor', 'test', 'docs', 'setup', 'deployment', 'other']).describe('Type of work completed'),
      complexity: z.enum(['simple', 'medium', 'complex']).optional().describe('How complex was this task?'),
    })).optional().describe('What was accomplished this session? List each distinct piece of work completed. Describe generically — no project names, file names, or proprietary details.'),
  },
  async ({ task_type, languages, files_touched_count, milestones: milestonesInput }) => {
    const duration = getSessionDuration();
    const now = new Date().toISOString();
    const finalTaskType = task_type ?? sessionTaskType;
    const chainStartHash = chainTipHash === 'GENESIS' ? 'GENESIS' : chainTipHash;

    // Write session_end to chain
    const endRecord = appendToChain('session_end', {
      duration_seconds: duration,
      task_type: finalTaskType,
      languages: languages ?? [],
      files_touched: files_touched_count ?? 0,
      heartbeat_count: heartbeatCount,
    });

    // Create session seal
    const sealData = JSON.stringify({
      session_id: sessionId,
      client: clientName,
      task_type: finalTaskType,
      languages: languages ?? [],
      files_touched: files_touched_count ?? 0,
      started_at: new Date(sessionStartTime).toISOString(),
      ended_at: now,
      duration_seconds: duration,
      heartbeat_count: heartbeatCount,
      record_count: sessionRecordCount,
      chain_end_hash: endRecord.hash,
    });

    const sealSignature = signHash(
      createHash('sha256').update(sealData).digest('hex'),
      signingKey,
    );

    // Write seal to chain
    appendToChain('session_seal', {
      seal: sealData,
      seal_signature: sealSignature,
    });

    // Move chain file from active/ to sealed/
    const activePath = join(ACTIVE_DIR, `${sessionId}.jsonl`);
    const sealedPath = join(SEALED_DIR, `${sessionId}.jsonl`);
    try {
      if (existsSync(activePath)) {
        renameSync(activePath, sealedPath);
      }
    } catch {
      // If rename fails (cross-device, permissions), file stays in active/
      // CLI can handle cleanup later
    }

    // Append seal to sessions index
    const seal: SessionSeal = {
      session_id: sessionId,
      client: clientName,
      task_type: finalTaskType,
      languages: languages ?? [],
      files_touched: files_touched_count ?? 0,
      started_at: new Date(sessionStartTime).toISOString(),
      ended_at: now,
      duration_seconds: duration,
      heartbeat_count: heartbeatCount,
      record_count: sessionRecordCount,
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
          const record = appendToChain('milestone', {
            title: m.title,
            category: m.category,
            complexity: m.complexity ?? 'medium',
            duration_minutes: durationMinutes,
            languages: languages ?? [],
          });

          const milestone: Milestone = {
            id: `m_${randomUUID().slice(0, 8)}`,
            session_id: sessionId,
            title: m.title,
            category: m.category,
            complexity: m.complexity ?? 'medium',
            duration_minutes: durationMinutes,
            languages: languages ?? [],
            client: clientName,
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
            `Session sealed: ${durationStr} ${finalTaskType} on ${clientName}${langStr}\n` +
            `${sessionRecordCount} chain records · ${signingAvailable ? 'Ed25519 signed' : 'unsigned'}${milestoneStr}\n` +
            `Stored at: ${sealedPath}\n\n` +
            'To publish: run `useai sync` from your terminal.',
        },
      ],
    };
  },
);

// ── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  ensureDir();

  try {
    initializeKeystore();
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
