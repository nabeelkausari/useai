import { Test, TestingModule } from '@nestjs/testing';
import { CardService } from './card.service';
import { CardProcessor } from './card.processor';
import type { RenderCardJobData } from './card.processor';
import type { Job } from 'bullmq';

jest.mock('satori', () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock('sharp', () => {
  const mockSharp = jest.fn();
  return {
    __esModule: true,
    default: mockSharp,
  };
});

jest.mock('./templates/share-card', () => ({
  ShareCard: jest.fn(),
}));

import satori from 'satori';
import sharp from 'sharp';
import { ShareCard } from './templates/share-card';

const mockedSatori = satori as jest.MockedFunction<typeof satori>;
const mockedSharp = sharp as jest.MockedFunction<typeof sharp>;
const mockedShareCard = ShareCard as jest.MockedFunction<typeof ShareCard>;

function createJobData(overrides: Partial<RenderCardJobData> = {}): RenderCardJobData {
  return {
    userId: 'user-abc-123',
    username: 'johndoe',
    totalSessions: 42,
    totalTokens: 150000,
    topModels: ['claude-3-opus', 'gpt-4', 'gemini-pro'],
    streak: 7,
    ...overrides,
  };
}

function createMockJob(data: RenderCardJobData, id = 'job-001'): Job<RenderCardJobData> {
  return {
    id,
    data,
    name: 'render-card',
  } as unknown as Job<RenderCardJobData>;
}

describe('CardService', () => {
  let service: CardService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [CardService],
    }).compile();

    service = module.get<CardService>(CardService);
  });

  describe('generateCard', () => {
    const fakeSvgString = '<svg xmlns="http://www.w3.org/2000/svg"><text>Share Card</text></svg>';
    const fakePngBuffer = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);

    beforeEach(() => {
      mockedSatori.mockResolvedValue(fakeSvgString);
      mockedShareCard.mockReturnValue({ type: 'div', props: {} } as any);
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockResolvedValue(fakePngBuffer),
        }),
      } as any);
    });

    it('should call ShareCard template with the provided job data', async () => {
      const data = createJobData();

      await service.generateCard(data);

      expect(mockedShareCard).toHaveBeenCalledTimes(1);
      expect(mockedShareCard).toHaveBeenCalledWith(data);
    });

    it('should call satori with width 1200, height 630, and empty fonts array', async () => {
      const data = createJobData();
      const templateElement = { type: 'div', props: { children: 'card' } };
      mockedShareCard.mockReturnValue(templateElement as any);

      await service.generateCard(data);

      expect(mockedSatori).toHaveBeenCalledTimes(1);
      expect(mockedSatori).toHaveBeenCalledWith(templateElement, {
        width: 1200,
        height: 630,
        fonts: [],
      });
    });

    it('should pass the SVG string from satori to sharp as a Buffer', async () => {
      const data = createJobData();

      await service.generateCard(data);

      expect(mockedSharp).toHaveBeenCalledTimes(1);
      const passedBuffer = mockedSharp.mock.calls[0][0] as Buffer;
      expect(Buffer.isBuffer(passedBuffer)).toBe(true);
      expect(passedBuffer.toString()).toBe(fakeSvgString);
    });

    it('should convert the sharp input to PNG format', async () => {
      const data = createJobData();
      const pngMock = jest.fn().mockReturnValue({
        toBuffer: jest.fn().mockResolvedValue(fakePngBuffer),
      });
      mockedSharp.mockReturnValue({ png: pngMock } as any);

      await service.generateCard(data);

      expect(pngMock).toHaveBeenCalledTimes(1);
    });

    it('should return the PNG buffer produced by sharp', async () => {
      const data = createJobData();

      const result = await service.generateCard(data);

      expect(result).toBe(fakePngBuffer);
      expect(Buffer.isBuffer(result)).toBe(true);
    });

    it('should handle job data with zero sessions, tokens, and streak', async () => {
      const data = createJobData({
        totalSessions: 0,
        totalTokens: 0,
        streak: 0,
        topModels: [],
      });

      const result = await service.generateCard(data);

      expect(mockedShareCard).toHaveBeenCalledWith(data);
      expect(result).toBe(fakePngBuffer);
    });

    it('should handle job data with large numbers', async () => {
      const data = createJobData({
        totalSessions: 999999,
        totalTokens: 50000000,
        streak: 365,
        topModels: ['model-a', 'model-b', 'model-c', 'model-d', 'model-e'],
      });

      const result = await service.generateCard(data);

      expect(mockedShareCard).toHaveBeenCalledWith(data);
      expect(result).toBe(fakePngBuffer);
    });

    it('should propagate error when satori fails', async () => {
      const data = createJobData();
      mockedSatori.mockRejectedValue(new Error('Satori rendering failed'));

      await expect(service.generateCard(data)).rejects.toThrow('Satori rendering failed');
    });

    it('should propagate error when sharp fails', async () => {
      const data = createJobData();
      mockedSharp.mockReturnValue({
        png: jest.fn().mockReturnValue({
          toBuffer: jest.fn().mockRejectedValue(new Error('PNG conversion failed')),
        }),
      } as any);

      await expect(service.generateCard(data)).rejects.toThrow('PNG conversion failed');
    });
  });
});

describe('CardProcessor', () => {
  let processor: CardProcessor;
  let cardService: CardService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CardProcessor,
        {
          provide: CardService,
          useValue: {
            generateCard: jest.fn(),
          },
        },
      ],
    }).compile();

    processor = module.get<CardProcessor>(CardProcessor);
    cardService = module.get<CardService>(CardService);
  });

  describe('process', () => {
    it('should delegate card generation to CardService with the job data', async () => {
      const data = createJobData({ userId: 'user-xyz-789' });
      const job = createMockJob(data, 'job-100');
      const fakeBuffer = Buffer.from('fake-png-content');
      (cardService.generateCard as jest.Mock).mockResolvedValue(fakeBuffer);

      await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledTimes(1);
      expect(cardService.generateCard).toHaveBeenCalledWith(data);
    });

    it('should return an object with a URL containing the userId', async () => {
      const data = createJobData({ userId: 'user-xyz-789' });
      const job = createMockJob(data, 'job-100');
      const fakeBuffer = Buffer.from('fake-png-content');
      (cardService.generateCard as jest.Mock).mockResolvedValue(fakeBuffer);

      const result = await processor.process(job);

      expect(result).toEqual({ url: '/tmp/card-user-xyz-789.png' });
    });

    it('should use the userId from job data in the file path', async () => {
      const data = createJobData({ userId: 'another-user-456' });
      const job = createMockJob(data, 'job-200');
      (cardService.generateCard as jest.Mock).mockResolvedValue(Buffer.alloc(0));

      const result = await processor.process(job);

      expect(result.url).toBe('/tmp/card-another-user-456.png');
    });

    it('should propagate errors from CardService', async () => {
      const data = createJobData();
      const job = createMockJob(data);
      (cardService.generateCard as jest.Mock).mockRejectedValue(
        new Error('Card generation failed'),
      );

      await expect(processor.process(job)).rejects.toThrow('Card generation failed');
    });

    it('should process jobs with minimal data values', async () => {
      const data = createJobData({
        userId: 'u1',
        username: '',
        totalSessions: 0,
        totalTokens: 0,
        topModels: [],
        streak: 0,
      });
      const job = createMockJob(data, 'job-min');
      (cardService.generateCard as jest.Mock).mockResolvedValue(Buffer.alloc(8));

      const result = await processor.process(job);

      expect(cardService.generateCard).toHaveBeenCalledWith(data);
      expect(result).toEqual({ url: '/tmp/card-u1.png' });
    });
  });
});