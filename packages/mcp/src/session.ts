import { type KeyObject } from 'node:crypto';
import { appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  ACTIVE_DIR,
  KEYSTORE_FILE,
  GENESIS_HASH,
  ensureDir,
  readJson,
  writeJson,
  buildChainRecord,
  decryptKeystore,
  generateKeystore,
  generateSessionId,
} from '@useai/shared';
import type { ChainRecord, Keystore } from '@useai/shared';

// ── Session State ──────────────────────────────────────────────────────────────
//
// Each MCP process manages exactly one session. The chain tip is kept in memory
// because only THIS process writes to THIS session's chain file. No shared state.
//

export let sessionStartTime = Date.now();
export let sessionId = generateSessionId();
export let heartbeatCount = 0;
export let sessionRecordCount = 0;
export let clientName = 'unknown';
export let sessionTaskType = 'coding';

// Per-session chain state (in-memory — only this process touches this chain)
export let chainTipHash = GENESIS_HASH;

// Signing state
export let signingKey: KeyObject | null = null;
export let signingAvailable = false;

// ── Reset ──────────────────────────────────────────────────────────────────────

export function resetSession(): void {
  sessionStartTime = Date.now();
  sessionId = generateSessionId();
  heartbeatCount = 0;
  sessionRecordCount = 0;
  chainTipHash = GENESIS_HASH;
  clientName = 'unknown';
  sessionTaskType = 'coding';
}

export function setClient(name: string): void {
  clientName = name;
}

export function setTaskType(type: string): void {
  sessionTaskType = type;
}

export function incrementHeartbeat(): void {
  heartbeatCount++;
}

// ── Duration ───────────────────────────────────────────────────────────────────

export function getSessionDuration(): number {
  return Math.round((Date.now() - sessionStartTime) / 1000);
}

// ── Keystore ───────────────────────────────────────────────────────────────────

export function initializeKeystore(): void {
  ensureDir();

  if (existsSync(KEYSTORE_FILE)) {
    const ks = readJson<Keystore | null>(KEYSTORE_FILE, null);
    if (ks) {
      try {
        signingKey = decryptKeystore(ks);
        signingAvailable = true;
        return;
      } catch {
        // Keystore corrupted or machine changed — regenerate
      }
    }
  }

  const result = generateKeystore();
  writeJson(KEYSTORE_FILE, result.keystore);
  signingKey = result.signingKey;
  signingAvailable = true;
}

// ── Chain Append ───────────────────────────────────────────────────────────────

/** Path to this session's chain file in the active directory */
function sessionChainPath(): string {
  return join(ACTIVE_DIR, `${sessionId}.jsonl`);
}

export function appendToChain(
  type: ChainRecord['type'],
  data: Record<string, unknown>,
): ChainRecord {
  const record = buildChainRecord(type, sessionId, data, chainTipHash, signingKey);

  // Append to this session's chain file (O(1), no shared state)
  ensureDir();
  appendFileSync(sessionChainPath(), JSON.stringify(record) + '\n', 'utf-8');

  // Update in-memory tip (only this process uses this)
  chainTipHash = record.hash;
  sessionRecordCount++;

  return record;
}
