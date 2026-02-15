import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NotFoundException } from '@nestjs/common';
import { ProfilesService } from './profiles.service';

function createMockDb() {
  const chainable = {
    select: vi.fn().mockReturnThis(),
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue([]),
  };
  return chainable;
}

describe('ProfilesService', () => {
  let service: ProfilesService;
  let mockDb: ReturnType<typeof createMockDb>;

  const baseUser = {
    id: 'user-42',
    username: 'janedoe',
    displayName: 'Jane Doe',
    avatarUrl: 'https://example.com/jane.png',
    bio: 'Software engineer',
    createdAt: new Date('2024-06-15T10:30:00Z'),
  };

  beforeEach(async () => {
    mockDb = createMockDb();

    // Directly instantiate the service, bypassing NestJS DI
    service = new ProfilesService(mockDb as any);
  });

  /**
   * Helper: configures mockDb to return different results
   * for each sequential db.select() call:
   *   1. select().from(users).where(...).limit(1)    → user lookup
   *   2. select({}).from(dailySyncs).where(...)       → totals (awaited directly, no .limit())
   *   3. select().from(streaks).where(...).limit(1)   → streak
   *   4. select().from(dailySyncs).where(...)         → syncRecords (awaited directly, no .limit())
   */
  function setupFullDb(options: {
    user?: Record<string, unknown> | null;
    totalSeconds?: number | null;
    streak?: Record<string, unknown> | null;
    syncRecords?: Array<{ verificationTier: string }>;
  }) {
    const {
      user = baseUser,
      totalSeconds = 3600,
      streak = null,
      syncRecords = [],
    } = options;

    let selectCallCount = 0;

    mockDb.select.mockImplementation(() => {
      selectCallCount++;
      const currentCall = selectCallCount;

      const fromMock = vi.fn().mockImplementation(() => {
        const whereMock = vi.fn().mockImplementation(() => {
          if (currentCall === 1) {
            // User lookup — ends with .limit(1)
            return {
              limit: vi.fn().mockResolvedValue(user ? [user] : []),
            };
          }
          if (currentCall === 2) {
            // Aggregate total hours — awaited directly (no .limit())
            const result = [{ totalSeconds }];
            return Promise.resolve(result);
          }
          if (currentCall === 3) {
            // Streak query — ends with .limit(1)
            return {
              limit: vi.fn().mockResolvedValue(streak ? [streak] : []),
            };
          }
          // 4th call: sync records — awaited directly (no .limit())
          return Promise.resolve(syncRecords);
        });
        return { where: whereMock };
      });

      return { from: fromMock };
    });
  }

  describe('getPublicProfile', () => {
    describe('user not found', () => {
      it('throws NotFoundException when username does not exist', async () => {
        setupFullDb({ user: null });

        await expect(service.getPublicProfile('nonexistent_user')).rejects.toThrow(
          NotFoundException,
        );
      });

      it('includes "User not found" message in the exception', async () => {
        setupFullDb({ user: null });

        await expect(service.getPublicProfile('ghost')).rejects.toThrow(
          'User not found',
        );
      });
    });

    describe('total_hours rounding', () => {
      it('converts seconds to hours rounded to one decimal (3661s → 1.0)', async () => {
        setupFullDb({ totalSeconds: 3661 });
        const profile = await service.getPublicProfile('janedoe');
        // 3661 / 3600 = 1.01694... → Math.round(1.01694 * 10) / 10 = 1.0
        expect(profile.total_hours).toBe(1);
      });

      it('rounds 5400 seconds to 1.5 hours', async () => {
        setupFullDb({ totalSeconds: 5400 });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.total_hours).toBe(1.5);
      });

      it('rounds 7380 seconds to 2.1 hours', async () => {
        setupFullDb({ totalSeconds: 7380 });
        const profile = await service.getPublicProfile('janedoe');
        // 7380 / 3600 = 2.05 → Math.round(2.05 * 10) / 10 = 2.1
        expect(profile.total_hours).toBe(2.1);
      });

      it('returns 0 when totalSeconds is 0', async () => {
        setupFullDb({ totalSeconds: 0 });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.total_hours).toBe(0);
      });

      it('handles large values correctly (360000s → 100 hours)', async () => {
        setupFullDb({ totalSeconds: 360000 });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.total_hours).toBe(100);
      });

      it('defaults to 0 hours when totalSeconds is null', async () => {
        setupFullDb({ totalSeconds: null });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.total_hours).toBe(0);
      });
    });

    describe('streak defaults', () => {
      it('defaults current_streak to 0 when no streak record exists', async () => {
        setupFullDb({ streak: null });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.current_streak).toBe(0);
      });

      it('defaults longest_streak to 0 when no streak record exists', async () => {
        setupFullDb({ streak: null });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.longest_streak).toBe(0);
      });

      it('returns actual streak values when a streak record exists', async () => {
        setupFullDb({ streak: { currentStreak: 14, longestStreak: 30 } });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.current_streak).toBe(14);
        expect(profile.longest_streak).toBe(30);
      });
    });

    describe('verification_rate calculation', () => {
      it('returns 1.0 when all sync records are verified', async () => {
        setupFullDb({
          syncRecords: [
            { verificationTier: 'verified' },
            { verificationTier: 'verified' },
            { verificationTier: 'verified' },
          ],
        });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.verification_rate).toBe(1);
      });

      it('returns 0 when no sync records are verified', async () => {
        setupFullDb({
          syncRecords: [
            { verificationTier: 'unverified' },
            { verificationTier: 'unverified' },
            { verificationTier: 'partial' },
          ],
        });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.verification_rate).toBe(0);
      });

      it('computes correct rate for mixed records (2/4 verified → 0.5)', async () => {
        setupFullDb({
          syncRecords: [
            { verificationTier: 'verified' },
            { verificationTier: 'unverified' },
            { verificationTier: 'verified' },
            { verificationTier: 'partial' },
          ],
        });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.verification_rate).toBe(0.5);
      });

      it('returns 0 when there are no sync records at all', async () => {
        setupFullDb({ syncRecords: [] });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.verification_rate).toBe(0);
      });

      it('rounds to two decimal places (1/3 verified → 0.33)', async () => {
        setupFullDb({
          syncRecords: [
            { verificationTier: 'verified' },
            { verificationTier: 'unverified' },
            { verificationTier: 'unverified' },
          ],
        });
        const profile = await service.getPublicProfile('janedoe');
        // 1/3 = 0.3333... → Math.round(0.3333 * 100) / 100 = 0.33
        expect(profile.verification_rate).toBe(0.33);
      });

      it('rounds to two decimal places (2/3 verified → 0.67)', async () => {
        setupFullDb({
          syncRecords: [
            { verificationTier: 'verified' },
            { verificationTier: 'verified' },
            { verificationTier: 'unverified' },
          ],
        });
        const profile = await service.getPublicProfile('janedoe');
        // 2/3 = 0.6666... → Math.round(0.6666 * 100) / 100 = 0.67
        expect(profile.verification_rate).toBe(0.67);
      });

      it('handles single verified record correctly (1/1 → 1.0)', async () => {
        setupFullDb({
          syncRecords: [{ verificationTier: 'verified' }],
        });
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.verification_rate).toBe(1);
      });
    });

    describe('full profile response shape', () => {
      it('returns all expected fields with correct values', async () => {
        setupFullDb({
          totalSeconds: 9000,
          streak: { currentStreak: 7, longestStreak: 21 },
          syncRecords: [
            { verificationTier: 'verified' },
            { verificationTier: 'verified' },
            { verificationTier: 'unverified' },
            { verificationTier: 'verified' },
          ],
        });

        const profile = await service.getPublicProfile('janedoe');

        expect(profile).toEqual({
          username: 'janedoe',
          display_name: 'Jane Doe',
          avatar_url: 'https://example.com/jane.png',
          bio: 'Software engineer',
          total_hours: 2.5, // 9000/3600 = 2.5
          current_streak: 7,
          longest_streak: 21,
          top_tools: [],
          top_languages: [],
          verification_rate: 0.75, // 3/4
          member_since: '2024-06-15T10:30:00.000Z',
        });
      });

      it('formats member_since as ISO 8601 string', async () => {
        setupFullDb({});
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.member_since).toBe('2024-06-15T10:30:00.000Z');
      });

      it('includes empty arrays for top_tools and top_languages', async () => {
        setupFullDb({});
        const profile = await service.getPublicProfile('janedoe');
        expect(profile.top_tools).toEqual([]);
        expect(profile.top_languages).toEqual([]);
      });
    });
  });
});