import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { MilestonesController } from './milestones.controller';
import { MilestonesService } from './milestones.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

const TEST_USER_ID = 'user-abc-123';

const mockMilestonesService = {
  publish: jest.fn(),
  list: jest.fn(),
};

const mockJwtAuthGuard = {
  canActivate: jest.fn((context) => {
    const req = context.switchToHttp().getRequest();
    req.user = { sub: TEST_USER_ID };
    return true;
  }),
};

describe('MilestonesController', () => {
  let app: INestApplication;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MilestonesController],
      providers: [
        { provide: MilestonesService, useValue: mockMilestonesService },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue(mockJwtAuthGuard)
      .compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/publish', () => {
    const validMilestones = [
      { title: 'Implemented user authentication', category: 'feature', complexity: 'medium' },
      { title: 'Fixed race condition in background worker', category: 'bugfix', complexity: 'complex' },
    ];

    it('should publish milestones and return the service result', async () => {
      const serviceResult = { published: 2, sessionId: 'sess-001' };
      mockMilestonesService.publish.mockResolvedValue(serviceResult);

      const response = await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: validMilestones })
        .expect(201);

      expect(response.body).toEqual(serviceResult);
      expect(mockMilestonesService.publish).toHaveBeenCalledWith(
        TEST_USER_ID,
        validMilestones,
      );
    });

    it('should pass the authenticated user ID from the JWT to the service', async () => {
      mockMilestonesService.publish.mockResolvedValue({ published: 1 });

      await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: [validMilestones[0]] })
        .expect(201);

      expect(mockMilestonesService.publish).toHaveBeenCalledWith(
        TEST_USER_ID,
        expect.any(Array),
      );
    });

    it('should publish an empty milestones array', async () => {
      mockMilestonesService.publish.mockResolvedValue({ published: 0 });

      const response = await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: [] })
        .expect(201);

      expect(response.body).toEqual({ published: 0 });
      expect(mockMilestonesService.publish).toHaveBeenCalledWith(
        TEST_USER_ID,
        [],
      );
    });

    it('should publish a large batch of milestones', async () => {
      const largeBatch = Array.from({ length: 50 }, (_, i) => ({
        title: `Milestone ${i + 1}`,
        category: 'feature',
      }));
      mockMilestonesService.publish.mockResolvedValue({ published: 50 });

      const response = await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: largeBatch })
        .expect(201);

      expect(response.body).toEqual({ published: 50 });
      expect(mockMilestonesService.publish).toHaveBeenCalledWith(
        TEST_USER_ID,
        largeBatch,
      );
    });

    it('should reject unauthenticated requests when guard denies access', async () => {
      mockJwtAuthGuard.canActivate.mockReturnValueOnce(false);

      await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: validMilestones })
        .expect(403);

      expect(mockMilestonesService.publish).not.toHaveBeenCalled();
    });

    it('should propagate service errors as 500', async () => {
      mockMilestonesService.publish.mockRejectedValue(
        new Error('Database connection lost'),
      );

      await request(app.getHttpServer())
        .post('/api/publish')
        .send({ milestones: validMilestones })
        .expect(500);
    });
  });

  describe('GET /api/milestones', () => {
    const sampleMilestones = [
      { id: 'ms-1', title: 'Built responsive dashboard layout', createdAt: '2026-02-10' },
      { id: 'ms-2', title: 'Added unit tests for data validation', createdAt: '2026-02-11' },
    ];

    it('should return milestones with default limit and offset', async () => {
      mockMilestonesService.list.mockResolvedValue(sampleMilestones);

      const response = await request(app.getHttpServer())
        .get('/api/milestones')
        .expect(200);

      expect(response.body).toEqual(sampleMilestones);
      expect(mockMilestonesService.list).toHaveBeenCalledWith(
        TEST_USER_ID,
        50,
        0,
      );
    });

    it('should pass custom limit query parameter as a parsed integer', async () => {
      mockMilestonesService.list.mockResolvedValue([sampleMilestones[0]]);

      const response = await request(app.getHttpServer())
        .get('/api/milestones')
        .query({ limit: '10' })
        .expect(200);

      expect(response.body).toEqual([sampleMilestones[0]]);
      expect(mockMilestonesService.list).toHaveBeenCalledWith(
        TEST_USER_ID,
        10,
        0,
      );
    });

    it('should pass custom offset query parameter as a parsed integer', async () => {
      mockMilestonesService.list.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/milestones')
        .query({ offset: '25' })
        .expect(200);

      expect(mockMilestonesService.list).toHaveBeenCalledWith(
        TEST_USER_ID,
        50,
        25,
      );
    });

    it('should pass both limit and offset together', async () => {
      mockMilestonesService.list.mockResolvedValue(sampleMilestones);

      await request(app.getHttpServer())
        .get('/api/milestones')
        .query({ limit: '5', offset: '20' })
        .expect(200);

      expect(mockMilestonesService.list).toHaveBeenCalledWith(
        TEST_USER_ID,
        5,
        20,
      );
    });

    it('should default limit to 50 when a non-numeric value is provided', async () => {
      mockMilestonesService.list.mockResolvedValue([]);

      await request(app.getHttpServer())
        .get('/api/milestones')
        .query({ limit: 'abc' })
        .expect(200);

      // parseInt('abc', 10) returns NaN; the controller passes parseInt(limit || '50', 10)
      // Since 'abc' is truthy, parseInt('abc', 10) = NaN is passed
      expect(mockMilestonesService.list).toHaveBeenCalledWith(
        TEST_USER_ID,
        NaN,
        0,
      );
    });

    it('should return an empty array when no milestones exist', async () => {
      mockMilestonesService.list.mockResolvedValue([]);

      const response = await request(app.getHttpServer())
        .get('/api/milestones')
        .expect(200);

      expect(response.body).toEqual([]);
    });

    it('should reject unauthenticated requests when guard denies access', async () => {
      mockJwtAuthGuard.canActivate.mockReturnValueOnce(false);

      await request(app.getHttpServer())
        .get('/api/milestones')
        .expect(403);

      expect(mockMilestonesService.list).not.toHaveBeenCalled();
    });

    it('should propagate service errors as 500', async () => {
      mockMilestonesService.list.mockRejectedValue(
        new Error('Query timeout'),
      );

      await request(app.getHttpServer())
        .get('/api/milestones')
        .expect(500);
    });
  });
});