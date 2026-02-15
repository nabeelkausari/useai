import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminGuard } from './admin.guard';

const mockDashboardData = {
  totalUsers: 142,
  activeSessions: 37,
  totalMilestones: 891,
  syncErrors: 3,
};

const mockUsers = [
  { id: 'usr_01', email: 'alice@example.com', createdAt: '2025-11-01' },
  { id: 'usr_02', email: 'bob@example.com', createdAt: '2025-11-15' },
];

const mockSessions = [
  { id: 'sess_01', userId: 'usr_01', startedAt: '2025-12-01T10:00:00Z', duration: 3600 },
  { id: 'sess_02', userId: 'usr_02', startedAt: '2025-12-02T14:30:00Z', duration: 1800 },
];

const mockMilestones = [
  { id: 'ms_01', title: 'Implemented authentication', category: 'feature', flagged: false },
  { id: 'ms_02', title: 'Fixed race condition', category: 'bugfix', flagged: true },
];

const mockSyncs = [
  { id: 'sync_01', status: 'completed', syncedAt: '2025-12-10T08:00:00Z' },
  { id: 'sync_02', status: 'failed', syncedAt: '2025-12-10T09:00:00Z', error: 'timeout' },
];

const mockAlerts = [
  { id: 'alert_01', message: 'High error rate detected', dismissed: false },
  { id: 'alert_02', message: 'Disk space low', dismissed: true },
];

const mockLeaderboard = [
  { userId: 'usr_01', email: 'alice@example.com', hours: 120 },
  { userId: 'usr_02', email: 'bob@example.com', hours: 95 },
];

const mockHealth = {
  status: 'healthy',
  database: 'connected',
  redis: 'connected',
  uptime: 86400,
};

const mockAnalytics = {
  dailyActiveUsers: 45,
  weeklyActiveUsers: 112,
  averageSessionDuration: 2400,
};

describe('AdminController', () => {
  let app: INestApplication;
  let adminService: jest.Mocked<AdminService>;

  beforeEach(async () => {
    const mockAdminService = {
      getDashboard: jest.fn(),
      getUsers: jest.fn(),
      getSessions: jest.fn(),
      getMilestones: jest.fn(),
      flagMilestone: jest.fn(),
      getSyncs: jest.fn(),
      getAnalytics: jest.fn(),
      getAlerts: jest.fn(),
      getLeaderboard: jest.fn(),
      getSystemHealth: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [
        { provide: AdminService, useValue: mockAdminService },
      ],
    })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = module.createNestApplication();
    await app.init();

    adminService = module.get(AdminService) as jest.Mocked<AdminService>;
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/admin/dashboard', () => {
    it('returns dashboard data', async () => {
      adminService.getDashboard.mockResolvedValue(mockDashboardData);

      const response = await request(app.getHttpServer())
        .get('/api/admin/dashboard')
        .expect(200);

      expect(response.body).toEqual(mockDashboardData);
      expect(adminService.getDashboard).toHaveBeenCalledTimes(1);
    });
  });

  describe('GET /api/admin/users', () => {
    it('returns users with default limit=50 and offset=0 when no query params provided', async () => {
      adminService.getUsers.mockResolvedValue(mockUsers);

      const response = await request(app.getHttpServer())
        .get('/api/admin/users')
        .expect(200);

      expect(response.body).toEqual(mockUsers);
      expect(adminService.getUsers).toHaveBeenCalledWith(50, 0);
    });

    it('parses custom limit and offset from query parameters', async () => {
      adminService.getUsers.mockResolvedValue(mockUsers);

      await request(app.getHttpServer())
        .get('/api/admin/users?limit=10&offset=20')
        .expect(200);

      expect(adminService.getUsers).toHaveBeenCalledWith(10, 20);
    });

    it('uses default offset when only limit is provided', async () => {
      adminService.getUsers.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/users?limit=25')
        .expect(200);

      expect(adminService.getUsers).toHaveBeenCalledWith(25, 0);
    });

    it('uses default limit when only offset is provided', async () => {
      adminService.getUsers.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/users?offset=5')
        .expect(200);

      expect(adminService.getUsers).toHaveBeenCalledWith(50, 5);
    });
  });

  describe('GET /api/admin/sessions', () => {
    it('returns sessions with default limit=50 and offset=0', async () => {
      adminService.getSessions.mockResolvedValue(mockSessions);

      const response = await request(app.getHttpServer())
        .get('/api/admin/sessions')
        .expect(200);

      expect(response.body).toEqual(mockSessions);
      expect(adminService.getSessions).toHaveBeenCalledWith(50, 0);
    });

    it('parses custom limit and offset from query parameters', async () => {
      adminService.getSessions.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/sessions?limit=15&offset=30')
        .expect(200);

      expect(adminService.getSessions).toHaveBeenCalledWith(15, 30);
    });
  });

  describe('GET /api/admin/milestones', () => {
    it('returns milestones with default limit=50, offset=0, and flagged=false', async () => {
      adminService.getMilestones.mockResolvedValue(mockMilestones);

      const response = await request(app.getHttpServer())
        .get('/api/admin/milestones')
        .expect(200);

      expect(response.body).toEqual(mockMilestones);
      expect(adminService.getMilestones).toHaveBeenCalledWith(50, 0, false);
    });

    it('passes flagged=true when query param is "true"', async () => {
      adminService.getMilestones.mockResolvedValue([mockMilestones[1]]);

      const response = await request(app.getHttpServer())
        .get('/api/admin/milestones?flagged=true')
        .expect(200);

      expect(response.body).toEqual([mockMilestones[1]]);
      expect(adminService.getMilestones).toHaveBeenCalledWith(50, 0, true);
    });

    it('passes flagged=false for any value other than "true"', async () => {
      adminService.getMilestones.mockResolvedValue(mockMilestones);

      await request(app.getHttpServer())
        .get('/api/admin/milestones?flagged=false')
        .expect(200);

      expect(adminService.getMilestones).toHaveBeenCalledWith(50, 0, false);
    });

    it('passes flagged=false for arbitrary non-"true" strings', async () => {
      adminService.getMilestones.mockResolvedValue(mockMilestones);

      await request(app.getHttpServer())
        .get('/api/admin/milestones?flagged=yes')
        .expect(200);

      expect(adminService.getMilestones).toHaveBeenCalledWith(50, 0, false);
    });

    it('combines custom limit, offset, and flagged filter', async () => {
      adminService.getMilestones.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/milestones?limit=5&offset=10&flagged=true')
        .expect(200);

      expect(adminService.getMilestones).toHaveBeenCalledWith(5, 10, true);
    });
  });

  describe('PATCH /api/admin/milestones/:id/flag', () => {
    it('flags a milestone with the provided reason', async () => {
      const flagResult = { id: 'ms_01', flagged: true, reason: 'Contains proprietary project name' };
      adminService.flagMilestone.mockResolvedValue(flagResult);

      const response = await request(app.getHttpServer())
        .patch('/api/admin/milestones/ms_01/flag')
        .send({ reason: 'Contains proprietary project name' })
        .expect(200);

      expect(response.body).toEqual(flagResult);
      expect(adminService.flagMilestone).toHaveBeenCalledWith('ms_01', 'Contains proprietary project name');
    });

    it('passes the milestone id from the URL path parameter', async () => {
      adminService.flagMilestone.mockResolvedValue({ id: 'ms_99', flagged: true, reason: 'test' });

      await request(app.getHttpServer())
        .patch('/api/admin/milestones/ms_99/flag')
        .send({ reason: 'Inappropriate content' })
        .expect(200);

      expect(adminService.flagMilestone).toHaveBeenCalledWith('ms_99', 'Inappropriate content');
    });
  });

  describe('GET /api/admin/syncs', () => {
    it('returns syncs with default limit=50 and offset=0', async () => {
      adminService.getSyncs.mockResolvedValue(mockSyncs);

      const response = await request(app.getHttpServer())
        .get('/api/admin/syncs')
        .expect(200);

      expect(response.body).toEqual(mockSyncs);
      expect(adminService.getSyncs).toHaveBeenCalledWith(50, 0);
    });

    it('parses custom limit and offset from query parameters', async () => {
      adminService.getSyncs.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/syncs?limit=100&offset=50')
        .expect(200);

      expect(adminService.getSyncs).toHaveBeenCalledWith(100, 50);
    });
  });

  describe('GET /api/admin/alerts', () => {
    it('returns alerts with default limit=50 and dismissed=false', async () => {
      adminService.getAlerts.mockResolvedValue(mockAlerts);

      const response = await request(app.getHttpServer())
        .get('/api/admin/alerts')
        .expect(200);

      expect(response.body).toEqual(mockAlerts);
      expect(adminService.getAlerts).toHaveBeenCalledWith(50, false);
    });

    it('passes dismissed=true when query param is "true"', async () => {
      adminService.getAlerts.mockResolvedValue([mockAlerts[1]]);

      const response = await request(app.getHttpServer())
        .get('/api/admin/alerts?dismissed=true')
        .expect(200);

      expect(response.body).toEqual([mockAlerts[1]]);
      expect(adminService.getAlerts).toHaveBeenCalledWith(50, true);
    });

    it('passes dismissed=false for values other than "true"', async () => {
      adminService.getAlerts.mockResolvedValue(mockAlerts);

      await request(app.getHttpServer())
        .get('/api/admin/alerts?dismissed=no')
        .expect(200);

      expect(adminService.getAlerts).toHaveBeenCalledWith(50, false);
    });

    it('parses custom limit alongside dismissed filter', async () => {
      adminService.getAlerts.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/alerts?limit=10&dismissed=true')
        .expect(200);

      expect(adminService.getAlerts).toHaveBeenCalledWith(10, true);
    });
  });

  describe('GET /api/admin/leaderboard', () => {
    it('returns leaderboard with default dimension="hours" and scope="global"', async () => {
      adminService.getLeaderboard.mockResolvedValue(mockLeaderboard);

      const response = await request(app.getHttpServer())
        .get('/api/admin/leaderboard')
        .expect(200);

      expect(response.body).toEqual(mockLeaderboard);
      expect(adminService.getLeaderboard).toHaveBeenCalledWith('hours', 'global');
    });

    it('passes custom dimension from query parameter', async () => {
      adminService.getLeaderboard.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/leaderboard?dimension=sessions')
        .expect(200);

      expect(adminService.getLeaderboard).toHaveBeenCalledWith('sessions', 'global');
    });

    it('passes custom scope from query parameter', async () => {
      adminService.getLeaderboard.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/leaderboard?scope=team')
        .expect(200);

      expect(adminService.getLeaderboard).toHaveBeenCalledWith('hours', 'team');
    });

    it('passes both custom dimension and scope', async () => {
      adminService.getLeaderboard.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/admin/leaderboard?dimension=milestones&scope=weekly')
        .expect(200);

      expect(adminService.getLeaderboard).toHaveBeenCalledWith('milestones', 'weekly');
    });
  });

  describe('GET /api/admin/health', () => {
    it('returns system health status', async () => {
      adminService.getSystemHealth.mockResolvedValue(mockHealth);

      const response = await request(app.getHttpServer())
        .get('/api/admin/health')
        .expect(200);

      expect(response.body).toEqual(mockHealth);
      expect(adminService.getSystemHealth).toHaveBeenCalledTimes(1);
    });
  });

  describe('AdminGuard protection', () => {
    it('rejects requests when the guard denies access', async () => {
      const guardedModule: TestingModule = await Test.createTestingModule({
        controllers: [AdminController],
        providers: [
          { provide: AdminService, useValue: { getDashboard: jest.fn() } },
        ],
      })
        .overrideGuard(AdminGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const guardedApp = guardedModule.createNestApplication();
      await guardedApp.init();

      await request(guardedApp.getHttpServer())
        .get('/api/admin/dashboard')
        .expect(403);

      await guardedApp.close();
    });
  });
});