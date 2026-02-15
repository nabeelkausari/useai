import { Test, TestingModule } from '@nestjs/testing';
import { ScheduleModule } from '@nestjs/schedule';
import { LeaderboardService } from './leaderboard.service';
import { DRIZZLE } from '../database/database.provider';

function createMockDb() {
  const chainable = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    innerJoin: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([]),
    groupBy: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    values: jest.fn().mockResolvedValue(undefined),
  };

  return chainable;
}

describe('LeaderboardService', () => {
  let service: LeaderboardService;
  let mockDb: ReturnType<typeof createMockDb>;

  beforeEach(async () => {
    mockDb = createMockDb();

    const module: TestingModule = await Test.createTestingModule({
      imports: [ScheduleModule.forRoot()],
      providers: [
        LeaderboardService,
        { provide: DRIZZLE, useValue: mockDb },
      ],
    }).compile();

    service = module.get<LeaderboardService>(LeaderboardService);
  });

  describe('getLeaderboard', () => {
    it('should transform camelCase db fields to snake_case response fields', async () => {
      const dbRows = [
        {
          rank: 1,
          userId: 'user-abc-123',
          score: 42.5,
          dimension: 'hours',
          scope: 'global',
          username: 'jdoe',
          displayName: 'John Doe',
          avatarUrl: 'https://cdn.example.com/avatars/jdoe.png',
        },
        {
          rank: 2,
          userId: 'user-def-456',
          score: 31.2,
          dimension: 'hours',
          scope: 'global',
          username: 'asmith',
          displayName: 'Alice Smith',
          avatarUrl: 'https://cdn.example.com/avatars/asmith.png',
        },
      ];

      mockDb.limit.mockResolvedValue(dbRows);

      const result = await service.getLeaderboard('hours', 'global', 10);

      expect(result).toEqual([
        {
          rank: 1,
          user_id: 'user-abc-123',
          username: 'jdoe',
          display_name: 'John Doe',
          avatar_url: 'https://cdn.example.com/avatars/jdoe.png',
          score: 42.5,
          dimension: 'hours',
          scope: 'global',
        },
        {
          rank: 2,
          user_id: 'user-def-456',
          username: 'asmith',
          display_name: 'Alice Smith',
          avatar_url: 'https://cdn.example.com/avatars/asmith.png',
          score: 31.2,
          dimension: 'hours',
          scope: 'global',
        },
      ]);
    });

    it('should return an empty array when no entries exist', async () => {
      mockDb.limit.mockResolvedValue([]);

      const result = await service.getLeaderboard('hours', 'global', 10);

      expect(result).toEqual([]);
    });

    it('should pass the limit parameter to the query chain', async () => {
      mockDb.limit.mockResolvedValue([]);

      await service.getLeaderboard('streak', 'team-alpha', 25);

      expect(mockDb.select).toHaveBeenCalled();
      expect(mockDb.limit).toHaveBeenCalledWith(25);
    });

    it('should map null avatar_url and display_name correctly', async () => {
      const dbRows = [
        {
          rank: 1,
          userId: 'user-no-avatar',
          score: 10,
          dimension: 'streak',
          scope: 'global',
          username: 'minimal_user',
          displayName: null,
          avatarUrl: null,
        },
      ];

      mockDb.limit.mockResolvedValue(dbRows);

      const result = await service.getLeaderboard('streak', 'global', 5);

      expect(result).toEqual([
        {
          rank: 1,
          user_id: 'user-no-avatar',
          username: 'minimal_user',
          display_name: null,
          avatar_url: null,
          score: 10,
          dimension: 'streak',
          scope: 'global',
        },
      ]);
    });

    it('should preserve the order of entries as returned from the database', async () => {
      const dbRows = [
        { rank: 1, userId: 'u1', score: 100, dimension: 'hours', scope: 'global', username: 'first', displayName: 'First', avatarUrl: null },
        { rank: 2, userId: 'u2', score: 80, dimension: 'hours', scope: 'global', username: 'second', displayName: 'Second', avatarUrl: null },
        { rank: 3, userId: 'u3', score: 60, dimension: 'hours', scope: 'global', username: 'third', displayName: 'Third', avatarUrl: null },
      ];

      mockDb.limit.mockResolvedValue(dbRows);

      const result = await service.getLeaderboard('hours', 'global', 3);

      expect(result.map((r) => r.rank)).toEqual([1, 2, 3]);
      expect(result.map((r) => r.user_id)).toEqual(['u1', 'u2', 'u3']);
    });
  });

  describe('recomputeLeaderboard', () => {
    it('should rank users by totalSeconds descending for the hours dimension', async () => {
      const userHours = [
        { userId: 'user-top', totalSeconds: 36000 },
        { userId: 'user-mid', totalSeconds: 18000 },
        { userId: 'user-low', totalSeconds: 3600 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce([]);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;

      expect(insertCalls[0][0]).toEqual({
        userId: 'user-top',
        dimension: 'hours',
        scope: 'global',
        rank: 1,
        score: 10.0,
      });
      expect(insertCalls[1][0]).toEqual({
        userId: 'user-mid',
        dimension: 'hours',
        scope: 'global',
        rank: 2,
        score: 5.0,
      });
      expect(insertCalls[2][0]).toEqual({
        userId: 'user-low',
        dimension: 'hours',
        scope: 'global',
        rank: 3,
        score: 1.0,
      });
    });

    it('should rank users by currentStreak for the streak dimension', async () => {
      const userStreaks = [
        { userId: 'streak-king', currentStreak: 45 },
        { userId: 'streak-mid', currentStreak: 12 },
        { userId: 'streak-new', currentStreak: 1 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce(userStreaks);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;

      expect(insertCalls[0][0]).toEqual({
        userId: 'streak-king',
        dimension: 'streak',
        scope: 'global',
        rank: 1,
        score: 45,
      });
      expect(insertCalls[1][0]).toEqual({
        userId: 'streak-mid',
        dimension: 'streak',
        scope: 'global',
        rank: 2,
        score: 12,
      });
      expect(insertCalls[2][0]).toEqual({
        userId: 'streak-new',
        dimension: 'streak',
        scope: 'global',
        rank: 3,
        score: 1,
      });
    });

    it('should assign sequential ranks starting at 1', async () => {
      const userHours = [
        { userId: 'u1', totalSeconds: 50000 },
        { userId: 'u2', totalSeconds: 40000 },
        { userId: 'u3', totalSeconds: 30000 },
        { userId: 'u4', totalSeconds: 20000 },
        { userId: 'u5', totalSeconds: 10000 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce([]);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;
      const ranks = insertCalls.map((call) => call[0].rank);
      expect(ranks).toEqual([1, 2, 3, 4, 5]);
    });

    it('should round hours score to one decimal place', async () => {
      const userHours = [
        { userId: 'u-precise', totalSeconds: 5432 },
        { userId: 'u-round', totalSeconds: 7200 },
        { userId: 'u-fraction', totalSeconds: 1234 },
        { userId: 'u-mid', totalSeconds: 6543 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce([]);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;

      // Math.round((5432 / 3600) * 10) / 10 = Math.round(15.088...) / 10 = 1.5
      expect(insertCalls[0][0].score).toBe(1.5);
      // Math.round((7200 / 3600) * 10) / 10 = 2
      expect(insertCalls[1][0].score).toBe(2);
      // Math.round((1234 / 3600) * 10) / 10 = Math.round(3.427...) / 10 = 0.3
      expect(insertCalls[2][0].score).toBe(0.3);
      // Math.round((6543 / 3600) * 10) / 10 = Math.round(18.175) / 10 = 1.8
      expect(insertCalls[3][0].score).toBe(1.8);
    });

    it('should delete old rankings before inserting new ones for each dimension', async () => {
      const userHours = [{ userId: 'u1', totalSeconds: 3600 }];
      const userStreaks = [{ userId: 'u1', currentStreak: 5 }];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce(userStreaks);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      // delete() should be called twice (once for hours, once for streak)
      expect(mockDb.delete).toHaveBeenCalledTimes(2);

      // insert/values should be called twice (once for hours entry, once for streak entry)
      expect(mockDb.values).toHaveBeenCalledTimes(2);
    });

    it('should handle zero totalSeconds correctly', async () => {
      const userHours = [
        { userId: 'u-zero', totalSeconds: 0 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce([]);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;
      expect(insertCalls[0][0]).toEqual({
        userId: 'u-zero',
        dimension: 'hours',
        scope: 'global',
        rank: 1,
        score: 0,
      });
    });

    it('should handle empty user lists without inserting any entries', async () => {
      mockDb.orderBy
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([]);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      // delete is still called to clear old data
      expect(mockDb.delete).toHaveBeenCalledTimes(2);
      // but no inserts since there are no users
      expect(mockDb.values).not.toHaveBeenCalled();
    });

    it('should process both hours and streak dimensions in a single recompute call', async () => {
      const userHours = [
        { userId: 'u1', totalSeconds: 7200 },
        { userId: 'u2', totalSeconds: 3600 },
      ];
      const userStreaks = [
        { userId: 'u2', currentStreak: 30 },
        { userId: 'u1', currentStreak: 15 },
      ];

      mockDb.orderBy
        .mockResolvedValueOnce(userHours)
        .mockResolvedValueOnce(userStreaks);

      mockDb.where
        .mockResolvedValueOnce(undefined)
        .mockResolvedValueOnce(undefined);

      await service.recomputeLeaderboard();

      const insertCalls = mockDb.values.mock.calls;
      expect(insertCalls).toHaveLength(4);

      // Hours entries (first two inserts)
      expect(insertCalls[0][0]).toEqual({
        userId: 'u1', dimension: 'hours', scope: 'global', rank: 1, score: 2,
      });
      expect(insertCalls[1][0]).toEqual({
        userId: 'u2', dimension: 'hours', scope: 'global', rank: 2, score: 1,
      });

      // Streak entries (next two inserts)
      expect(insertCalls[2][0]).toEqual({
        userId: 'u2', dimension: 'streak', scope: 'global', rank: 1, score: 30,
      });
      expect(insertCalls[3][0]).toEqual({
        userId: 'u1', dimension: 'streak', scope: 'global', rank: 2, score: 15,
      });
    });
  });
});