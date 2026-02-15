import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { RenderController } from './render.controller';
import { RenderService } from './render.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

describe('RenderController', () => {
  let app: INestApplication;
  let renderService: { enqueueRender: jest.Mock };

  beforeEach(async () => {
    renderService = {
      enqueueRender: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [RenderController],
      providers: [
        {
          provide: RenderService,
          useValue: renderService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers.authorization === 'Bearer valid-token') {
            req.user = { sub: 'user-abc-123' };
            return true;
          }
          return false;
        },
      })
      .compile();

    app = module.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/render/card', () => {
    it('should delegate to RenderService.enqueueRender with the authenticated userId and body', async () => {
      const renderResult = { jobId: 'job-001', status: 'queued' };
      renderService.enqueueRender.mockResolvedValue(renderResult);

      const body = { type: 'summary', theme: 'dark' };

      const response = await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send(body)
        .expect(201);

      expect(renderService.enqueueRender).toHaveBeenCalledTimes(1);
      expect(renderService.enqueueRender).toHaveBeenCalledWith('user-abc-123', {
        type: 'summary',
        theme: 'dark',
      });
      expect(response.body).toEqual(renderResult);
    });

    it('should pass the exact user.sub from the JWT to the service', async () => {
      renderService.enqueueRender.mockResolvedValue({ jobId: 'job-002' });

      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({ type: 'profile' })
        .expect(201);

      const [userId] = renderService.enqueueRender.mock.calls[0];
      expect(userId).toBe('user-abc-123');
    });

    it('should pass body with only type when theme is omitted', async () => {
      renderService.enqueueRender.mockResolvedValue({ jobId: 'job-003' });

      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({ type: 'invoice' })
        .expect(201);

      expect(renderService.enqueueRender).toHaveBeenCalledWith('user-abc-123', {
        type: 'invoice',
      });
    });

    it('should pass body with only theme when type is omitted', async () => {
      renderService.enqueueRender.mockResolvedValue({ jobId: 'job-004' });

      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({ theme: 'light' })
        .expect(201);

      expect(renderService.enqueueRender).toHaveBeenCalledWith('user-abc-123', {
        theme: 'light',
      });
    });

    it('should accept an empty body since both type and theme are optional', async () => {
      renderService.enqueueRender.mockResolvedValue({ jobId: 'job-005' });

      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({})
        .expect(201);

      expect(renderService.enqueueRender).toHaveBeenCalledWith('user-abc-123', {});
    });

    it('should return the full response from RenderService without modification', async () => {
      const serviceResponse = {
        jobId: 'job-006',
        status: 'queued',
        estimatedTime: 3000,
        cardUrl: null,
      };
      renderService.enqueueRender.mockResolvedValue(serviceResponse);

      const response = await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({ type: 'receipt', theme: 'minimal' })
        .expect(201);

      expect(response.body).toEqual(serviceResponse);
    });

    it('should reject unauthenticated requests with 403', async () => {
      await request(app.getHttpServer())
        .post('/api/render/card')
        .send({ type: 'summary', theme: 'dark' })
        .expect(403);

      expect(renderService.enqueueRender).not.toHaveBeenCalled();
    });

    it('should reject requests with an invalid authorization token with 403', async () => {
      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer invalid-token')
        .send({ type: 'summary' })
        .expect(403);

      expect(renderService.enqueueRender).not.toHaveBeenCalled();
    });

    it('should propagate service errors as 500 when enqueueRender throws', async () => {
      renderService.enqueueRender.mockRejectedValue(
        new Error('Render queue is full'),
      );

      await request(app.getHttpServer())
        .post('/api/render/card')
        .set('Authorization', 'Bearer valid-token')
        .send({ type: 'summary', theme: 'dark' })
        .expect(500);
    });
  });
});