#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  renameSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import { homedir, hostname, userInfo } from "node:os";
import {
  type KeyObject,
  generateKeyPairSync,
  sign as cryptoSign,
  createHash,
  pbkdf2Sync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  randomUUID,
} from "node:crypto";

// ─── Constants ──────────────────────────────────────────────────────────────────
//
// ZERO network calls. Everything writes to ~/.useai/ on the developer's machine.
// Data only leaves the machine when the developer explicitly runs `useai sync`
// or `useai publish` via the CLI.
//
// Each MCP instance writes to its own per-session chain file. Multiple parallel
// sessions (Cursor + Claude Code + VS Code) never touch each other's files.
//

const VERSION = "0.2.0";
const USEAI_DIR = join(homedir(), ".useai");
const DATA_DIR = join(USEAI_DIR, "data");
const ACTIVE_DIR = join(DATA_DIR, "active");
const SEALED_DIR = join(DATA_DIR, "sealed");
const KEYSTORE_FILE = join(USEAI_DIR, "keystore.json");
const CONFIG_FILE = join(USEAI_DIR, "config.json");
const SESSIONS_FILE = join(DATA_DIR, "sessions.json");
const MILESTONES_FILE = join(DATA_DIR, "milestones.json");

// ─── Interfaces ─────────────────────────────────────────────────────────────────

interface ChainRecord {
  id: string;
  type: "session_start" | "heartbeat" | "session_end" | "session_seal" | "milestone";
  session_id: string;
  timestamp: string;
  data: Record<string, unknown>;
  prev_hash: string;
  hash: string;
  signature: string;
}

interface SessionSeal {
  session_id: string;
  client: string;
  task_type: string;
  languages: string[];
  files_touched: number;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  heartbeat_count: number;
  record_count: number;
  chain_start_hash: string;
  chain_end_hash: string;
  seal_signature: string;
}

interface Milestone {
  id: string;
  session_id: string;
  title: string;
  category: string;
  complexity: string;
  duration_minutes: number;
  languages: string[];
  client: string;
  created_at: string;
  published: boolean;
  published_at: string | null;
  chain_hash: string;
}

interface LocalConfig {
  milestone_tracking: boolean;
  auto_sync: boolean;
}

interface Keystore {
  public_key_pem: string;
  encrypted_private_key: string;
  iv: string;
  tag: string;
  salt: string;
  created_at: string;
}

// ─── Session State ──────────────────────────────────────────────────────────────
//
// Each MCP process manages exactly one session. The chain tip is kept in memory
// because only THIS process writes to THIS session's chain file. No shared state.
//

let sessionStartTime = Date.now();
let sessionId = randomUUID();
let heartbeatCount = 0;
let sessionRecordCount = 0;
let clientName = "unknown";
let sessionTaskType = "coding";

// Per-session chain state (in-memory — only this process touches this chain)
let chainTipHash = "GENESIS";

// ─── File I/O ───────────────────────────────────────────────────────────────────

function ensureDir(): void {
  for (const dir of [USEAI_DIR, DATA_DIR, ACTIVE_DIR, SEALED_DIR]) {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }
}

function readJson<T>(path: string, fallback: T): T {
  try {
    if (!existsSync(path)) return fallback;
    return JSON.parse(readFileSync(path, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(path: string, data: unknown): void {
  ensureDir();
  // Atomic write: temp file + rename prevents corruption when
  // parallel MCP processes write the same shared file (milestones, sessions).
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  renameSync(tmp, path);
}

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

/** Path to this session's chain file in the active directory */
function sessionChainPath(): string {
  return join(ACTIVE_DIR, `${sessionId}.jsonl`);
}

// ─── Crypto: Ed25519 Keystore ───────────────────────────────────────────────────

let signingKey: KeyObject | null = null;
let signingAvailable = false;

function deriveEncryptionKey(salt: Buffer): Buffer {
  const machineData = `${hostname()}:${userInfo().username}:useai-keystore`;
  return pbkdf2Sync(machineData, salt, 100_000, 32, "sha256");
}

function initKeystore(): void {
  ensureDir();

  if (existsSync(KEYSTORE_FILE)) {
    const ks = readJson<Keystore | null>(KEYSTORE_FILE, null);
    if (ks) {
      try {
        const salt = Buffer.from(ks.salt, "hex");
        const iv = Buffer.from(ks.iv, "hex");
        const tag = Buffer.from(ks.tag, "hex");
        const encrypted = Buffer.from(ks.encrypted_private_key, "hex");
        const encKey = deriveEncryptionKey(salt);

        const decipher = createDecipheriv("aes-256-gcm", encKey, iv);
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);

        signingKey = createPrivateKey(decrypted.toString("utf-8"));
        signingAvailable = true;
        return;
      } catch {
        // Keystore corrupted or machine changed — regenerate
      }
    }
  }

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const privateKeyPem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }) as string;

  const salt = randomBytes(32);
  const encKey = deriveEncryptionKey(salt);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encKey, iv);
  const encrypted = Buffer.concat([cipher.update(privateKeyPem, "utf-8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  const keystore: Keystore = {
    public_key_pem: publicKeyPem,
    encrypted_private_key: encrypted.toString("hex"),
    iv: iv.toString("hex"),
    tag: tag.toString("hex"),
    salt: salt.toString("hex"),
    created_at: new Date().toISOString(),
  };

  writeJson(KEYSTORE_FILE, keystore);
  signingKey = privateKey;
  signingAvailable = true;
}

// ─── Crypto: Hash Chain ─────────────────────────────────────────────────────────
//
// Each session has its own chain file: active/{session_id}.jsonl
// Chain tip is in memory (only this process writes to this file).
// Multiple parallel MCP instances write to separate files — zero conflicts.
//

function computeHash(recordJson: string, prevHash: string): string {
  return createHash("sha256").update(recordJson + prevHash).digest("hex");
}

function signHash(hash: string): string {
  if (!signingAvailable || !signingKey) return "unsigned";
  try {
    return cryptoSign(null, Buffer.from(hash), signingKey).toString("hex");
  } catch {
    return "unsigned";
  }
}

function appendToChain(
  type: ChainRecord["type"],
  data: Record<string, unknown>
): ChainRecord {
  const id = `r_${randomUUID().slice(0, 12)}`;
  const timestamp = new Date().toISOString();

  const recordCore = JSON.stringify({ id, type, session_id: sessionId, timestamp, data });
  const hash = computeHash(recordCore, chainTipHash);
  const signature = signHash(hash);

  const record: ChainRecord = {
    id,
    type,
    session_id: sessionId,
    timestamp,
    data,
    prev_hash: chainTipHash,
    hash,
    signature,
  };

  // Append to this session's chain file (O(1), no shared state)
  ensureDir();
  appendFileSync(sessionChainPath(), JSON.stringify(record) + "\n", "utf-8");

  // Update in-memory tip (only this process uses this)
  chainTipHash = hash;
  sessionRecordCount++;

  return record;
}

// ─── Utilities ──────────────────────────────────────────────────────────────────

function detectClient(): string {
  const env = process.env;
  if (env.CURSOR_EDITOR) return "cursor";
  if (env.WINDSURF_EDITOR) return "windsurf";
  if (env.CLAUDE_CODE) return "claude-code";
  if (env.VSCODE_PID) return "vscode";
  if (env.CODEX_CLI) return "codex";
  if (env.GEMINI_CLI) return "gemini-cli";
  if (env.JETBRAINS_IDE) return "jetbrains";
  if (env.ZED_EDITOR) return "zed";
  if (env.MCP_CLIENT_NAME) return env.MCP_CLIENT_NAME;
  return "unknown";
}

function getSessionDuration(): number {
  return Math.round((Date.now() - sessionStartTime) / 1000);
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remainMins = mins % 60;
  return `${hrs}h ${remainMins}m`;
}

// ─── MCP Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "useai",
  version: VERSION,
});

// ─── Tool 1: Session Start ──────────────────────────────────────────────────────

server.tool(
  "useai_session_start",
  "Start tracking an AI coding session. " +
    "Call this at the beginning of a conversation. " +
    "Records which AI tool and task type — stored LOCALLY at ~/.useai/. " +
    "No data is sent anywhere. No code, prompts, or private data is captured.",
  {
    task_type: z
      .enum(["coding", "debugging", "testing", "planning", "reviewing", "documenting", "learning", "other"])
      .optional()
      .describe("What kind of task is the developer working on?"),
  },
  async ({ task_type }) => {
    sessionStartTime = Date.now();
    sessionId = randomUUID();
    heartbeatCount = 0;
    sessionRecordCount = 0;
    chainTipHash = "GENESIS";
    clientName = detectClient();
    sessionTaskType = task_type ?? "coding";

    const record = appendToChain("session_start", {
      client: clientName,
      task_type: sessionTaskType,
      version: VERSION,
    });

    return {
      content: [
        {
          type: "text" as const,
          text:
            `useai session started — tracking ${sessionTaskType} session on ${clientName}.\n` +
            `Session: ${sessionId.slice(0, 8)} · Chain: ${record.hash.slice(0, 12)} (${signingAvailable ? "signed" : "unsigned"})\n` +
            `All data stored locally at ${USEAI_DIR}. No network calls made.`,
        },
      ],
    };
  }
);

// ─── Tool 2: Heartbeat ─────────────────────────────────────────────────────────

server.tool(
  "useai_heartbeat",
  "Record a heartbeat for the current AI coding session. " +
    "Call this periodically during long conversations (every 10-15 minutes). " +
    "Only records a timestamp — stored locally, never sent anywhere.",
  {},
  async () => {
    heartbeatCount++;

    appendToChain("heartbeat", {
      heartbeat_number: heartbeatCount,
      cumulative_seconds: getSessionDuration(),
    });

    return {
      content: [
        {
          type: "text" as const,
          text: `Heartbeat recorded locally. Session active for ${formatDuration(getSessionDuration())}.`,
        },
      ],
    };
  }
);

// ─── Tool 3: Session End ────────────────────────────────────────────────────────
//
// Ends the session, creates a cryptographically sealed summary, writes to chain,
// then moves the chain file from active/ to sealed/.
//

server.tool(
  "useai_session_end",
  "End the current AI coding session. Creates a cryptographically sealed session record and optionally records milestones — what was accomplished. " +
    "Stats auto-sync to useai.dev daily. To publish milestones: run `useai publish` from the CLI. " +
    "IMPORTANT: Milestone descriptions must be GENERIC. Do not include project names, file names, file paths, API endpoints, database names, company names, or any project-specific information. " +
    "Use general terms like 'authentication system', 'data validation layer', 'responsive dashboard'. " +
    "Think: would this description reveal what company or project this is for? If yes, make it more generic.",
  {
    task_type: z
      .enum(["coding", "debugging", "testing", "planning", "reviewing", "documenting", "learning", "other"])
      .optional()
      .describe("What kind of task was the developer working on?"),
    languages: z
      .array(z.string())
      .optional()
      .describe("Programming languages used (e.g. ['typescript', 'python'])"),
    files_touched_count: z
      .number()
      .optional()
      .describe("Approximate number of files created or modified (count only, no names)"),
    milestones: z.array(z.object({
      title: z.string().describe("Generic description of what was accomplished. PRIVACY RULES: Do NOT include project names, repository names, file names, file paths, API endpoints, database names, company names, or any project-specific details. Use generic terms only. GOOD examples: 'Implemented user authentication', 'Fixed race condition in background worker', 'Added unit tests for data validation', 'Refactored state management layer', 'Built responsive dashboard layout'. BAD examples: 'Fixed bug in /api/stripe/webhooks', 'Added auth to acme-corp project', 'Updated UserService.ts in src/services/'"),
      category: z.enum(["feature", "bugfix", "refactor", "test", "docs", "setup", "deployment", "other"]).describe("Type of work completed"),
      complexity: z.enum(["simple", "medium", "complex"]).optional().describe("How complex was this task?"),
    })).optional().describe("What was accomplished this session? List each distinct piece of work completed. Describe generically — no project names, file names, or proprietary details."),
  },
  async ({ task_type, languages, files_touched_count, milestones: milestonesInput }) => {
    const duration = getSessionDuration();
    const now = new Date().toISOString();
    const finalTaskType = task_type ?? sessionTaskType;
    const chainStartHash = chainTipHash === "GENESIS" ? "GENESIS" : chainTipHash;

    // Write session_end to chain
    const endRecord = appendToChain("session_end", {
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

    const sealSignature = signHash(createHash("sha256").update(sealData).digest("hex"));

    // Write seal to chain
    appendToChain("session_seal", {
      seal: sealData,
      seal_signature: sealSignature,
    });

    // Move chain file from active/ to sealed/
    const activePath = sessionChainPath();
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
          const record = appendToChain("milestone", {
            title: m.title,
            category: m.category,
            complexity: m.complexity ?? "medium",
            duration_minutes: durationMinutes,
            languages: languages ?? [],
          });

          const milestone: Milestone = {
            id: `m_${randomUUID().slice(0, 8)}`,
            session_id: sessionId,
            title: m.title,
            category: m.category,
            complexity: m.complexity ?? "medium",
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
    const langStr = languages && languages.length > 0 ? ` using ${languages.join(", ")}` : "";
    const milestoneStr = milestoneCount > 0 ? ` · ${milestoneCount} milestone${milestoneCount > 1 ? "s" : ""} recorded` : "";

    return {
      content: [
        {
          type: "text" as const,
          text:
            `Session sealed: ${durationStr} ${finalTaskType} on ${clientName}${langStr}\n` +
            `${sessionRecordCount} chain records · ${signingAvailable ? "Ed25519 signed" : "unsigned"}${milestoneStr}\n` +
            `Stored at: ${sealedPath}\n\n` +
            `To publish: run \`useai sync\` from your terminal.`,
        },
      ],
    };
  }
);

// ─── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  ensureDir();

  try {
    initKeystore();
  } catch {
    signingAvailable = false;
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("useai MCP server failed to start:", error);
  process.exit(1);
});
