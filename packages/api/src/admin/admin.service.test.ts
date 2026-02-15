import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { AdminService } from './admin.service';
import { DRIZZLE } from '../database/database.provider';

function createChain(resolveValue: any) {
  const chain: any = {
    select: jest.fn(),
    from: jest.fn(),
    where: jest.fn(),
    orderBy: jest.fn(),
    limit: jest.fn(),
    offset: jest.fn(),
    groupBy: jest.fn(),
    innerJoin: jest.fn(),
    update: jest.fn(),
    set: jest.fn(),
    returning: jest.fn().mockResolvedValue(resolveValue),
    then: (resolve: any, reject?: any) =>
      Promise.resolve(resolveValue).then(resolve, reject),
  };
  for (const key of Object.keys(chain)) {
    if (key === 'then' || key === 'returning') continue;
    chain[key].mockReturnValue(chain);
  }
  return chain;
}

describe('AdminService', () => {
  let service: AdminService;
  let mockDb: any;
  let selectResults: any[];
  let selectCallIndex: number;

  beforeEach(async () => {
    selectResults = [];
    selectCallIndex = 0;

    mockDb = {
      select: jest.fn().mockImplementation(() => {
        const result =
          selectResults[selectCallIndex] !== undefined
            ? selectResults[selectCallIndex]
            : [];
        selectCallIndex++;
        return createChain(result);
      }),
      update: jest.fn().mockImplementation(() => {
        return createChain([]);
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: DRIZZLE, useValue: mockDb },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
  });

  describe('getDashboard', () => {
    it('should return correct aggregation counts from database', async () => {
      selectResults = [
        [{ count: 42 }],
        [{ count: 150 }],
        [{ count: 8 }],
        [{ count: 365 }],
        [{ hours: 1234.5 }],
        [{ count: 3 }],
      ];

      const result = await service.getDashboard();

      expect(result).toEqual({
        users: 42,
        sessions: 150,
        milestones: 8,
        syncs: 365,
        total_hours: 1234.5,
        active_alerts: 3,
      });
    });

    it('should round total_hours to one decimal place (99.9567 → 100)', async () => {
      selectResults = [
        [{ count: 1 }],
        [{ count: 1 }],
        [{ count: 1 }],
        [{ count: 1 }],
        [{ hours: 99.9567 }],
        [{ count: 0 }],
      ];

      const result = await service.getDashboard();

      expect(result.total_hours).toBe(100);
    });

    it('should round total_hours 12.34 down to 12.3', async () => {
      selectResults = [
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ hours: 12.34 }],
        [{ count: 0 }],
      ];

      const result = await service.getDashboard();

      expect(result.total_hours).toBe(12.3);
    });

    it('should round total_hours 12.35 up to 12.4', async () => {
      selectResults = [
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ hours: 12.35 }],
        [{ count: 0 }],
      ];

      const result = await service.getDashboard();

      expect(result.total_hours).toBe(12.4);
    });

    it('should default to zero when database returns undefined rows', async () => {
      selectResults = [
        [undefined],
        [undefined],
        [undefined],
        [undefined],
        [undefined],
        [undefined],
      ];

      const result = await service.getDashboard();

      expect(result).toEqual({
        users: 0,
        sessions: 0,
        milestones: 0,
        syncs: 0,
        total_hours: 0,
        active_alerts: 0,
      });
    });

    it('should default to zero when database returns empty arrays', async () => {
      selectResults = [[], [], [], [], [], []];

      const result = await service.getDashboard();

      expect(result).toEqual({
        users: 0,
        sessions: 0,
        milestones: 0,
        syncs: 0,
        total_hours: 0,
        active_alerts: 0,
      });
    });

    it('should handle null hours gracefully', async () => {
      selectResults = [
        [{ count: 5 }],
        [{ count: 10 }],
        [{ count: 2 }],
        [{ count: 30 }],
        [{ hours: null }],
        [{ count: 1 }],
      ];

      const result = await service.getDashboard();

      expect(result.total_hours).toBe(0);
    });

    it('should make six select calls for all dashboard metrics', async () => {
      selectResults = [
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ count: 0 }],
        [{ hours: 0 }],
        [{ count: 0 }],
      ];

      await service.getDashboard();

      expect(mockDb.select).toHaveBeenCalledTimes(6);
    });
  });

  describe('getAnalytics', () => {
    it('should accumulate language seconds across multiple sync rows', async () => {
      selectResults = [
        [
          { date: '2025-01-15', activeUsers: 3, totalSeconds: 7200 },
          { date: '2025-01-14', activeUsers: 2, totalSeconds: 3600 },
        ],
        [
          { languages: { TypeScript: 3600, Python: 1800 } },
          { languages: { TypeScript: 1200, Rust: 900 } },
          { languages: { Python: 600 } },
        ],
      ];

      const result = await service.getAnalytics();

      expect(result.language_breakdown).toEqual({
        TypeScript: 4800,
        Python: 2400,
        Rust: 900,
      });
    });

    it('should return daily_active data from database', async () => {
      const dailyActiveData = [
        { date: '2025-02-10', activeUsers: 5, totalSeconds: 18000 },
        { date: '2025-02-09', activeUsers: 3, totalSeconds: 10800 },
      ];
      selectResults = [dailyActiveData, []];

      const result = await service.getAnalytics();

      expect(result.daily_active).toEqual(dailyActiveData);
    });

    it('should return empty language breakdown when no syncs exist', async () => {
      selectResults = [[], []];

      const result = await service.getAnalytics();

      expect(result.language_breakdown).toEqual({});
      expect(result.daily_active).toEqual([]);
    });

    it('should skip rows with null languages', async () => {
      selectResults = [
        [],
        [
          { languages: null },
          { languages: { Go: 500 } },
          { languages: null },
        ],
      ];

      const result = await service.getAnalytics();

      expect(result.language_breakdown).toEqual({ Go: 500 });
    });

    it('should sum a single language across many rows correctly', async () => {
      selectResults = [
        [],
        [
          { languages: { JavaScript: 100 } },
          { languages: { JavaScript: 200 } },
          { languages: { JavaScript: 300 } },
          { languages: { JavaScript: 400 } },
        ],
      ];

      const result = await service.getAnalytics();

      expect(result.language_breakdown).toEqual({ JavaScript: 1000 });
    });

    it('should handle rows with empty language objects', async () => {
      selectResults = [
        [],
        [
          { languages: {} },
          { languages: { Ruby: 750 } },
          { languages: {} },
        ],
      ];

      const result = await service.getAnalytics();

      expect(result.language_breakdown).toEqual({ Ruby: 750 });
    });
  });

  describe('flagMilestone', () => {
    it('should flag a milestone and return the updated record', async () => {
      const milestoneId = 'milestone-abc-123';
      const reason = 'Contains inappropriate content';
      const updatedMilestone = {
        id: milestoneId,
        flagged: true,
        flagReason: reason,
        title: 'First 100 commits',
        createdAt: new Date('2025-01-01'),
      };

      mockDb.update = jest.fn().mockImplementation(() =>
        createChain([updatedMilestone]),
      );

      const result = await service.flagMilestone(milestoneId, reason);

      expect(result).toEqual(updatedMilestone);
      expect(result.flagged).toBe(true);
      expect(result.flagReason).toBe(reason);
    });

    it('should throw NotFoundException when milestone ID does not exist', async () => {
      mockDb.update = jest.fn().mockImplementation(() => createChain([]));

      await expect(
        service.flagMilestone('milestone-does-not-exist', 'spam content'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException with descriptive message', async () => {
      mockDb.update = jest.fn().mockImplementation(() => createChain([]));

      await expect(
        service.flagMilestone('invalid-id', 'test reason'),
      ).rejects.toThrow('Milestone not found');
    });

    it('should call update with flagged true and the provided reason', async () => {
      const milestoneId = 'milestone-xyz-789';
      const reason = 'Suspected gaming of metrics';
      const milestone = { id: milestoneId, flagged: true, flagReason: reason };

      const updateChain = createChain([milestone]);
      mockDb.update = jest.fn().mockReturnValue(updateChain);

      await service.flagMilestone(milestoneId, reason);

      expect(mockDb.update).toHaveBeenCalled();
      expect(updateChain.set).toHaveBeenCalledWith({
        flagged: true,
        flagReason: reason,
      });
    });
  });

  describe('getAlerts', () => {
    it('should return only non-dismissed alerts when includeDismissed is false', async () => {
      const activeAlerts = [
        { id: 'alert-1', message: 'High CPU usage', dismissed: false, createdAt: new Date('2025-02-15') },
        { id: 'alert-2', message: 'Disk space low', dismissed: false, createdAt: new Date('2025-02-14') },
      ];
      selectResults = [activeAlerts];

      const result = await service.getAlerts(10, false);

      expect(result).toEqual(activeAlerts);
      expect(result).toHaveLength(2);
    });

    it('should include dismissed alerts when includeDismissed is true', async () => {
      const allAlerts = [
        { id: 'alert-1', message: 'High CPU usage', dismissed: false, createdAt: new Date('2025-02-15') },
        { id: 'alert-2', message: 'Resolved: Memory leak', dismissed: true, createdAt: new Date('2025-02-13') },
        { id: 'alert-3', message: 'Disk space low', dismissed: false, createdAt: new Date('2025-02-12') },
      ];
      selectResults = [allAlerts];

      const result = await service.getAlerts(50, true);

      expect(result).toEqual(allAlerts);
      expect(result).toHaveLength(3);
    });

    it('should apply where filter when includeDismissed is false', async () => {
      const selectChain = createChain([]);
      mockDb.select = jest.fn().mockReturnValue(selectChain);

      await service.getAlerts(20, false);

      expect(selectChain.where).toHaveBeenCalled();
    });

    it('should not apply where filter when includeDismissed is true', async () => {
      const selectChain = createChain([]);
      mockDb.select = jest.fn().mockReturnValue(selectChain);

      await service.getAlerts(20, true);

      expect(selectChain.where).not.toHaveBeenCalled();
    });

    it('should respect the limit parameter', async () => {
      const selectChain = createChain([]);
      mockDb.select = jest.fn().mockReturnValue(selectChain);

      await service.getAlerts(5, false);

      expect(selectChain.limit).toHaveBeenCalledWith(5);
    });

    it('should return empty array when no alerts match', async () => {
      selectResults = [[]];

      const result = await service.getAlerts(100, false);

      expect(result).toEqual([]);
    });
  });

  describe('getSystemHealth', () => {
    it('should return healthy status when database query succeeds', async () => {
      selectResults = [[{ one: 1 }]];

      const result = await service.getSystemHealth();

      expect(result.status).toBe('healthy');
      expect(result.database).toBe('connected');
      expect(result.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('should return unhealthy status when database throws synchronously', async () => {
      mockDb.select = jest.fn().mockImplementation(() => {
        throw new Error('Database crashed');
      });

      const result = await service.getSystemHealth();

      expect(result.status).toBe('unhealthy');
      expect(result.database).toBe('disconnected');
      expect(result.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });

    it('should return unhealthy status when database query rejects', async () => {
      mockDb.select = jest.fn().mockImplementation(() => {
        const chain = createChain([]);
        chain.from = jest.fn().mockImplementation(() => {
          const fromChain: any = {
            limit: jest.fn().mockImplementation(() => {
              return {
                then: (_res: any, rej: any) =>
                  Promise.reject(new Error('Connection refused')).catch(rej),
              };
            }),
          };
          return fromChain;
        });
        return chain;
      });

      const result = await service.getSystemHealth();

      expect(result.status).toBe('unhealthy');
      expect(result.database).toBe('disconnected');
    });

    it('should return a valid ISO timestamp in healthy state', async () => {
      selectResults = [[{ one: 1 }]];

      const before = new Date();
      const result = await service.getSystemHealth();
      const after = new Date();

      const timestamp = new Date(result.timestamp);
      expect(timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
      expect(timestamp.getTime()).toBeLessThanOrEqual(after.getTime() + 1000);
    });

    it('should return a valid ISO timestamp in unhealthy state', async () => {
      mockDb.select = jest.fn().mockImplementation(() => {
        throw new Error('FATAL: database system is shutting down');
      });

      const before = new Date();
      const result = await service.getSystemHealth();
      const after = new Date();

      expect(result.status).toBe('unhealthy');
      const timestamp = new Date(result.timestamp);
      expect(timestamp.getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
      expect(timestamp.getTime()).toBeLessThanOrEqual(after.getTime() + 1000);
    });

    it('should not propagate database errors to the caller', async () => {
      mockDb.select = jest.fn().mockImplementation(() => {
        throw new Error('FATAL: database system is shutting down');
      });

      await expect(service.getSystemHealth()).resolves.toEqual(
        expect.objectContaining({
          status: 'unhealthy',
          database: 'disconnected',
        }),
      );
    });
  });
});