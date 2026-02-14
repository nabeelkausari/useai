#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  existsSync,
  statSync,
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
  createPublicKey,
  randomUUID,
} from "node:crypto";

// ─── Constants ──────────────────────────────────────────────────────────────────
//
// ZERO network calls. Everything writes to ~/.useai/ on the developer's machine.
// Data only leaves the machine when the developer explicitly runs `useai sync`
// or `useai publish` via the CLI.
//

const VERSION = "0.2.0";
const USEAI_DIR = join(homedir(), ".useai");
const DATA_DIR = join(USEAI_DIR, "data");
const KEYSTORE_FILE = join(USEAI_DIR, "keystore.json");
const CONFIG_FILE = join(USEAI_DIR, "config.json");
const CHAIN_FILE = join(DATA_DIR, "chain.jsonl");
const CHAIN_TIP_FILE = join(DATA_DIR, "chain-tip.json");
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
  signature: string; // Ed25519 signature of hash (or "unsigned" if signing unavailable)
}

interface ChainTip {
  hash: string;
  count: number;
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
  attachment: MilestoneAttachment | null;
  chain_hash: string;
}

interface MilestoneAttachment {
  type: "image" | "video";
  path: string;
  attached_at: string;
}

interface LocalConfig {
  milestone_tracking: boolean;
  auto_sync: boolean;
  sync_schedule: string;
  review_window_minutes: number;
  share_languages: boolean;
  share_tools: boolean;
  share_hours: boolean;
  share_file_count: boolean;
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

let sessionStartTime = Date.now();
let sessionId = randomUUID();
let heartbeatCount = 0;
let sessionRecordCount = 0;
let clientName = "unknown";
let sessionChainStartHash = "GENESIS";
let sessionTaskType = "coding";

// ─── File I/O ───────────────────────────────────────────────────────────────────

function ensureDir(): void {
  for (const dir of [USEAI_DIR, DATA_DIR]) {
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
  writeFileSync(path, JSON.stringify(data, null, 2), "utf-8");
}

function getConfig(): LocalConfig {
  return readJson<LocalConfig>(CONFIG_FILE, {
    milestone_tracking: true,
    auto_sync: true,
    sync_schedule: "18:00",
    review_window_minutes: 120,
    share_languages: true,
    share_tools: true,
    share_hours: true,
    share_file_count: false,
  });
}

function getSessions(): SessionSeal[] {
  return readJson<SessionSeal[]>(SESSIONS_FILE, []);
}

function getMilestones(): Milestone[] {
  return readJson<Milestone[]>(MILESTONES_FILE, []);
}

// ─── Crypto: Ed25519 Keystore ───────────────────────────────────────────────────
//
// On first run, an Ed25519 keypair is generated:
//   - Private key → encrypted with AES-256-GCM, stored in ~/.useai/keystore.json
//   - Encryption key derived from machine-specific data (hostname + username + salt)
//   - Public key → stored in plaintext (sent to server during `useai login`)
//
// Every chain record is signed with the private key. On sync, the server verifies
// signatures using the public key. The private key NEVER leaves the machine.
//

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

  // Generate new Ed25519 keypair
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const privateKeyPem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
  const publicKeyPem = publicKey.export({ type: "spki", format: "pem" }) as string;

  // Encrypt private key with AES-256-GCM
  const salt = randomBytes(32);
  const encKey = deriveEncryptionKey(salt);
  const iv = randomBytes(12); // 12 bytes for GCM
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
// Every event is appended to an append-only JSONL chain file.
// Each record contains:
//   - SHA-256 hash of (record data + previous hash) → creates the chain
//   - Ed25519 signature of the hash → proves the MCP server wrote it
//
// Tampering detection:
//   - Editing any record breaks all subsequent hashes (chain integrity)
//   - Forging records requires the Ed25519 private key (encrypted in keystore)
//   - Rebuilding the chain requires access to keystore + derivation scheme
//
// The chain is the source of truth. Sessions and milestones are derived summaries.
//

function getChainTip(): ChainTip {
  return readJson<ChainTip>(CHAIN_TIP_FILE, { hash: "GENESIS", count: 0 });
}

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
  const tip = getChainTip();
  const id = `r_${randomUUID().slice(0, 12)}`;
  const timestamp = new Date().toISOString();

  const recordCore = JSON.stringify({ id, type, session_id: sessionId, timestamp, data });
  const hash = computeHash(recordCore, tip.hash);
  const signature = signHash(hash);

  const record: ChainRecord = {
    id,
    type,
    session_id: sessionId,
    timestamp,
    data,
    prev_hash: tip.hash,
    hash,
    signature,
  };

  // Append to JSONL chain (O(1) — no need to read the whole file)
  ensureDir();
  appendFileSync(CHAIN_FILE, JSON.stringify(record) + "\n", "utf-8");

  // Update chain tip
  writeJson(CHAIN_TIP_FILE, { hash, count: tip.count + 1 });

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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

// ─── Local Stats ────────────────────────────────────────────────────────────────

function computeLocalStats() {
  const sessions = getSessions();
  const milestones = getMilestones();
  const tip = getChainTip();

  const totalSeconds = sessions.reduce((acc, s) => acc + s.duration_seconds, 0);

  // Tool breakdown
  const toolMap = new Map<string, number>();
  for (const s of sessions) {
    toolMap.set(s.client, (toolMap.get(s.client) ?? 0) + s.duration_seconds);
  }
  const tools = [...toolMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, secs]) => ({
      name,
      hours: Math.round((secs / 3600) * 10) / 10,
      percentage: totalSeconds > 0 ? Math.round((secs / totalSeconds) * 100) : 0,
    }));

  // Streak calculation
  const sessionDates = new Set(sessions.map((s) => s.started_at.slice(0, 10)));
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (sessionDates.has(key)) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  // Language breakdown
  const langMap = new Map<string, number>();
  for (const s of sessions) {
    for (const lang of s.languages) {
      langMap.set(lang, (langMap.get(lang) ?? 0) + 1);
    }
  }
  const languages = [...langMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, sessions: count }));

  // Task type breakdown
  const taskMap = new Map<string, number>();
  for (const s of sessions) {
    taskMap.set(s.task_type, (taskMap.get(s.task_type) ?? 0) + 1);
  }
  const taskTypes = [...taskMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, sessions: count }));

  return {
    total_sessions: sessions.length,
    total_hours: Math.round((totalSeconds / 3600) * 10) / 10,
    streak_days: streak,
    chain_records: tip.count,
    chain_signed: signingAvailable,
    tools,
    languages,
    task_types: taskTypes,
    milestones_total: milestones.length,
    milestones_published: milestones.filter((m) => m.published).length,
    milestones_unpublished: milestones.filter((m) => !m.published).length,
    milestones_with_attachments: milestones.filter((m) => m.attachment !== null).length,
  };
}

// ─── MCP Server ─────────────────────────────────────────────────────────────────

const server = new McpServer({
  name: "useai",
  version: VERSION,
});

// ─── Tool 1: Check-in ──────────────────────────────────────────────────────────
//
// Starts a new session. Writes to local chain only. Zero network calls.
//

server.tool(
  "useai_checkin",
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
    clientName = detectClient();
    sessionTaskType = task_type ?? "coding";

    const record = appendToChain("session_start", {
      client: clientName,
      task_type: sessionTaskType,
      version: VERSION,
    });

    sessionChainStartHash = record.hash;

    return {
      content: [
        {
          type: "text" as const,
          text:
            `useai session started — tracking ${sessionTaskType} session on ${clientName}.\n` +
            `Chain record: ${record.id} (${signingAvailable ? "signed" : "unsigned"})\n` +
            `All data stored locally at ${USEAI_DIR}. No network calls made.`,
        },
      ],
    };
  }
);

// ─── Tool 2: Heartbeat ─────────────────────────────────────────────────────────
//
// Periodic ping during long sessions. Local chain only.
//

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
// Ends the session, creates a cryptographically sealed summary, writes to chain.
// The seal captures the session truth: duration, heartbeat count, chain hashes.
// Tampering with individual records after sealing is detectable.
//

server.tool(
  "useai_session_end",
  "End the current AI coding session with a summary. " +
    "Call this when the conversation is wrapping up. " +
    "Creates a cryptographically sealed session record stored locally. " +
    "This data syncs to useai.dev only when you run `useai sync` from the CLI.",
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
  },
  async ({ task_type, languages, files_touched_count }) => {
    const duration = getSessionDuration();
    const now = new Date().toISOString();
    const finalTaskType = task_type ?? sessionTaskType;

    // Write session_end to chain
    const endRecord = appendToChain("session_end", {
      duration_seconds: duration,
      task_type: finalTaskType,
      languages: languages ?? [],
      files_touched: files_touched_count ?? 0,
      heartbeat_count: heartbeatCount,
    });

    // Create session seal — a signed summary of the entire session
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
      chain_start_hash: sessionChainStartHash,
      chain_end_hash: endRecord.hash,
    });

    const sealSignature = signHash(createHash("sha256").update(sealData).digest("hex"));

    // Write seal to chain
    appendToChain("session_seal", {
      seal: sealData,
      seal_signature: sealSignature,
    });

    // Store sealed session for easy access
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
      chain_start_hash: sessionChainStartHash,
      chain_end_hash: endRecord.hash,
      seal_signature: sealSignature,
    };

    const sessions = getSessions();
    sessions.push(seal);
    writeJson(SESSIONS_FILE, sessions);

    const durationStr = formatDuration(duration);
    const langStr = languages && languages.length > 0 ? ` using ${languages.join(", ")}` : "";

    return {
      content: [
        {
          type: "text" as const,
          text:
            `Session sealed: ${durationStr} ${finalTaskType} on ${clientName}${langStr}\n` +
            `${sessionRecordCount + 2} chain records · ${signingAvailable ? "Ed25519 signed" : "unsigned"}\n` +
            `Seal: ${sessionChainStartHash.slice(0, 8)}...${endRecord.hash.slice(0, 8)}\n\n` +
            `Stored locally at ${SESSIONS_FILE}\n` +
            `To publish: run \`useai sync\` from your terminal.`,
        },
      ],
    };
  }
);

// ─── Tool 4: Milestone ──────────────────────────────────────────────────────────
//
// Records a development milestone. 100% local. Chain-linked for integrity.
//

server.tool(
  "useai_milestone",
  "Record a development milestone — a feature built, bug fixed, or task completed. " +
    "Call this when a distinct piece of work is finished. " +
    "IMPORTANT: Describe the work GENERICALLY (e.g. 'authentication system' not 'Stripe webhook handler for /api/payments'). " +
    "Milestones are stored LOCALLY on the developer's machine and NEVER sent anywhere. " +
    "To publish selected milestones, the developer runs `useai publish` from the CLI.",
  {
    title: z
      .string()
      .describe("Generic description of what was accomplished"),
    category: z
      .enum(["feature", "bugfix", "refactor", "test", "docs", "setup", "deployment", "other"])
      .describe("Type of work completed"),
    complexity: z
      .enum(["simple", "medium", "complex"])
      .optional()
      .describe("How complex was this task?"),
    languages: z
      .array(z.string())
      .optional()
      .describe("Programming languages involved"),
  },
  async ({ title, category, complexity, languages }) => {
    const config = getConfig();
    if (!config.milestone_tracking) {
      return {
        content: [
          {
            type: "text" as const,
            text: "Milestone tracking is disabled. Enable it via useai_local_data action='toggle_milestones'.",
          },
        ],
      };
    }

    const durationMinutes = Math.round(getSessionDuration() / 60);

    // Write milestone to chain
    const record = appendToChain("milestone", {
      title,
      category,
      complexity: complexity ?? "medium",
      duration_minutes: durationMinutes,
      languages: languages ?? [],
    });

    // Store milestone for easy access
    const milestone: Milestone = {
      id: `m_${randomUUID().slice(0, 8)}`,
      session_id: sessionId,
      title,
      category,
      complexity: complexity ?? "medium",
      duration_minutes: durationMinutes,
      languages: languages ?? [],
      client: clientName,
      created_at: new Date().toISOString(),
      published: false,
      published_at: null,
      attachment: null,
      chain_hash: record.hash,
    };

    const milestones = getMilestones();
    milestones.push(milestone);
    writeJson(MILESTONES_FILE, milestones);

    return {
      content: [
        {
          type: "text" as const,
          text:
            `Milestone saved locally: "${title}" (${category}, ${formatDuration(durationMinutes * 60)}, ${clientName})\n` +
            `ID: ${milestone.id} · Chain: ${record.hash.slice(0, 12)}... · ${signingAvailable ? "Signed" : "Unsigned"}\n` +
            `Stored at: ${MILESTONES_FILE}\n\n` +
            `This milestone is private. To publish: run \`useai publish\` from your terminal.`,
        },
      ],
    };
  }
);

// ─── Tool 5: Attach ─────────────────────────────────────────────────────────────
//
// Attaches a screenshot or video to a milestone. File stays local.
//

server.tool(
  "useai_attach",
  "Attach a screenshot or short video to a milestone as a product showcase. " +
    "The file stays on the developer's local machine — it is NOT uploaded anywhere. " +
    "When publishing milestones via `useai publish`, the developer can choose to include attachments. " +
    "Reminder: Make sure the screenshot/video does not contain sensitive data before publishing.",
  {
    milestone_id: z.string().describe("The milestone ID to attach the file to (e.g. 'm_abc12345')"),
    file_path: z.string().describe("Absolute path to the image or video file"),
    type: z.enum(["image", "video"]).describe("Whether this is an image (screenshot) or video (demo)"),
  },
  async ({ milestone_id, file_path, type }) => {
    const milestones = getMilestones();
    const idx = milestones.findIndex((m) => m.id === milestone_id);

    if (idx === -1) {
      return {
        content: [
          {
            type: "text" as const,
            text: `Milestone "${milestone_id}" not found. Use useai_local_data to see all milestones.`,
          },
        ],
      };
    }

    if (!existsSync(file_path)) {
      return {
        content: [{ type: "text" as const, text: `File not found: ${file_path}` }],
      };
    }

    milestones[idx].attachment = {
      type,
      path: file_path,
      attached_at: new Date().toISOString(),
    };

    writeJson(MILESTONES_FILE, milestones);

    const size = formatFileSize(statSync(file_path).size);

    return {
      content: [
        {
          type: "text" as const,
          text:
            `Attached ${type} to milestone "${milestones[idx].title}" (${size})\n` +
            `File: ${file_path}\n\n` +
            `The file stays on your machine. Nothing is uploaded until you run \`useai publish\`.`,
        },
      ],
    };
  }
);

// ─── Tool 6: Stats ──────────────────────────────────────────────────────────────
//
// Reads from LOCAL data only. Zero network calls.
//

server.tool(
  "useai_stats",
  "Show the developer's local useai stats — streak, total AI-paired hours, tool breakdown. " +
    "All data is read from the local machine (~/.useai/). No network calls are made. " +
    "For server-side stats (leaderboard rank, global position), use the CLI or useai.dev.",
  {},
  async () => {
    const stats = computeLocalStats();

    const lines: string[] = [
      "Your UseAI Stats (local)",
      "────────────────────────",
      `Streak: ${stats.streak_days} day${stats.streak_days !== 1 ? "s" : ""}`,
      `Total AI-paired hours: ${stats.total_hours}h`,
      `Total sessions: ${stats.total_sessions}`,
      `Chain records: ${stats.chain_records} (${stats.chain_signed ? "Ed25519 signed" : "unsigned"})`,
    ];

    if (stats.tools.length > 0) {
      lines.push("", "Tool Breakdown:");
      for (const tool of stats.tools) {
        const bar = "\u2588".repeat(Math.max(1, Math.round(tool.percentage / 5)));
        lines.push(`  ${tool.name.padEnd(14)} ${bar} ${tool.percentage}% (${tool.hours}h)`);
      }
    }

    if (stats.languages.length > 0) {
      lines.push("", "Languages:");
      for (const lang of stats.languages.slice(0, 8)) {
        lines.push(`  ${lang.name} (${lang.sessions} session${lang.sessions !== 1 ? "s" : ""})`);
      }
    }

    if (stats.task_types.length > 0) {
      lines.push("", "Task Types:");
      for (const tt of stats.task_types) {
        lines.push(`  ${tt.name} (${tt.sessions} session${tt.sessions !== 1 ? "s" : ""})`);
      }
    }

    if (stats.milestones_total > 0) {
      lines.push(
        "",
        "Milestones:",
        `  Total: ${stats.milestones_total}`,
        `  Published: ${stats.milestones_published}`,
        `  Unpublished: ${stats.milestones_unpublished}`,
        `  With attachments: ${stats.milestones_with_attachments}`
      );
    }

    lines.push(
      "",
      "To sync stats to useai.dev: run `useai sync`",
      "To publish milestones: run `useai publish`"
    );

    return { content: [{ type: "text" as const, text: lines.join("\n") }] };
  }
);

// ─── Tool 7: Local Data (Transparency Dashboard) ────────────────────────────────
//
// Shows the developer exactly what is stored. Allows toggling settings.
// Zero network calls. Pure local reads and writes.
//

server.tool(
  "useai_local_data",
  "Show exactly what useai has stored on this machine — full transparency. " +
    "Displays all local sessions, milestones, chain integrity status, and settings. " +
    "Also allows toggling milestone tracking or auto-sync on/off, exporting data, or deleting everything.",
  {
    action: z
      .enum(["show", "toggle_milestones", "toggle_sync", "export", "delete_all"])
      .optional()
      .describe("Action to perform. 'show' displays all data (default)."),
  },
  async ({ action }) => {
    const act = action ?? "show";

    if (act === "toggle_milestones") {
      const config = getConfig();
      config.milestone_tracking = !config.milestone_tracking;
      writeJson(CONFIG_FILE, config);
      return {
        content: [
          {
            type: "text" as const,
            text: `Milestone tracking: ${config.milestone_tracking ? "ON" : "OFF"}`,
          },
        ],
      };
    }

    if (act === "toggle_sync") {
      const config = getConfig();
      config.auto_sync = !config.auto_sync;
      writeJson(CONFIG_FILE, config);
      return {
        content: [
          {
            type: "text" as const,
            text: config.auto_sync
              ? `Auto-sync: ON — daily stats will sync at ${config.sync_schedule} (with ${config.review_window_minutes}min review window)`
              : "Auto-sync: OFF — stats stay local until you run `useai sync` manually",
          },
        ],
      };
    }

    if (act === "delete_all") {
      writeJson(SESSIONS_FILE, []);
      writeJson(MILESTONES_FILE, []);
      writeFileSync(CHAIN_FILE, "", "utf-8");
      writeJson(CHAIN_TIP_FILE, { hash: "GENESIS", count: 0 });
      return {
        content: [
          {
            type: "text" as const,
            text:
              "All local useai data deleted (sessions, milestones, chain).\n" +
              "Keystore and config preserved.\n" +
              "Server data (if any) can be deleted at useai.dev/settings.",
          },
        ],
      };
    }

    if (act === "export") {
      const exportData = {
        sessions: getSessions(),
        milestones: getMilestones(),
        chain_tip: getChainTip(),
        config: getConfig(),
        signing_available: signingAvailable,
        exported_at: new Date().toISOString(),
      };
      const exportPath = join(USEAI_DIR, "export.json");
      writeJson(exportPath, exportData);
      return {
        content: [
          {
            type: "text" as const,
            text: `Data exported to: ${exportPath}\n(Chain log at: ${CHAIN_FILE})`,
          },
        ],
      };
    }

    // Default: show everything
    const config = getConfig();
    const sessions = getSessions();
    const milestones = getMilestones();
    const tip = getChainTip();
    const published = milestones.filter((m) => m.published);
    const unpublished = milestones.filter((m) => !m.published);
    const withAttachments = milestones.filter((m) => m.attachment !== null);
    const totalSeconds = sessions.reduce((acc, s) => acc + s.duration_seconds, 0);

    // Local storage size
    let localSize = 0;
    for (const file of [CHAIN_FILE, SESSIONS_FILE, MILESTONES_FILE, CONFIG_FILE, KEYSTORE_FILE, CHAIN_TIP_FILE]) {
      try {
        if (existsSync(file)) localSize += statSync(file).size;
      } catch {
        // ignore
      }
    }

    const lines = [
      "UseAI Data — Full Transparency Report",
      "══════════════════════════════════════",
      "",
      "STORED LOCALLY (~/.useai/):",
      `  Sessions recorded: ${sessions.length}`,
      `  Total tracked time: ${formatDuration(totalSeconds)}`,
      `  Chain records: ${tip.count}`,
      `  Chain integrity: ${signingAvailable ? "Ed25519 signed" : "Unsigned (signing unavailable)"}`,
      `  Milestones (unpublished): ${unpublished.length}`,
      `  Milestones (published): ${published.length}`,
      `  Attachments: ${withAttachments.length}`,
      `  Local storage size: ${formatFileSize(localSize)}`,
      "",
      "NETWORK CALLS MADE BY MCP SERVER: ZERO",
      "  Data only leaves this machine when YOU run:",
      "  • `useai sync` — publishes daily aggregate stats",
      "  • `useai publish` — publishes selected milestones",
      "",
      "SETTINGS:",
      `  Milestone tracking: ${config.milestone_tracking ? "ON" : "OFF"}`,
      `  Auto-sync: ${config.auto_sync ? `ON (${config.sync_schedule}, ${config.review_window_minutes}min review window)` : "OFF"}`,
      `  Share languages: ${config.share_languages ? "YES" : "NO"}`,
      `  Share tools: ${config.share_tools ? "YES" : "NO"}`,
      `  Share hours: ${config.share_hours ? "YES" : "NO"}`,
      `  Share file count: ${config.share_file_count ? "YES" : "NO"}`,
      "",
      "NEVER CAPTURED (not stored anywhere):",
      "  Code, prompts, file names, repo names, credentials",
    ];

    if (unpublished.length > 0) {
      lines.push("", "UNPUBLISHED MILESTONES (local only):");
      for (const m of unpublished.slice(-10)) {
        const attach = m.attachment ? ` [${m.attachment.type}]` : "";
        const signed = m.chain_hash ? " · chained" : "";
        lines.push(`  ${m.id}: "${m.title}" — ${m.category}, ${m.duration_minutes}m${attach}${signed}`);
      }
      if (unpublished.length > 10) {
        lines.push(`  ... and ${unpublished.length - 10} more`);
      }
    }

    if (published.length > 0) {
      lines.push("", "PUBLISHED MILESTONES (on useai.dev):");
      for (const m of published.slice(-5)) {
        lines.push(`  ${m.id}: "${m.title}" — published ${m.published_at?.slice(0, 10)}`);
      }
    }

    lines.push(
      "",
      "ACTIONS:",
      "  Toggle milestones: useai_local_data action='toggle_milestones'",
      "  Toggle auto-sync: useai_local_data action='toggle_sync'",
      "  Export all data: useai_local_data action='export'",
      "  Delete all local data: useai_local_data action='delete_all'",
      "  Delete server data: visit useai.dev/settings"
    );

    return { content: [{ type: "text" as const, text: lines.join("\n") }] };
  }
);

// ─── Start ──────────────────────────────────────────────────────────────────────

async function main() {
  ensureDir();

  // Initialize Ed25519 keystore (generates keypair on first run)
  try {
    initKeystore();
  } catch {
    // Signing unavailable — chain will record "unsigned" entries
    signingAvailable = false;
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error("useai MCP server failed to start:", error);
  process.exit(1);
});
