import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, BadRequestException } from '@nestjs/common';
import * as request from 'supertest';

import { AdminController } from './admin/admin.controller';
import { AdminService } from './admin/admin.service';
import { AdminGuard } from './admin/admin.guard';

import { SyncController } from './sync/sync.controller';
import { SyncService } from './sync/sync.service';

import { MilestonesController } from './milestones/milestones.controller';
import { MilestonesService } from './milestones/milestones.service';

import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';

import { LeaderboardController } from './leaderboard/leaderboard.controller';
import { LeaderboardService } from './leaderboard/leaderboard.service';

import { UsersController } from './users/users.controller';
import { UsersService } from './users/users.service';

import { ProfilesController } from './profiles/profiles.controller';
import { ProfilesService } from './profiles/profiles.service';

import { KeysController } from './keys/keys.controller';
import { KeysService } from './keys/keys.service';

import { RenderController } from './render/render.controller';
import { RenderService } from './render/render.service';

import { JwtAuthGuard } from './common/guards/jwt-auth.guard';

// ─── Mock factories ───────────────────────────────────────────────────────────

const mockAdminService = {
  getDashboard: jest.fn().mockResolvedValue({ users: 100, sessions: 50 }),
  getUsers: jest.fn().mockResolvedValue({ data: [], total: 0 }),
  getSessions: jest.fn().mockResolvedValue({ data: [], total: 0 }),
  getMilestones: jest.fn().mockResolvedValue({ data: [], total: 0 }),
  flagMilestone: jest.fn().mockResolvedValue({ flagged: true }),
  getSyncs: jest.fn().mockResolvedValue({ data: [], total: 0 }),
  getAnalytics: jest.fn().mockResolvedValue({ dau: 42 }),
  getAlerts: jest.fn().mockResolvedValue({ data: [], total: 0 }),
  getLeaderboard: jest.fn().mockResolvedValue({ entries: [] }),
  getSystemHealth: jest.fn().mockResolvedValue({ status: 'ok' }),
};

const mockSyncService = {
  processSync: jest.fn().mockResolvedValue({ synced: true }),
};

const mockMilestonesService = {
  publish: jest.fn().mockResolvedValue({ published: 2 }),
  list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
};

const mockAuthService = {
  sendOtp: jest.fn().mockResolvedValue(undefined),
  verifyOtp: jest.fn().mockResolvedValue({ access_token: 'jwt-token' }),
};

const mockLeaderboardService = {
  getLeaderboard: jest.fn().mockResolvedValue({ entries: [] }),
};

const mockUsersService = {
  findById: jest.fn().mockResolvedValue({ id: 'u1', username: 'alice' }),
  update: jest.fn().mockResolvedValue({ id: 'u1', username: 'alice_updated' }),
};

const mockProfilesService = {
  getPublicProfile: jest.fn().mockResolvedValue({ username: 'alice', bio: 'hi' }),
};

const mockKeysService = {
  registerPublicKey: jest.fn().mockResolvedValue({ registered: true }),
};

const mockRenderService = {
  enqueueRender: jest.fn().mockResolvedValue({ job_id: 'r1' }),
};

// ─── Guard stubs ──────────────────────────────────────────────────────────────

const alwaysAllowGuard = { canActivate: () => true };

// Fake JwtAuthGuard that injects a user onto the request
const fakeJwtAuthGuard = {
  canActivate: (context: any) => {
    const req = context.switchToHttp().getRequest();
    req.user = { sub: 'test-user-id' };
    return true;
  },
};

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('AdminController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminController],
      providers: [{ provide: AdminService, useValue: mockAdminService }],
    })
      .overrideGuard(AdminGuard)
      .useValue(alwaysAllowGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  // ── GET /api/admin/dashboard ────────────────────────────────────────────

  describe('GET /api/admin/dashboard', () => {
    it('should return dashboard data', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/dashboard')
        .expect(200);

      expect(mockAdminService.getDashboard).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({ users: 100, sessions: 50 });
    });
  });

  // ── GET /api/admin/users ────────────────────────────────────────────────

  describe('GET /api/admin/users', () => {
    it('should return users with default pagination', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/users')
        .expect(200);

      expect(mockAdminService.getUsers).toHaveBeenCalledWith(50, 0);
    });

    it('should pass custom limit and offset', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/users?limit=10&offset=20')
        .expect(200);

      expect(mockAdminService.getUsers).toHaveBeenCalledWith(10, 20);
    });
  });

  // ── GET /api/admin/sessions ─────────────────────────────────────────────

  describe('GET /api/admin/sessions', () => {
    it('should return sessions with default pagination', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/sessions')
        .expect(200);

      expect(mockAdminService.getSessions).toHaveBeenCalledWith(50, 0);
    });

    it('should pass custom limit and offset', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/sessions?limit=5&offset=10')
        .expect(200);

      expect(mockAdminService.getSessions).toHaveBeenCalledWith(5, 10);
    });
  });

  // ── GET /api/admin/milestones ───────────────────────────────────────────

  describe('GET /api/admin/milestones', () => {
    it('should return milestones with defaults', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/milestones')
        .expect(200);

      expect(mockAdminService.getMilestones).toHaveBeenCalledWith(50, 0, false);
    });

    it('should pass flagged=true when query param set', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/milestones?flagged=true')
        .expect(200);

      expect(mockAdminService.getMilestones).toHaveBeenCalledWith(50, 0, true);
    });

    it('should parse limit and offset', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/milestones?limit=25&offset=5&flagged=true')
        .expect(200);

      expect(mockAdminService.getMilestones).toHaveBeenCalledWith(25, 5, true);
    });
  });

  // ── PATCH /api/admin/milestones/:id/flag ────────────────────────────────

  describe('PATCH /api/admin/milestones/:id/flag', () => {
    it('should flag a milestone with reason', async () => {
      const res = await request(app.getHttpServer())
        .patch('/api/admin/milestones/m123/flag')
        .send({ reason: 'inappropriate content' })
        .expect(200);

      expect(mockAdminService.flagMilestone).toHaveBeenCalledWith(
        'm123',
        'inappropriate content',
      );
      expect(res.body).toEqual({ flagged: true });
    });
  });

  // ── GET /api/admin/syncs ────────────────────────────────────────────────

  describe('GET /api/admin/syncs', () => {
    it('should return syncs with default pagination', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/syncs')
        .expect(200);

      expect(mockAdminService.getSyncs).toHaveBeenCalledWith(50, 0);
    });

    it('should pass custom limit and offset', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/syncs?limit=3&offset=6')
        .expect(200);

      expect(mockAdminService.getSyncs).toHaveBeenCalledWith(3, 6);
    });
  });

  // ── GET /api/admin/analytics ────────────────────────────────────────────

  describe('GET /api/admin/analytics', () => {
    it('should return analytics', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/analytics')
        .expect(200);

      expect(mockAdminService.getAnalytics).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({ dau: 42 });
    });
  });

  // ── GET /api/admin/alerts ───────────────────────────────────────────────

  describe('GET /api/admin/alerts', () => {
    it('should return alerts with defaults', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/alerts')
        .expect(200);

      expect(mockAdminService.getAlerts).toHaveBeenCalledWith(50, false);
    });

    it('should pass dismissed=true', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/alerts?dismissed=true')
        .expect(200);

      expect(mockAdminService.getAlerts).toHaveBeenCalledWith(50, true);
    });

    it('should pass custom limit', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/alerts?limit=10&dismissed=true')
        .expect(200);

      expect(mockAdminService.getAlerts).toHaveBeenCalledWith(10, true);
    });
  });

  // ── GET /api/admin/leaderboard ──────────────────────────────────────────

  describe('GET /api/admin/leaderboard', () => {
    it('should return leaderboard with defaults', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/leaderboard')
        .expect(200);

      expect(mockAdminService.getLeaderboard).toHaveBeenCalledWith('hours', 'global');
    });

    it('should pass custom dimension and scope', async () => {
      await request(app.getHttpServer())
        .get('/api/admin/leaderboard?dimension=streak&scope=weekly')
        .expect(200);

      expect(mockAdminService.getLeaderboard).toHaveBeenCalledWith('streak', 'weekly');
    });
  });

  // ── GET /api/admin/health ───────────────────────────────────────────────

  describe('GET /api/admin/health', () => {
    it('should return system health', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/admin/health')
        .expect(200);

      expect(mockAdminService.getSystemHealth).toHaveBeenCalledTimes(1);
      expect(res.body).toEqual({ status: 'ok' });
    });
  });

  // ── AdminGuard binding ──────────────────────────────────────────────────

  describe('AdminGuard binding', () => {
    it('should reject when AdminGuard denies access', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [AdminController],
        providers: [{ provide: AdminService, useValue: mockAdminService }],
      })
        .overrideGuard(AdminGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .get('/api/admin/dashboard')
        .expect(403);

      await restrictedApp.close();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// SYNC CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('SyncController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [{ provide: SyncService, useValue: mockSyncService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/sync', () => {
    it('should process sync with user id and body', async () => {
      const payload = { date: '2026-02-15', sessions: [{ id: 's1' }] };

      const res = await request(app.getHttpServer())
        .post('/api/sync')
        .send(payload)
        .expect(201);

      expect(mockSyncService.processSync).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({ date: '2026-02-15' }),
      );
      expect(res.body).toEqual({ synced: true });
    });

    it('should pass empty body through', async () => {
      await request(app.getHttpServer())
        .post('/api/sync')
        .send({})
        .expect(201);

      expect(mockSyncService.processSync).toHaveBeenCalledWith('test-user-id', {});
    });
  });

  describe('JwtAuthGuard binding', () => {
    it('should reject when JwtAuthGuard denies access', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [SyncController],
        providers: [{ provide: SyncService, useValue: mockSyncService }],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .post('/api/sync')
        .send({ data: 'test' })
        .expect(403);

      await restrictedApp.close();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// MILESTONES CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('MilestonesController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MilestonesController],
      providers: [
        { provide: MilestonesService, useValue: mockMilestonesService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  // ── POST /api/publish ──────────────────────────────────────────────────

  describe('POST /api/publish', () => {
    it('should publish milestones for the authenticated user', async () => {
      const payload = { milestones: [{ title: 'milestone-1' }, { title: 'milestone-2' }] };

      const res = await request(app.getHttpServer())
        .post('/api/publish')
        .send(payload)
        .expect(201);

      expect(mockMilestonesService.publish).toHaveBeenCalledWith(
        'test-user-id',
        payload.milestones,
      );
      expect(res.body).toEqual({ published: 2 });
    });

    it('should handle empty milestones array', async () => {
      await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: [] })
        .expect(201);

      expect(mockMilestonesService.publish).toHaveBeenCalledWith('test-user-id', []);
    });
  });

  // ── GET /api/milestones ────────────────────────────────────────────────

  describe('GET /api/milestones', () => {
    it('should list milestones with default pagination', async () => {
      await request(app.getHttpServer())
        .get('/api/milestones')
        .expect(200);

      expect(mockMilestonesService.list).toHaveBeenCalledWith('test-user-id', 50, 0);
    });

    it('should pass custom limit and offset', async () => {
      await request(app.getHttpServer())
        .get('/api/milestones?limit=10&offset=5')
        .expect(200);

      expect(mockMilestonesService.list).toHaveBeenCalledWith('test-user-id', 10, 5);
    });
  });

  describe('JwtAuthGuard binding', () => {
    it('should reject unauthenticated requests', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [MilestonesController],
        providers: [
          { provide: MilestonesService, useValue: mockMilestonesService },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .post('/api/publish')
        .send({ milestones: [] })
        .expect(403);

      await request(restrictedApp.getHttpServer())
        .get('/api/milestones')
        .expect(403);

      await restrictedApp.close();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// AUTH CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('AuthController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: mockAuthService }],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  // ── POST /api/auth/send-otp ────────────────────────────────────────────

  describe('POST /api/auth/send-otp', () => {
    it('should send OTP and return success message', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: 'user@example.com' })
        .expect(201);

      expect(mockAuthService.sendOtp).toHaveBeenCalledWith('user@example.com');
      expect(res.body).toEqual({ message: 'OTP sent' });
    });

    it('should throw 400 when email is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({})
        .expect(400);
    });

    it('should throw 400 when body is empty', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send()
        .expect(400);
    });
  });

  // ── POST /api/auth/verify-otp ──────────────────────────────────────────

  describe('POST /api/auth/verify-otp', () => {
    it('should verify OTP and return token', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: 'user@example.com', code: '123456' })
        .expect(201);

      expect(mockAuthService.verifyOtp).toHaveBeenCalledWith(
        'user@example.com',
        '123456',
      );
      expect(res.body).toEqual({ access_token: 'jwt-token' });
    });

    it('should throw 400 when email is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ code: '123456' })
        .expect(400);
    });

    it('should throw 400 when code is missing', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: 'user@example.com' })
        .expect(400);
    });

    it('should throw 400 when both fields are missing', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({})
        .expect(400);
    });
  });

  // ── No guard on auth routes ─────────────────────────────────────────────

  describe('No auth guard', () => {
    it('should be accessible without authentication', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: 'anyone@example.com' })
        .expect(201);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// LEADERBOARD CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('LeaderboardController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaderboardController],
      providers: [
        { provide: LeaderboardService, useValue: mockLeaderboardService },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/leaderboard', () => {
    it('should return leaderboard with default params', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(200);

      expect(mockLeaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'global',
        50,
      );
      expect(res.body).toEqual({ entries: [] });
    });

    it('should pass custom dimension, scope, and limit', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=streak&scope=weekly&limit=10')
        .expect(200);

      expect(mockLeaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'streak',
        'weekly',
        10,
      );
    });

    it('should use default for partially supplied params', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=sessions')
        .expect(200);

      expect(mockLeaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'sessions',
        'global',
        50,
      );
    });
  });

  describe('No auth guard', () => {
    it('should be accessible without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(200);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// USERS CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('UsersController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  // ── GET /api/users/me ──────────────────────────────────────────────────

  describe('GET /api/users/me', () => {
    it('should return current user profile', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(200);

      expect(mockUsersService.findById).toHaveBeenCalledWith('test-user-id');
      expect(res.body).toEqual({ id: 'u1', username: 'alice' });
    });
  });

  // ── PATCH /api/users/me ────────────────────────────────────────────────

  describe('PATCH /api/users/me', () => {
    it('should update current user with provided fields', async () => {
      const updates = { username: 'alice_updated', display_name: 'Alice U' };

      const res = await request(app.getHttpServer())
        .patch('/api/users/me')
        .send(updates)
        .expect(200);

      expect(mockUsersService.update).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining(updates),
      );
      expect(res.body).toEqual({ id: 'u1', username: 'alice_updated' });
    });

    it('should handle partial updates', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .send({ bio: 'new bio' })
        .expect(200);

      expect(mockUsersService.update).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({ bio: 'new bio' }),
      );
    });

    it('should handle empty body', async () => {
      await request(app.getHttpServer())
        .patch('/api/users/me')
        .send({})
        .expect(200);

      expect(mockUsersService.update).toHaveBeenCalledWith('test-user-id', {});
    });
  });

  describe('JwtAuthGuard binding', () => {
    it('should reject unauthenticated requests', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [UsersController],
        providers: [{ provide: UsersService, useValue: mockUsersService }],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .get('/api/users/me')
        .expect(403);

      await request(restrictedApp.getHttpServer())
        .patch('/api/users/me')
        .send({ username: 'x' })
        .expect(403);

      await restrictedApp.close();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// PROFILES CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('ProfilesController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProfilesController],
      providers: [
        { provide: ProfilesService, useValue: mockProfilesService },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/profile/:username', () => {
    it('should return public profile for a username', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/profile/alice')
        .expect(200);

      expect(mockProfilesService.getPublicProfile).toHaveBeenCalledWith('alice');
      expect(res.body).toEqual({ username: 'alice', bio: 'hi' });
    });

    it('should pass the exact username param', async () => {
      await request(app.getHttpServer())
        .get('/api/profile/bob-123')
        .expect(200);

      expect(mockProfilesService.getPublicProfile).toHaveBeenCalledWith('bob-123');
    });
  });

  describe('No auth guard', () => {
    it('should be accessible without authentication', async () => {
      await request(app.getHttpServer())
        .get('/api/profile/anyone')
        .expect(200);
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// KEYS CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('KeysController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [KeysController],
      providers: [{ provide: KeysService, useValue: mockKeysService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/keys/register', () => {
    it('should register a public key for the authenticated user', async () => {
      const payload = { public_key_pem: '-----BEGIN PUBLIC KEY-----\nMIIB...\n-----END PUBLIC KEY-----' };

      const res = await request(app.getHttpServer())
        .post('/api/keys/register')
        .send(payload)
        .expect(201);

      expect(mockKeysService.registerPublicKey).toHaveBeenCalledWith(
        'test-user-id',
        payload.public_key_pem,
      );
      expect(res.body).toEqual({ registered: true });
    });
  });

  describe('JwtAuthGuard binding', () => {
    it('should reject unauthenticated requests', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [KeysController],
        providers: [{ provide: KeysService, useValue: mockKeysService }],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .post('/api/keys/register')
        .send({ public_key_pem: 'pem-data' })
        .expect(403);

      await restrictedApp.close();
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// RENDER CONTROLLER
// ═══════════════════════════════════════════════════════════════════════════════

describe('RenderController (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RenderController],
      providers: [{ provide: RenderService, useValue: mockRenderService }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(fakeJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();

    jest.clearAllMocks();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/render/card', () => {
    it('should enqueue a render job for the authenticated user', async () => {
      const payload = { type: 'summary', theme: 'dark' };

      const res = await request(app.getHttpServer())
        .post('/api/render/card')
        .send(payload)
        .expect(201);

      expect(mockRenderService.enqueueRender).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining(payload),
      );
      expect(res.body).toEqual({ job_id: 'r1' });
    });

    it('should handle empty body options', async () => {
      await request(app.getHttpServer())
        .post('/api/render/card')
        .send({})
        .expect(201);

      expect(mockRenderService.enqueueRender).toHaveBeenCalledWith(
        'test-user-id',
        {},
      );
    });

    it('should handle partial body (only type)', async () => {
      await request(app.getHttpServer())
        .post('/api/render/card')
        .send({ type: 'badge' })
        .expect(201);

      expect(mockRenderService.enqueueRender).toHaveBeenCalledWith(
        'test-user-id',
        expect.objectContaining({ type: 'badge' }),
      );
    });
  });

  describe('JwtAuthGuard binding', () => {
    it('should reject unauthenticated requests', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [RenderController],
        providers: [{ provide: RenderService, useValue: mockRenderService }],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .post('/api/render/card')
        .send({ type: 'summary' })
        .expect(403);

      await restrictedApp.close();
    });
  });
});