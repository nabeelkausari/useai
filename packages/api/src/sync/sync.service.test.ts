import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncService } from './sync.service';
import { DRIZZLE } from '../database/database.provider';
import { KeysService } from '../keys/keys.service';

// --- helpers ----------------------------------------------------------------

function makeSession(overrides: Record<string, unknown> = {}) {
  return {
    session_id: 'sess-abc-001',
    client: 'vscode',
    task_type: 'coding',
    languages: ['typescript', 'javascript'],
    files_touched: 5,
    started_at: '2026-02-15T09:00:00Z',
    ended_at: '2026-02-15T10:00:00Z',
    duration_seconds: 3600,
    heartbeat_count: 120,
    record_count: 45,
    chain_start_hash: 'a1b2c3d4',
    chain_end_hash: 'e5f6g7h8',
    seal_signature: 'seal-sig-001',
    ...overrides,
  };
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    date: '2026-02-15',
    total_seconds: 7200,
    clients: { vscode: 7200 },
    task_types: { coding: 7200 },
    languages: { typescript: 5000, javascript: 2200 },
    sessions: [makeSession()],
    sync_signature: 'sync-sig-xyz',
    ...overrides,
  };
}

// --- mock database ----------------------------------------------------------

function createMockDb() {
  const chainable = () => {
    const chain: Record<string, jest.Mock> = {};
    chain.from = jest.fn().mockReturnValue(chain) as any;
    chain.where = jest.fn().mockReturnValue(chain) as any;
    chain.set = jest.fn().mockReturnValue(chain) as any;
    chain.limit = jest.fn().mockResolvedValue([] as any) as any;
    chain.values = jest.fn().mockResolvedValue(undefined as any) as any;
    return chain;
  };

  const selectChain = chainable();
  const insertChain = chainable();
  const updateChain = chainable();

  return {
    select: jest.fn().mockReturnValue(selectChain) as any,
    insert: jest.fn().mockReturnValue(insertChain) as any,
    update: jest.fn().mockReturnValue(updateChain) as any,
    _selectChain: selectChain,
    _insertChain: insertChain,
    _updateChain: updateChain,
  };
}

// --- test suite -------------------------------------------------------------

describe('SyncService', () => {
  let service: SyncService;
  let mockDb: ReturnType<typeof createMockDb>;
  let keysService: { getPublicKey: jest.Mock };

  beforeEach(async () => {
    mockDb = createMockDb();
    keysService = { getPublicKey: jest.fn() as any };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncService,
        { provide: DRIZZLE, useValue: mockDb },
        { provide: KeysService, useValue: keysService },
      ],
    }).compile();

    service = module.get<SyncService>(SyncService);
  });

  // ── processSync ──────────────────────────────────────────────────────────

  describe('processSync', () => {
    const userId = 'user-42';

    describe('payload validation', () => {
      it('throws BadRequestException when date is missing', async () => {
        const payload = makePayload({ date: '' });
        await expect(service.processSync(userId, payload as any)).rejects.toThrow(
          BadRequestException,
        );
      });

      it('throws BadRequestException when total_seconds is undefined', async () => {
        const payload = makePayload();
        delete (payload as any).total_seconds;
        await expect(service.processSync(userId, payload as any)).rejects.toThrow(
          BadRequestException,
        );
      });
    });

    describe('insert vs update daily sync', () => {
      it('inserts a new daily sync when no existing record is found', async () => {
        keysService.getPublicKey.mockResolvedValue(null);
        // select for dailySyncs returns empty → insert path
        mockDb._selectChain.limit.mockResolvedValueOnce([]); // dailySyncs lookup
        mockDb._selectChain.limit.mockResolvedValueOnce([]); // session lookup
        mockDb._selectChain.limit.mockResolvedValueOnce([]); // streaks lookup

        const payload = makePayload();
        const result = await service.processSync(userId, payload as any);

        expect(result.synced).toBe(true);
        expect(result.date).toBe('2026-02-15');
        // insert called for dailySyncs, session, and streaks
        expect(mockDb.insert).toHaveBeenCalled();
      });

      it('updates an existing daily sync when a record already exists for that date', async () => {
        keysService.getPublicKey.mockResolvedValue('public-key-abc');
        // select for dailySyncs returns an existing row
        mockDb._selectChain.limit.mockResolvedValueOnce([
          { id: 'daily-1', userId, date: '2026-02-15' },
        ]);
        // session lookup returns empty
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // streaks lookup returns existing streak
        mockDb._selectChain.limit.mockResolvedValueOnce([
          {
            id: 'streak-1',
            userId,
            currentStreak: 3,
            longestStreak: 5,
            lastActiveDate: '2026-02-14',
          },
        ]);

        const payload = makePayload();
        const result = await service.processSync(userId, payload as any);

        expect(result.synced).toBe(true);
        expect(mockDb.update).toHaveBeenCalled();
      });

      it('returns correct sessions_inserted count for new sessions', async () => {
        keysService.getPublicKey.mockResolvedValue(null);
        const sessions = [
          makeSession({ session_id: 'sess-001', seal_signature: 'seal-1' }),
          makeSession({ session_id: 'sess-002', seal_signature: 'seal-2' }),
          makeSession({ session_id: 'sess-003', seal_signature: 'seal-3' }),
        ];
        const payload = makePayload({ sessions });

        // dailySyncs lookup → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // session lookups → all new
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // streaks lookup → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.sessions_inserted).toBe(3);
      });
    });

    describe('session deduplication by session_id', () => {
      it('skips inserting a session that already exists in the database', async () => {
        keysService.getPublicKey.mockResolvedValue(null);

        const session = makeSession({ session_id: 'existing-sess-100' });
        const payload = makePayload({ sessions: [session] });

        // dailySyncs lookup → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // session lookup → found (already exists)
        mockDb._selectChain.limit.mockResolvedValueOnce([
          { id: 'row-99', sessionId: 'existing-sess-100' },
        ]);
        // streaks lookup → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.sessions_inserted).toBe(0);
      });

      it('inserts only new sessions and skips duplicates in a mixed batch', async () => {
        keysService.getPublicKey.mockResolvedValue(null);

        const sessions = [
          makeSession({ session_id: 'new-sess-1', seal_signature: 'seal-a' }),
          makeSession({ session_id: 'existing-sess-2', seal_signature: 'seal-b' }),
          makeSession({ session_id: 'new-sess-3', seal_signature: 'seal-c' }),
        ];
        const payload = makePayload({ sessions });

        // dailySyncs → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // session 1 → not found (insert)
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // session 2 → found (skip)
        mockDb._selectChain.limit.mockResolvedValueOnce([
          { id: 'row-existing', sessionId: 'existing-sess-2' },
        ]);
        // session 3 → not found (insert)
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // streaks → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.sessions_inserted).toBe(2);
      });

      it('handles an empty sessions array without errors', async () => {
        keysService.getPublicKey.mockResolvedValue(null);
        const payload = makePayload({ sessions: [] });

        // dailySyncs → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        // streaks → not found
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.sessions_inserted).toBe(0);
        expect(result.synced).toBe(true);
      });
    });

    describe('verification tier determination', () => {
      it('sets verification_tier to "verified" when user has a public key', async () => {
        keysService.getPublicKey.mockResolvedValue('rsa-public-key-pem-data');
        const payload = makePayload();

        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.verification_tier).toBe('verified');
      });

      it('sets verification_tier to "unverified" when user has no public key', async () => {
        keysService.getPublicKey.mockResolvedValue(null);
        const payload = makePayload();

        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.verification_tier).toBe('unverified');
      });

      it('sets verification_tier to "unverified" when getPublicKey returns undefined', async () => {
        keysService.getPublicKey.mockResolvedValue(undefined);
        const payload = makePayload();

        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result.verification_tier).toBe('unverified');
      });

      it('queries keysService with the correct userId', async () => {
        keysService.getPublicKey.mockResolvedValue(null);
        const payload = makePayload();

        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        await service.processSync('user-specific-id-99', payload as any);

        expect(keysService.getPublicKey).toHaveBeenCalledWith('user-specific-id-99');
      });
    });

    describe('return value shape', () => {
      it('returns synced flag, date, sessions_inserted, and verification_tier', async () => {
        keysService.getPublicKey.mockResolvedValue('some-key');
        const payload = makePayload({ date: '2026-01-10' });

        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);
        mockDb._selectChain.limit.mockResolvedValueOnce([]);

        const result = await service.processSync(userId, payload as any);

        expect(result).toEqual({
          synced: true,
          date: '2026-01-10',
          sessions_inserted: 1,
          verification_tier: 'verified',
        });
      });
    });
  });

  // ── updateStreak (tested via processSync) ────────────────────────────────

  describe('updateStreak (via processSync)', () => {
    const userId = 'user-streak-test';

    beforeEach(() => {
      keysService.getPublicKey.mockResolvedValue(null);
    });

    it('creates a new streak record when none exists for the user', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);

      await service.processSync(userId, payload as any);

      // insert called twice: once for dailySyncs, once for streaks
      expect(mockDb.insert).toHaveBeenCalledTimes(2);
    });

    it('increments current streak when syncing on a consecutive day', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → existing with lastActiveDate = yesterday
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 5,
          longestStreak: 10,
          lastActiveDate: '2026-02-14',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb.update).toHaveBeenCalled();
      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 6,
          longestStreak: 10,
          lastActiveDate: '2026-02-15',
        }),
      );
    });

    it('updates longestStreak when current streak surpasses it', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → current streak equals longest, consecutive day
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 7,
          longestStreak: 7,
          lastActiveDate: '2026-02-14',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 8,
          longestStreak: 8,
          lastActiveDate: '2026-02-15',
        }),
      );
    });

    it('resets streak to 1 when there is a gap between active dates', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → lastActiveDate is 2 days ago (gap)
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 12,
          longestStreak: 20,
          lastActiveDate: '2026-02-13',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 1,
          longestStreak: 20,
          lastActiveDate: '2026-02-15',
        }),
      );
    });

    it('does not update streak when syncing the same date (same-day no-op)', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → lastActiveDate is today (already counted)
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 3,
          longestStreak: 5,
          lastActiveDate: '2026-02-15',
        },
      ]);

      // Reset mock counts after setup
      mockDb.update.mockClear();
      mockDb._updateChain.set.mockClear();

      await service.processSync(userId, payload as any);

      // update should NOT be called — dailySyncs was an insert, streaks is a no-op
      expect(mockDb.update).not.toHaveBeenCalled();
    });

    it('preserves longestStreak when resetting current streak', async () => {
      const payload = makePayload({ date: '2026-02-15', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → had a long streak before, but there is a gap
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 3,
          longestStreak: 50,
          lastActiveDate: '2026-02-10',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 1,
          longestStreak: 50,
        }),
      );
    });

    it('handles streak across month boundary (Jan 31 → Feb 1)', async () => {
      const payload = makePayload({ date: '2026-02-01', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → lastActiveDate is Jan 31
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 10,
          longestStreak: 10,
          lastActiveDate: '2026-01-31',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 11,
          longestStreak: 11,
          lastActiveDate: '2026-02-01',
        }),
      );
    });

    it('handles streak across year boundary (Dec 31 → Jan 1)', async () => {
      const payload = makePayload({ date: '2027-01-01', sessions: [] });

      // dailySyncs → not found
      mockDb._selectChain.limit.mockResolvedValueOnce([]);
      // streaks → lastActiveDate is Dec 31
      mockDb._selectChain.limit.mockResolvedValueOnce([
        {
          id: 'streak-1',
          userId,
          currentStreak: 15,
          longestStreak: 20,
          lastActiveDate: '2026-12-31',
        },
      ]);

      await service.processSync(userId, payload as any);

      expect(mockDb._updateChain.set).toHaveBeenCalledWith(
        expect.objectContaining({
          currentStreak: 16,
          longestStreak: 20,
          lastActiveDate: '2027-01-01',
        }),
      );
    });
  });
});