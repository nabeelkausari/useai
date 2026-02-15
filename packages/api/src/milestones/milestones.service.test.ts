import { Test, TestingModule } from '@nestjs/testing';
import { MilestonesService } from './milestones.service';
import { DRIZZLE } from '../database/database.provider';

function createMockDb() {
  const queryChain = {
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    offset: jest.fn().mockReturnThis(),
    values: jest.fn().mockResolvedValue(undefined),
  };

  return {
    insert: jest.fn().mockReturnValue(queryChain),
    select: jest.fn().mockReturnValue(queryChain),
    _chain: queryChain,
  };
}

function buildMilestoneInput(overrides: Record<string, unknown> = {}) {
  return {
    id: 'session-abc-123',
    title: 'Implemented OAuth2 login flow',
    category: 'authentication',
    complexity: 'medium',
    duration_minutes: 45,
    languages: ['typescript', 'sql'],
    client: 'vscode',
    chain_hash: 'a1b2c3d4e5f6',
    ...overrides,
  };
}

describe('MilestonesService', () => {
  let service: MilestonesService;
  let mockDb: ReturnType<typeof createMockDb>;

  beforeEach(async () => {
    mockDb = createMockDb();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MilestonesService,
        { provide: DRIZZLE, useValue: mockDb },
      ],
    }).compile();

    service = module.get<MilestonesService>(MilestonesService);
  });

  describe('publish', () => {
    const userId = 'user-7f3a9c21';

    it('inserts each milestone with correct fields and returns the published count', async () => {
      const milestones = [
        buildMilestoneInput(),
        buildMilestoneInput({
          id: 'session-def-456',
          title: 'Added rate limiting middleware',
          category: 'infrastructure',
          complexity: 'high',
          duration_minutes: 90,
          languages: ['typescript'],
          client: 'cursor',
          chain_hash: 'f6e5d4c3b2a1',
        }),
      ];

      const result = await service.publish(userId, milestones);

      expect(result).toEqual({ published: 2 });
      expect(mockDb.insert).toHaveBeenCalledTimes(2);

      const firstCallValues = mockDb._chain.values.mock.calls[0][0];
      expect(firstCallValues).toMatchObject({
        userId,
        sessionId: 'session-abc-123',
        title: 'Implemented OAuth2 login flow',
        category: 'authentication',
        complexity: 'medium',
        durationMinutes: 45,
        languages: ['typescript', 'sql'],
        client: 'vscode',
        chainHash: 'a1b2c3d4e5f6',
        published: true,
      });
      expect(firstCallValues.publishedAt).toBeInstanceOf(Date);

      const secondCallValues = mockDb._chain.values.mock.calls[1][0];
      expect(secondCallValues).toMatchObject({
        userId,
        sessionId: 'session-def-456',
        title: 'Added rate limiting middleware',
        category: 'infrastructure',
        complexity: 'high',
        durationMinutes: 90,
        languages: ['typescript'],
        client: 'cursor',
        chainHash: 'f6e5d4c3b2a1',
        published: true,
      });
      expect(secondCallValues.publishedAt).toBeInstanceOf(Date);
    });

    it('returns published count of zero when given an empty array', async () => {
      const result = await service.publish(userId, []);

      expect(result).toEqual({ published: 0 });
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('publishes a single milestone correctly', async () => {
      const milestones = [buildMilestoneInput()];

      const result = await service.publish(userId, milestones);

      expect(result).toEqual({ published: 1 });
      expect(mockDb.insert).toHaveBeenCalledTimes(1);
    });

    it('maps duration_minutes to durationMinutes and chain_hash to chainHash', async () => {
      const milestone = buildMilestoneInput({
        duration_minutes: 120,
        chain_hash: 'xyz789',
      });

      await service.publish(userId, [milestone]);

      const insertedValues = mockDb._chain.values.mock.calls[0][0];
      expect(insertedValues.durationMinutes).toBe(120);
      expect(insertedValues.chainHash).toBe('xyz789');
    });

    it('maps the milestone id field to sessionId', async () => {
      const milestone = buildMilestoneInput({ id: 'session-custom-id' });

      await service.publish(userId, [milestone]);

      const insertedValues = mockDb._chain.values.mock.calls[0][0];
      expect(insertedValues.sessionId).toBe('session-custom-id');
    });

    it('preserves languages array as-is', async () => {
      const milestone = buildMilestoneInput({
        languages: ['python', 'rust', 'go'],
      });

      await service.publish(userId, [milestone]);

      const insertedValues = mockDb._chain.values.mock.calls[0][0];
      expect(insertedValues.languages).toEqual(['python', 'rust', 'go']);
    });

    it('sets publishedAt to a recent timestamp', async () => {
      const before = new Date();
      await service.publish(userId, [buildMilestoneInput()]);
      const after = new Date();

      const insertedValues = mockDb._chain.values.mock.calls[0][0];
      const publishedAt = insertedValues.publishedAt as Date;
      expect(publishedAt.getTime()).toBeGreaterThanOrEqual(before.getTime());
      expect(publishedAt.getTime()).toBeLessThanOrEqual(after.getTime());
    });

    it('propagates database errors without catching them', async () => {
      mockDb._chain.values.mockRejectedValueOnce(
        new Error('unique constraint violation'),
      );

      await expect(
        service.publish(userId, [buildMilestoneInput()]),
      ).rejects.toThrow('unique constraint violation');
    });
  });

  describe('list', () => {
    const userId = 'user-8e4b2d10';

    it('returns milestones from the database query', async () => {
      const mockMilestones = [
        {
          id: 1,
          userId,
          sessionId: 'session-1',
          title: 'Built notification system',
          category: 'feature',
          createdAt: new Date('2025-12-15'),
        },
        {
          id: 2,
          userId,
          sessionId: 'session-2',
          title: 'Refactored auth module',
          category: 'refactor',
          createdAt: new Date('2025-12-10'),
        },
      ];
      mockDb._chain.offset.mockResolvedValueOnce(mockMilestones);

      const result = await service.list(userId, 10, 0);

      expect(result).toEqual(mockMilestones);
      expect(result).toHaveLength(2);
    });

    it('applies limit and offset for pagination', async () => {
      mockDb._chain.offset.mockResolvedValueOnce([]);

      await service.list(userId, 25, 50);

      expect(mockDb._chain.limit).toHaveBeenCalledWith(25);
      expect(mockDb._chain.offset).toHaveBeenCalledWith(50);
    });

    it('filters by the provided userId', async () => {
      mockDb._chain.offset.mockResolvedValueOnce([]);

      await service.list(userId, 10, 0);

      expect(mockDb._chain.where).toHaveBeenCalledTimes(1);
    });

    it('orders results by createdAt descending', async () => {
      mockDb._chain.offset.mockResolvedValueOnce([]);

      await service.list(userId, 10, 0);

      expect(mockDb._chain.orderBy).toHaveBeenCalledTimes(1);
    });

    it('returns an empty array when no milestones exist', async () => {
      mockDb._chain.offset.mockResolvedValueOnce([]);

      const result = await service.list(userId, 10, 0);

      expect(result).toEqual([]);
      expect(result).toHaveLength(0);
    });

    it('respects a limit of 1 for single-item queries', async () => {
      const singleItem = [
        {
          id: 5,
          userId,
          sessionId: 'session-5',
          title: 'Deployed to production',
          category: 'ops',
          createdAt: new Date('2026-01-20'),
        },
      ];
      mockDb._chain.offset.mockResolvedValueOnce(singleItem);

      const result = await service.list(userId, 1, 0);

      expect(result).toEqual(singleItem);
      expect(mockDb._chain.limit).toHaveBeenCalledWith(1);
    });

    it('handles large offset values for deep pagination', async () => {
      mockDb._chain.offset.mockResolvedValueOnce([]);

      await service.list(userId, 10, 10000);

      expect(mockDb._chain.offset).toHaveBeenCalledWith(10000);
    });

    it('propagates database errors', async () => {
      mockDb._chain.offset.mockRejectedValueOnce(
        new Error('connection refused'),
      );

      await expect(service.list(userId, 10, 0)).rejects.toThrow(
        'connection refused',
      );
    });

    it('calls the query chain methods in the correct order', async () => {
      const callOrder: string[] = [];
      mockDb.select.mockImplementation(() => {
        callOrder.push('select');
        return mockDb._chain;
      });
      mockDb._chain.from.mockImplementation(() => {
        callOrder.push('from');
        return mockDb._chain;
      });
      mockDb._chain.where.mockImplementation(() => {
        callOrder.push('where');
        return mockDb._chain;
      });
      mockDb._chain.orderBy.mockImplementation(() => {
        callOrder.push('orderBy');
        return mockDb._chain;
      });
      mockDb._chain.limit.mockImplementation(() => {
        callOrder.push('limit');
        return mockDb._chain;
      });
      mockDb._chain.offset.mockImplementation(() => {
        callOrder.push('offset');
        return Promise.resolve([]);
      });

      await service.list(userId, 10, 0);

      expect(callOrder).toEqual(['select', 'from', 'where', 'orderBy', 'limit', 'offset']);
    });
  });
});