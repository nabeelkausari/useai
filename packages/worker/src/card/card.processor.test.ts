import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Job } from 'bullmq';
import { CardProcessor, RenderCardJobData } from './card.processor';

describe('CardProcessor', () => {
  let processor: CardProcessor;
  let cardService: { generateCard: ReturnType<typeof vi.fn> };

  const sampleJobData: RenderCardJobData = {
    userId: 'user-abc-123',
    username: 'janedoe',
    totalSessions: 42,
    totalTokens: 150000,
    topModels: ['claude-3-opus', 'gpt-4', 'gemini-pro'],
    streak: 7,
  };

  function createMockJob(
    data: RenderCardJobData,
    id: string | number = 'job-001',
  ): Job<RenderCardJobData> {
    return {
      id: String(id),
      data,
      name: 'render-card',
    } as unknown as Job<RenderCardJobData>;
  }

  beforeEach(() => {
    cardService = {
      generateCard: vi.fn().mockResolvedValue(Buffer.from('fake-png-data')),
    };

    processor = new CardProcessor(cardService as any);
  });

  describe('process', () => {
    it('calls cardService.generateCard with the job data', async () => {
      const job = createMockJob(sampleJobData);

      await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledTimes(1);
      expect(cardService.generateCard).toHaveBeenCalledWith(sampleJobData);
    });

    it('returns an object with a URL matching /tmp/card-{userId}.png', async () => {
      const job = createMockJob(sampleJobData);

      const result = await processor.process(job);

      expect(result).toEqual({ url: `/tmp/card-${sampleJobData.userId}.png` });
    });

    it('includes the userId in the returned URL path', async () => {
      const customData: RenderCardJobData = {
        ...sampleJobData,
        userId: 'user-xyz-789',
      };
      const job = createMockJob(customData);

      const result = await processor.process(job);

      expect(result.url).toBe('/tmp/card-user-xyz-789.png');
    });

    it('logs job processing start with job id and userId', async () => {
      const logSpy = vi.spyOn((processor as any).logger, 'log');
      const job = createMockJob(sampleJobData, 'job-555');

      await processor.process(job);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Processing render-card job job-555'),
      );
      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining(`user ${sampleJobData.userId}`),
      );
    });

    it('logs job completion with job id', async () => {
      const logSpy = vi.spyOn((processor as any).logger, 'log');
      const job = createMockJob(sampleJobData, 'job-555');

      await processor.process(job);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringContaining('Completed render-card job job-555'),
      );
    });

    it('logs start before completion in correct order', async () => {
      const logCalls: string[] = [];
      vi
        .spyOn((processor as any).logger, 'log')
        .mockImplementation((msg: string) => {
          logCalls.push(msg);
        });
      const job = createMockJob(sampleJobData, 'job-100');

      await processor.process(job);

      expect(logCalls).toHaveLength(2);
      expect(logCalls[0]).toContain('Processing render-card job job-100');
      expect(logCalls[1]).toContain('Completed render-card job job-100');
    });

    it('propagates errors thrown by cardService.generateCard', async () => {
      const serviceError = new Error('Card generation failed: template not found');
      cardService.generateCard.mockRejectedValueOnce(serviceError);
      const job = createMockJob(sampleJobData);

      await expect(processor.process(job)).rejects.toThrow(
        'Card generation failed: template not found',
      );
    });

    it('handles job data with empty topModels array', async () => {
      const dataWithNoModels: RenderCardJobData = {
        ...sampleJobData,
        topModels: [],
      };
      const job = createMockJob(dataWithNoModels);

      const result = await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledWith(dataWithNoModels);
      expect(result).toEqual({ url: `/tmp/card-${dataWithNoModels.userId}.png` });
    });

    it('handles job data with zero sessions, tokens, and streak', async () => {
      const zeroData: RenderCardJobData = {
        userId: 'new-user-001',
        username: 'newuser',
        totalSessions: 0,
        totalTokens: 0,
        topModels: [],
        streak: 0,
      };
      const job = createMockJob(zeroData);

      const result = await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledWith(zeroData);
      expect(result).toEqual({ url: '/tmp/card-new-user-001.png' });
    });
  });
});