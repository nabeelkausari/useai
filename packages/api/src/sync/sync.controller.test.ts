import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

describe('SyncController', () => {
  let app: INestApplication;
  let syncService: { processSync: jest.Mock };

  const mockUserId = 'user-8f14e45f-ceea-467f-a83c-01b6e7f5c3d1';

  beforeEach(async () => {
    syncService = {
      processSync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [
        { provide: SyncService, useValue: syncService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: mockUserId };
          return true;
        },
      })
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/sync', () => {
    it('should delegate to SyncService.processSync with userId and payload', async () => {
      const syncPayload = {
        lastSyncTimestamp: '2026-02-10T08:00:00.000Z',
        changes: [
          { type: 'create', entity: 'task', id: 'task-001', data: { title: 'Review pull request' } },
          { type: 'update', entity: 'task', id: 'task-002', data: { status: 'completed' } },
        ],
      };

      const serviceResponse = {
        syncedAt: '2026-02-15T12:00:00.000Z',
        appliedChanges: 2,
        conflicts: [],
      };

      syncService.processSync.mockResolvedValue(serviceResponse);

      const response = await request(app.getHttpServer())
        .post('/api/sync')
        .send(syncPayload)
        .expect(201);

      expect(syncService.processSync).toHaveBeenCalledTimes(1);
      expect(syncService.processSync).toHaveBeenCalledWith(mockUserId, syncPayload);
      expect(response.body).toEqual(serviceResponse);
    });

    it('should pass the correct userId from the authenticated user', async () => {
      syncService.processSync.mockResolvedValue({ syncedAt: '2026-02-15T12:00:00.000Z' });

      await request(app.getHttpServer())
        .post('/api/sync')
        .send({ changes: [] })
        .expect(201);

      const [userIdArg] = syncService.processSync.mock.calls[0];
      expect(userIdArg).toBe(mockUserId);
    });

    it('should forward the full request body to SyncService', async () => {
      const complexPayload = {
        clientVersion: '2.1.0',
        deviceId: 'device-macbook-pro-2025',
        changes: [
          { type: 'delete', entity: 'note', id: 'note-789' },
        ],
        metadata: {
          platform: 'desktop',
          offline: true,
          queuedAt: '2026-02-14T23:45:00.000Z',
        },
      };

      syncService.processSync.mockResolvedValue({ acknowledged: true });

      await request(app.getHttpServer())
        .post('/api/sync')
        .send(complexPayload)
        .expect(201);

      const [, bodyArg] = syncService.processSync.mock.calls[0];
      expect(bodyArg).toEqual(complexPayload);
    });

    it('should return the response from SyncService unchanged', async () => {
      const serviceResult = {
        syncId: 'sync-abc-123',
        serverTimestamp: '2026-02-15T14:30:00.000Z',
        accepted: 5,
        rejected: 1,
        conflicts: [
          { entity: 'task', id: 'task-003', reason: 'version_mismatch' },
        ],
      };

      syncService.processSync.mockResolvedValue(serviceResult);

      const response = await request(app.getHttpServer())
        .post('/api/sync')
        .send({ changes: [] })
        .expect(201);

      expect(response.body).toEqual(serviceResult);
    });

    it('should accept an empty body', async () => {
      syncService.processSync.mockResolvedValue({ syncedAt: '2026-02-15T12:00:00.000Z' });

      await request(app.getHttpServer())
        .post('/api/sync')
        .send({})
        .expect(201);

      expect(syncService.processSync).toHaveBeenCalledWith(mockUserId, {});
    });

    it('should return 500 when SyncService throws an error', async () => {
      syncService.processSync.mockRejectedValue(new Error('Database connection failed'));

      await request(app.getHttpServer())
        .post('/api/sync')
        .send({ changes: [] })
        .expect(500);
    });
  });

  describe('Authentication', () => {
    it('should reject requests when JwtAuthGuard denies access', async () => {
      const restrictedModule: TestingModule = await Test.createTestingModule({
        controllers: [SyncController],
        providers: [
          { provide: SyncService, useValue: syncService },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({ canActivate: () => false })
        .compile();

      const restrictedApp = restrictedModule.createNestApplication();
      await restrictedApp.init();

      await request(restrictedApp.getHttpServer())
        .post('/api/sync')
        .send({ changes: [] })
        .expect(403);

      expect(syncService.processSync).not.toHaveBeenCalled();

      await restrictedApp.close();
    });
  });

  describe('HTTP method restrictions', () => {
    it('should not respond to GET requests on /api/sync', async () => {
      await request(app.getHttpServer())
        .get('/api/sync')
        .expect(404);
    });

    it('should not respond to PUT requests on /api/sync', async () => {
      await request(app.getHttpServer())
        .put('/api/sync')
        .send({ changes: [] })
        .expect(404);
    });

    it('should not respond to DELETE requests on /api/sync', async () => {
      await request(app.getHttpServer())
        .delete('/api/sync')
        .expect(404);
    });
  });
});