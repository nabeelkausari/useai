import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { KeyObject } from 'node:crypto';

// ── Mock @useai/shared ─────────────────────────────────────────────────────────

const mockBuildChainRecord = vi.fn();
const mockEnsureDir = vi.fn();

vi.mock('@useai/shared', () => {
  let sessionCounter = 0;
  return {
    ACTIVE_DIR: '/tmp/mock-useai/data/active',
    KEYSTORE_FILE: '/tmp/mock-useai/keystore.json',
    GENESIS_HASH: 'GENESIS',
    ensureDir: (...args: unknown[]) => mockEnsureDir(...args),
    readJson: vi.fn(),
    writeJson: vi.fn(),
    buildChainRecord: (...args: unknown[]) => mockBuildChainRecord(...args),
    decryptKeystore: vi.fn(),
    generateKeystore: vi.fn(),
    generateSessionId: () => `session-${++sessionCounter}`,
  };
});

// ── Mock node:fs ────────────────────────────────────────────────────────────────

const mockAppendFileSync = vi.fn();

vi.mock('node:fs', () => ({
  appendFileSync: (...args: unknown[]) => mockAppendFileSync(...args),
  existsSync: vi.fn(() => false),
}));

// ── Import module under test AFTER mocks ────────────────────────────────────────

import {
  resetSession,
  setClient,
  setTaskType,
  incrementHeartbeat,
  getSessionDuration,
  appendToChain,
} from './session.js';

// Re-import as a namespace so we can read mutable exports after mutations
import * as session from './session.js';

describe('session', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSession();
  });

  // ── resetSession ──────────────────────────────────────────────────────────

  describe('resetSession', () => {
    it('resets heartbeatCount to zero', () => {
      incrementHeartbeat();
      incrementHeartbeat();
      expect(session.heartbeatCount).toBe(2);

      resetSession();
      expect(session.heartbeatCount).toBe(0);
    });

    it('resets sessionRecordCount to zero', () => {
      // Simulate record count increase via appendToChain
      mockBuildChainRecord.mockReturnValue({
        id: 'r_test',
        type: 'heartbeat',
        session_id: session.sessionId,
        timestamp: new Date().toISOString(),
        data: {},
        prev_hash: 'GENESIS',
        hash: 'abc123',
        signature: 'unsigned',
      });
      appendToChain('heartbeat', { count: 1 });
      expect(session.sessionRecordCount).toBeGreaterThan(0);

      resetSession();
      expect(session.sessionRecordCount).toBe(0);
    });

    it('resets chainTipHash to GENESIS', () => {
      mockBuildChainRecord.mockReturnValue({
        id: 'r_test',
        type: 'heartbeat',
        session_id: session.sessionId,
        timestamp: new Date().toISOString(),
        data: {},
        prev_hash: 'GENESIS',
        hash: 'new-tip-hash',
        signature: 'unsigned',
      });
      appendToChain('heartbeat', {});
      expect(session.chainTipHash).toBe('new-tip-hash');

      resetSession();
      expect(session.chainTipHash).toBe('GENESIS');
    });

    it('resets clientName to "unknown"', () => {
      setClient('cursor');
      expect(session.clientName).toBe('cursor');

      resetSession();
      expect(session.clientName).toBe('unknown');
    });

    it('resets sessionTaskType to "coding"', () => {
      setTaskType('debugging');
      expect(session.sessionTaskType).toBe('debugging');

      resetSession();
      expect(session.sessionTaskType).toBe('coding');
    });

    it('generates a new sessionId', () => {
      const idBefore = session.sessionId;
      resetSession();
      const idAfter = session.sessionId;
      expect(idAfter).not.toBe(idBefore);
    });

    it('updates sessionStartTime to approximately now', () => {
      const before = Date.now();
      resetSession();
      const after = Date.now();
      expect(session.sessionStartTime).toBeGreaterThanOrEqual(before);
      expect(session.sessionStartTime).toBeLessThanOrEqual(after);
    });
  });

  // ── setClient ─────────────────────────────────────────────────────────────

  describe('setClient', () => {
    it('sets clientName to the provided value', () => {
      setClient('vscode');
      expect(session.clientName).toBe('vscode');
    });

    it('overwrites a previously set client name', () => {
      setClient('cursor');
      setClient('claude-desktop');
      expect(session.clientName).toBe('claude-desktop');
    });

    it('accepts an empty string', () => {
      setClient('');
      expect(session.clientName).toBe('');
    });
  });

  // ── setTaskType ───────────────────────────────────────────────────────────

  describe('setTaskType', () => {
    it('sets sessionTaskType to the provided value', () => {
      setTaskType('debugging');
      expect(session.sessionTaskType).toBe('debugging');
    });

    it('overwrites a previously set task type', () => {
      setTaskType('refactoring');
      setTaskType('testing');
      expect(session.sessionTaskType).toBe('testing');
    });

    it('accepts an empty string', () => {
      setTaskType('');
      expect(session.sessionTaskType).toBe('');
    });
  });

  // ── incrementHeartbeat ────────────────────────────────────────────────────

  describe('incrementHeartbeat', () => {
    it('increments heartbeatCount by 1', () => {
      expect(session.heartbeatCount).toBe(0);
      incrementHeartbeat();
      expect(session.heartbeatCount).toBe(1);
    });

    it('increments cumulatively across multiple calls', () => {
      incrementHeartbeat();
      incrementHeartbeat();
      incrementHeartbeat();
      expect(session.heartbeatCount).toBe(3);
    });
  });

  // ── getSessionDuration ────────────────────────────────────────────────────

  describe('getSessionDuration', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('returns 0 immediately after session reset', () => {
      resetSession();
      expect(getSessionDuration()).toBe(0);
    });

    it('returns elapsed time in whole seconds', () => {
      resetSession();
      vi.advanceTimersByTime(5000);
      expect(getSessionDuration()).toBe(5);
    });

    it('rounds sub-second durations correctly', () => {
      resetSession();
      // 2400ms → Math.round(2.4) = 2
      vi.advanceTimersByTime(2400);
      expect(getSessionDuration()).toBe(2);
    });

    it('rounds up when fractional part is >= 0.5 seconds', () => {
      resetSession();
      // 2500ms → Math.round(2.5) = 3
      vi.advanceTimersByTime(2500);
      expect(getSessionDuration()).toBe(3);
    });

    it('tracks longer durations correctly', () => {
      resetSession();
      // 5 minutes = 300 seconds
      vi.advanceTimersByTime(300_000);
      expect(getSessionDuration()).toBe(300);
    });
  });

  // ── appendToChain ──────────────���──────────────────────────────────────────

  describe('appendToChain', () => {
    const makeRecord = (hash: string, prevHash: string, type: string = 'heartbeat') => ({
      id: `r_${hash.slice(0, 12)}`,
      type,
      session_id: session.sessionId,
      timestamp: new Date().toISOString(),
      data: {},
      prev_hash: prevHash,
      hash,
      signature: 'unsigned',
    });

    it('calls buildChainRecord with correct arguments', () => {
      const record = makeRecord('hash1', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record);

      const data = { count: 1, client: 'vscode' };
      appendToChain('heartbeat', data);

      expect(mockBuildChainRecord).toHaveBeenCalledWith(
        'heartbeat',
        session.sessionId,
        data,
        'GENESIS',
        null, // signingKey starts as null
      );
    });

    it('writes the record as JSON followed by newline to the chain file', () => {
      const record = makeRecord('hash-abc', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record);

      appendToChain('session_start', { client: 'cursor' });

      expect(mockAppendFileSync).toHaveBeenCalledOnce();
      const [filePath, content, encoding] = mockAppendFileSync.mock.calls[0]!;
      expect(filePath).toMatch(/\/tmp\/mock-useai\/data\/active\/.+\.jsonl$/);
      expect(content).toBe(JSON.stringify(record) + '\n');
      expect(encoding).toBe('utf-8');
    });

    it('calls ensureDir before writing', () => {
      const record = makeRecord('hash-ensure', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record);

      appendToChain('heartbeat', {});

      expect(mockEnsureDir).toHaveBeenCalled();
      // ensureDir should be called before appendFileSync
      const ensureDirOrder = mockEnsureDir.mock.invocationCallOrder[0]!;
      const appendOrder = mockAppendFileSync.mock.invocationCallOrder[0]!;
      expect(ensureDirOrder).toBeLessThan(appendOrder);
    });

    it('updates chainTipHash to the new record hash', () => {
      expect(session.chainTipHash).toBe('GENESIS');

      const record = makeRecord('first-hash', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record);
      appendToChain('session_start', {});

      expect(session.chainTipHash).toBe('first-hash');
    });

    it('increments sessionRecordCount', () => {
      expect(session.sessionRecordCount).toBe(0);

      mockBuildChainRecord.mockReturnValue(makeRecord('h1', 'GENESIS'));
      appendToChain('session_start', {});
      expect(session.sessionRecordCount).toBe(1);

      mockBuildChainRecord.mockReturnValue(makeRecord('h2', 'h1'));
      appendToChain('heartbeat', {});
      expect(session.sessionRecordCount).toBe(2);
    });

    it('returns the chain record', () => {
      const record = makeRecord('returned-hash', 'GENESIS', 'milestone');
      mockBuildChainRecord.mockReturnValue(record);

      const result = appendToChain('milestone', { description: 'first commit' });

      expect(result).toEqual(record);
    });

    it('chains records correctly by passing updated prevHash', () => {
      const record1 = makeRecord('hash-one', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record1);
      appendToChain('session_start', {});

      const record2 = makeRecord('hash-two', 'hash-one');
      mockBuildChainRecord.mockReturnValue(record2);
      appendToChain('heartbeat', { count: 1 });

      // Second call should use the updated chainTipHash from record1
      expect(mockBuildChainRecord).toHaveBeenCalledTimes(2);
      const secondCallArgs = mockBuildChainRecord.mock.calls[1]!;
      expect(secondCallArgs[3]).toBe('hash-one'); // prevHash argument
    });

    it('uses the current sessionId for the chain file path', () => {
      const currentSessionId = session.sessionId;
      const record = makeRecord('hash-path', 'GENESIS');
      mockBuildChainRecord.mockReturnValue(record);

      appendToChain('heartbeat', {});

      const filePath = mockAppendFileSync.mock.calls[0]![0] as string;
      expect(filePath).toContain(currentSessionId);
      expect(filePath).toMatch(/\.jsonl$/);
    });

    it('handles multiple record types in sequence', () => {
      const types: Array<'session_start' | 'heartbeat' | 'session_end' | 'milestone'> = [
        'session_start',
        'heartbeat',
        'milestone',
        'session_end',
      ];

      let prevHash = 'GENESIS';
      for (const type of types) {
        const hash = `hash-${type}`;
        const record = makeRecord(hash, prevHash, type);
        mockBuildChainRecord.mockReturnValue(record);
        appendToChain(type, { event: type });
        prevHash = hash;
      }

      expect(mockBuildChainRecord).toHaveBeenCalledTimes(4);
      expect(session.sessionRecordCount).toBe(4);
      expect(session.chainTipHash).toBe('hash-session_end');
    });
  });
});