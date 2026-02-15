import { Test, TestingModule } from '@nestjs/testing';
import { getQueueToken } from '@nestjs/bullmq';
import { RenderService } from './render.service';
import { RENDER_QUEUE } from '../queue/queue.constants';

describe('RenderService', () => {
  let service: RenderService;
  let mockQueue: { add: jest.Mock };

  beforeEach(async () => {
    mockQueue = {
      add: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RenderService,
        {
          provide: getQueueToken(RENDER_QUEUE),
          useValue: mockQueue,
        },
      ],
    }).compile();

    service = module.get<RenderService>(RenderService);
  });

  describe('enqueueRender', () => {
    it('should add a render-card job to the queue with the provided userId and default options', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-abc-123' });

      const result = await service.enqueueRender('user-42', {});

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-42',
        type: 'stats',
        theme: 'dark',
      });
      expect(result).toEqual({ job_id: 'job-abc-123', status: 'queued' });
    });

    it('should use the provided type when specified', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-def-456' });

      const result = await service.enqueueRender('user-99', { type: 'leaderboard' });

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-99',
        type: 'leaderboard',
        theme: 'dark',
      });
      expect(result).toEqual({ job_id: 'job-def-456', status: 'queued' });
    });

    it('should use the provided theme when specified', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-ghi-789' });

      const result = await service.enqueueRender('user-77', { theme: 'light' });

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-77',
        type: 'stats',
        theme: 'light',
      });
      expect(result).toEqual({ job_id: 'job-ghi-789', status: 'queued' });
    });

    it('should use both provided type and theme when specified', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-custom-001' });

      const result = await service.enqueueRender('user-12', {
        type: 'achievements',
        theme: 'solarized',
      });

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-12',
        type: 'achievements',
        theme: 'solarized',
      });
      expect(result).toEqual({ job_id: 'job-custom-001', status: 'queued' });
    });

    it('should return the job id from the queue and status queued', async () => {
      mockQueue.add.mockResolvedValue({ id: 'render-job-555' });

      const result = await service.enqueueRender('user-1', {});

      expect(result.job_id).toBe('render-job-555');
      expect(result.status).toBe('queued');
    });

    it('should propagate errors when the queue fails to add a job', async () => {
      mockQueue.add.mockRejectedValue(new Error('Redis connection refused'));

      await expect(service.enqueueRender('user-50', {})).rejects.toThrow(
        'Redis connection refused',
      );
    });

    it('should handle an empty string userId', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-empty-user' });

      const result = await service.enqueueRender('', {});

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: '',
        type: 'stats',
        theme: 'dark',
      });
      expect(result).toEqual({ job_id: 'job-empty-user', status: 'queued' });
    });

    it('should default type to stats when type is explicitly undefined', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-undef-type' });

      const result = await service.enqueueRender('user-33', { type: undefined, theme: 'light' });

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-33',
        type: 'stats',
        theme: 'light',
      });
      expect(result).toEqual({ job_id: 'job-undef-type', status: 'queued' });
    });

    it('should default theme to dark when theme is explicitly undefined', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-undef-theme' });

      const result = await service.enqueueRender('user-33', { type: 'profile', theme: undefined });

      expect(mockQueue.add).toHaveBeenCalledWith('render-card', {
        userId: 'user-33',
        type: 'profile',
        theme: 'dark',
      });
      expect(result).toEqual({ job_id: 'job-undef-theme', status: 'queued' });
    });

    it('should call the queue exactly once per enqueueRender invocation', async () => {
      mockQueue.add.mockResolvedValue({ id: 'job-once' });

      await service.enqueueRender('user-single', { type: 'stats', theme: 'dark' });

      expect(mockQueue.add).toHaveBeenCalledTimes(1);
    });
  });
});