import { jest, describe, it, expect, beforeEach } from '@jest/globals';

// Mock satori and sharp before importing the module under test
jest.mock('satori', () => jest.fn());
jest.mock('sharp', () => jest.fn());

import { CardProcessor, RenderCardJobData } from './card.processor';
import { CardService } from './card.service';
import satori from 'satori';
import sharp from 'sharp';

const mockedSatori = satori as jest.MockedFunction<typeof satori>;
const mockedSharp = sharp as jest.MockedFunction<typeof sharp>;

const sampleJobData: RenderCardJobData = {
  userId: 'user-abc-123',
  username: 'johndoe',
  totalSessions: 42,
  totalTokens: 150000,
  topModels: ['claude-3-opus', 'gpt-4', 'gemini-pro'],
  streak: 7,
};

describe('CardService', () => {
  let service: CardService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CardService();
  });

  describe('generateCard', () => {
    it('should call satori with correct dimensions and render data to SVG', async () => {
      const fakeSvg = '<svg><text>johndoe - 42 sessions</text></svg>';
      const fakePngBuffer = Buffer.from('fake-png-bytes');

      mockedSatori.mockResolvedValue(fakeSvg);
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(fakePngBuffer),
        }),
      } as any);

      await service.generateCard(sampleJobData);

      expect(mockedSatori).toHaveBeenCalledTimes(1);
      const [element, options] = mockedSatori.mock.calls[0];
      expect(element).toBeDefined();
      expect(options).toEqual({
        width: 1200,
        height: 630,
        fonts: [],
      });
    });

    it('should convert the SVG output to PNG using sharp', async () => {
      const fakeSvg = '<svg><rect width="1200" height="630"/></svg>';
      const fakePngBuffer = Buffer.from('rendered-png-content');

      mockedSatori.mockResolvedValue(fakeSvg);
      const mockToBuffer = jest.fn().mockResolvedValue(fakePngBuffer);
      const mockPng = jest.fn().mockReturnValue({ toBuffer: mockToBuffer });
      mockedSharp.mockReturnValue({ png: mockPng } as any);

      const result = await service.generateCard(sampleJobData);

      expect(mockedSharp).toHaveBeenCalledWith(Buffer.from(fakeSvg));
      expect(mockPng).toHaveBeenCalledTimes(1);
      expect(mockToBuffer).toHaveBeenCalledTimes(1);
      expect(result).toBe(fakePngBuffer);
    });

    it('should return a Buffer containing the PNG image data', async () => {
      const expectedPng = Buffer.from([0x89, 0x50, 0x4e, 0x47]); // PNG magic bytes

      mockedSatori.mockResolvedValue('<svg></svg>');
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(expectedPng),
        }),
      } as any);

      const result = await service.generateCard(sampleJobData);

      expect(Buffer.isBuffer(result)).toBe(true);
      expect(result).toBe(expectedPng);
    });

    it('should propagate errors when satori fails to render', async () => {
      mockedSatori.mockRejectedValue(new Error('Font rendering failed'));
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(Buffer.alloc(0)),
        }),
      } as any);

      await expect(service.generateCard(sampleJobData)).rejects.toThrow(
        'Font rendering failed',
      );
      expect(mockedSharp).not.toHaveBeenCalled();
    });

    it('should propagate errors when sharp PNG conversion fails', async () => {
      mockedSatori.mockResolvedValue('<svg></svg>');
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockRejectedValue(new Error('PNG conversion failed')),
        }),
      } as any);

      await expect(service.generateCard(sampleJobData)).rejects.toThrow(
        'PNG conversion failed',
      );
    });

    it('should handle job data with zero values', async () => {
      const zeroData: RenderCardJobData = {
        userId: 'user-new-001',
        username: 'newuser',
        totalSessions: 0,
        totalTokens: 0,
        topModels: [],
        streak: 0,
      };

      const fakePng = Buffer.from('png-for-zero-stats');
      mockedSatori.mockResolvedValue('<svg></svg>');
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(fakePng),
        }),
      } as any);

      const result = await service.generateCard(zeroData);

      expect(result).toBe(fakePng);
      expect(mockedSatori).toHaveBeenCalledTimes(1);
    });

    it('should handle job data with large values', async () => {
      const largeData: RenderCardJobData = {
        userId: 'user-power-999',
        username: 'poweruser_with_a_very_long_display_name',
        totalSessions: 999999,
        totalTokens: 50000000,
        topModels: ['model-a', 'model-b', 'model-c', 'model-d', 'model-e'],
        streak: 365,
      };

      const fakePng = Buffer.from('png-for-large-stats');
      mockedSatori.mockResolvedValue('<svg></svg>');
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(fakePng),
        }),
      } as any);

      const result = await service.generateCard(largeData);

      expect(result).toBe(fakePng);
      const [element] = mockedSatori.mock.calls[0];
      expect(element).toBeDefined();
    });
  });
});

describe('CardProcessor', () => {
  let processor: CardProcessor;
  let cardService: CardService;

  beforeEach(() => {
    jest.clearAllMocks();

    cardService = {
      generateCard: jest.fn(),
    } as unknown as CardService;

    // CardProcessor extends WorkerHost which requires super() call.
    // We create the processor by bypassing the constructor using Object.create,
    // then assign the cardService dependency directly.
    processor = Object.create(CardProcessor.prototype);
    (processor as any).cardService = cardService;
  });

  describe('process', () => {
    const createMockJob = (data: RenderCardJobData, id = 'job-101') =>
      ({
        id,
        data,
        name: 'render-card',
      }) as unknown as import('bullmq').Job<RenderCardJobData>;

    it('should delegate card generation to CardService and return a URL', async () => {
      const fakePng = Buffer.from('generated-card-image');
      (cardService.generateCard as jest.Mock<any>).mockResolvedValue(fakePng);

      const job = createMockJob(sampleJobData);
      const result = await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledWith(sampleJobData);
      expect(result).toEqual({ url: `/tmp/card-${sampleJobData.userId}.png` });
    });

    it('should pass the full job data to CardService.generateCard', async () => {
      const specificData: RenderCardJobData = {
        userId: 'user-xyz-789',
        username: 'testaccount',
        totalSessions: 10,
        totalTokens: 25000,
        topModels: ['claude-3-sonnet'],
        streak: 3,
      };

      (cardService.generateCard as jest.Mock<any>).mockResolvedValue(Buffer.alloc(64));

      const job = createMockJob(specificData, 'job-202');
      const result = await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledTimes(1);
      expect(cardService.generateCard).toHaveBeenCalledWith(specificData);
      expect(result.url).toBe('/tmp/card-user-xyz-789.png');
    });

    it('should construct the output URL using the userId from job data', async () => {
      const userIds = ['user-alpha', 'user-beta', 'user-gamma'];

      for (const userId of userIds) {
        (cardService.generateCard as jest.Mock<any>).mockResolvedValue(Buffer.alloc(8));

        const job = createMockJob({ ...sampleJobData, userId }, `job-${userId}`);
        const result = await processor.process(job);

        expect(result.url).toBe(`/tmp/card-${userId}.png`);
      }
    });

    it('should propagate errors from CardService.generateCard', async () => {
      (cardService.generateCard as jest.Mock<any>).mockRejectedValue(
        new Error('Card generation failed: out of memory'),
      );

      const job = createMockJob(sampleJobData);

      await expect(processor.process(job)).rejects.toThrow(
        'Card generation failed: out of memory',
      );
    });

    it('should call generateCard exactly once per job', async () => {
      (cardService.generateCard as jest.Mock<any>).mockResolvedValue(Buffer.alloc(16));

      const job = createMockJob(sampleJobData);
      await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledTimes(1);
    });
  });
});