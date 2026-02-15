import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { StorageService } from './storage.service';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';

jest.mock('node:fs/promises');

const mockedFs = jest.mocked(fs);

describe('StorageService', () => {
  let service: StorageService;
  let configService: ConfigService;

  const mockConfigGet = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();

    mockedFs.mkdir.mockResolvedValue(undefined);
    mockedFs.writeFile.mockResolvedValue(undefined);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        {
          provide: ConfigService,
          useValue: {
            get: mockConfigGet,
          },
        },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('upload', () => {
    const key = 'reports/2026/report.pdf';
    const buffer = Buffer.from('test file content');
    const contentType = 'application/pdf';

    describe('dev fallback (no S3_BUCKET configured)', () => {
      beforeEach(() => {
        mockConfigGet.mockReturnValue(undefined);
      });

      it('should write file to /tmp/useai-cards/<key> when no bucket is set', async () => {
        const result = await service.upload(key, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(result).toBe(expectedPath);
      });

      it('should create the directory recursively before writing', async () => {
        await service.upload(key, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(mockedFs.mkdir).toHaveBeenCalledWith(
          path.dirname(expectedPath),
          { recursive: true },
        );
      });

      it('should write the buffer to the file path', async () => {
        await service.upload(key, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, buffer);
      });

      it('should return the local file path as a string', async () => {
        const result = await service.upload(key, buffer, contentType);

        expect(typeof result).toBe('string');
        expect(result).toContain('/tmp/useai-cards');
        expect(result).toContain(key);
      });

      it('should handle a simple key without subdirectories', async () => {
        const simpleKey = 'avatar.png';
        const result = await service.upload(simpleKey, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', simpleKey);
        expect(result).toBe(expectedPath);
        expect(mockedFs.mkdir).toHaveBeenCalledWith(
          path.dirname(expectedPath),
          { recursive: true },
        );
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, buffer);
      });

      it('should handle an empty buffer', async () => {
        const emptyBuffer = Buffer.alloc(0);
        const result = await service.upload(key, emptyBuffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(result).toBe(expectedPath);
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, emptyBuffer);
      });

      it('should propagate error if mkdir fails', async () => {
        const error = new Error('EACCES: permission denied');
        mockedFs.mkdir.mockRejectedValue(error);

        await expect(service.upload(key, buffer, contentType)).rejects.toThrow(
          'EACCES: permission denied',
        );
      });

      it('should propagate error if writeFile fails', async () => {
        const error = new Error('ENOSPC: no space left on device');
        mockedFs.writeFile.mockRejectedValue(error);

        await expect(service.upload(key, buffer, contentType)).rejects.toThrow(
          'ENOSPC: no space left on device',
        );
      });

      it('should treat empty string bucket the same as undefined', async () => {
        mockConfigGet.mockReturnValue('');

        const result = await service.upload(key, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(result).toBe(expectedPath);
        expect(mockedFs.writeFile).toHaveBeenCalled();
      });

      it('should treat null bucket the same as undefined', async () => {
        mockConfigGet.mockReturnValue(null);

        const result = await service.upload(key, buffer, contentType);

        const expectedPath = path.join('/tmp', 'useai-cards', key);
        expect(result).toBe(expectedPath);
        expect(mockedFs.writeFile).toHaveBeenCalled();
      });
    });

    describe('with S3_BUCKET configured', () => {
      const bucket = 'my-app-bucket';

      beforeEach(() => {
        mockConfigGet.mockReturnValue(bucket);
      });

      it('should return a URL string with the bucket and key', async () => {
        const result = await service.upload(key, buffer, contentType);

        expect(result).toBe(`https://${bucket}/${key}`);
      });

      it('should not write to the local filesystem', async () => {
        await service.upload(key, buffer, contentType);

        expect(mockedFs.mkdir).not.toHaveBeenCalled();
        expect(mockedFs.writeFile).not.toHaveBeenCalled();
      });

      it('should return a valid URL format', async () => {
        const result = await service.upload(key, buffer, contentType);

        expect(result).toMatch(/^https:\/\/.+\/.+$/);
      });

      it('should include the full key path in the URL', async () => {
        const deepKey = 'users/123/avatars/photo.jpg';
        const result = await service.upload(deepKey, buffer, 'image/jpeg');

        expect(result).toBe(`https://${bucket}/${deepKey}`);
      });

      it('should handle bucket names with dots (R2/S3 style)', async () => {
        const dottedBucket = 'cdn.example.com';
        mockConfigGet.mockReturnValue(dottedBucket);

        const result = await service.upload(key, buffer, contentType);

        expect(result).toBe(`https://${dottedBucket}/${key}`);
      });
    });

    describe('config lookup', () => {
      it('should query ConfigService for S3_BUCKET', async () => {
        mockConfigGet.mockReturnValue(undefined);

        await service.upload(key, buffer, contentType);

        expect(mockConfigGet).toHaveBeenCalledWith('S3_BUCKET');
      });

      it('should call config.get exactly once per upload', async () => {
        mockConfigGet.mockReturnValue(undefined);

        await service.upload(key, buffer, contentType);

        expect(mockConfigGet).toHaveBeenCalledTimes(1);
      });
    });
  });
});