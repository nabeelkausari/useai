import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StorageService } from './storage.service';

vi.mock('node:fs/promises');

const mockedFs = vi.mocked(fs);

describe('StorageService', () => {
  let service: StorageService;

  const mockConfigGet = vi.fn();
  const mockConfigService = {
    get: mockConfigGet,
  } as unknown as ConfigService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new StorageService(mockConfigService);
  });

  describe('upload', () => {
    const sampleBuffer = Buffer.from('PNG image data here');
    const sampleKey = 'avatars/user-123/profile.png';
    const sampleContentType = 'image/png';

    describe('when S3_BUCKET is not configured (dev fallback)', () => {
      beforeEach(() => {
        mockConfigGet.mockReturnValue(undefined);
        mockedFs.mkdir.mockResolvedValue(undefined);
        mockedFs.writeFile.mockResolvedValue(undefined);
      });

      it('should write the file to /tmp/useai-cards/<key> and return the local path', async () => {
        const result = await service.upload(sampleKey, sampleBuffer, sampleContentType);

        const expectedPath = path.join('/tmp', 'useai-cards', sampleKey);
        expect(result).toBe(expectedPath);
      });

      it('should create the parent directory recursively', async () => {
        await service.upload(sampleKey, sampleBuffer, sampleContentType);

        const expectedPath = path.join('/tmp', 'useai-cards', sampleKey);
        expect(mockedFs.mkdir).toHaveBeenCalledWith(
          path.dirname(expectedPath),
          { recursive: true },
        );
      });

      it('should write the buffer contents to disk', async () => {
        await service.upload(sampleKey, sampleBuffer, sampleContentType);

        const expectedPath = path.join('/tmp', 'useai-cards', sampleKey);
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, sampleBuffer);
      });

      it('should create directory before writing the file', async () => {
        const callOrder: string[] = [];
        mockedFs.mkdir.mockImplementation(async () => {
          callOrder.push('mkdir');
          return undefined;
        });
        mockedFs.writeFile.mockImplementation(async () => {
          callOrder.push('writeFile');
        });

        await service.upload(sampleKey, sampleBuffer, sampleContentType);

        expect(callOrder).toEqual(['mkdir', 'writeFile']);
      });

      it('should handle a key with no subdirectories', async () => {
        const simpleKey = 'document.pdf';

        const result = await service.upload(simpleKey, sampleBuffer, 'application/pdf');

        const expectedPath = path.join('/tmp', 'useai-cards', simpleKey);
        expect(result).toBe(expectedPath);
        expect(mockedFs.mkdir).toHaveBeenCalledWith(
          path.dirname(expectedPath),
          { recursive: true },
        );
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, sampleBuffer);
      });

      it('should handle deeply nested keys', async () => {
        const deepKey = 'org/team/user/reports/2026/02/monthly-report.csv';

        const result = await service.upload(deepKey, sampleBuffer, 'text/csv');

        const expectedPath = path.join('/tmp', 'useai-cards', deepKey);
        expect(result).toBe(expectedPath);
        expect(mockedFs.mkdir).toHaveBeenCalledWith(
          path.dirname(expectedPath),
          { recursive: true },
        );
      });

      it('should handle an empty buffer', async () => {
        const emptyBuffer = Buffer.alloc(0);

        const result = await service.upload(sampleKey, emptyBuffer, sampleContentType);

        const expectedPath = path.join('/tmp', 'useai-cards', sampleKey);
        expect(result).toBe(expectedPath);
        expect(mockedFs.writeFile).toHaveBeenCalledWith(expectedPath, emptyBuffer);
      });

      it('should treat empty string S3_BUCKET same as unset', async () => {
        mockConfigGet.mockReturnValue('');

        const result = await service.upload(sampleKey, sampleBuffer, sampleContentType);

        const expectedPath = path.join('/tmp', 'useai-cards', sampleKey);
        expect(result).toBe(expectedPath);
        expect(mockedFs.writeFile).toHaveBeenCalled();
      });

      it('should propagate filesystem errors from mkdir', async () => {
        mockedFs.mkdir.mockRejectedValue(new Error('EACCES: permission denied'));

        await expect(
          service.upload(sampleKey, sampleBuffer, sampleContentType),
        ).rejects.toThrow('EACCES: permission denied');
      });

      it('should propagate filesystem errors from writeFile', async () => {
        mockedFs.writeFile.mockRejectedValue(new Error('ENOSPC: no space left on device'));

        await expect(
          service.upload(sampleKey, sampleBuffer, sampleContentType),
        ).rejects.toThrow('ENOSPC: no space left on device');
      });
    });

    describe('when S3_BUCKET is configured', () => {
      const bucketName = 'my-app-assets.s3.amazonaws.com';

      beforeEach(() => {
        mockConfigGet.mockReturnValue(bucketName);
      });

      it('should return the S3 URL with bucket and key', async () => {
        const result = await service.upload(sampleKey, sampleBuffer, sampleContentType);

        expect(result).toBe(`https://${bucketName}/${sampleKey}`);
      });

      it('should not write to the local filesystem', async () => {
        await service.upload(sampleKey, sampleBuffer, sampleContentType);

        expect(mockedFs.mkdir).not.toHaveBeenCalled();
        expect(mockedFs.writeFile).not.toHaveBeenCalled();
      });

      it('should correctly format URL for various key paths', async () => {
        const keyWithPath = 'uploads/2026/user-report-final.pdf';

        const result = await service.upload(keyWithPath, sampleBuffer, 'application/pdf');

        expect(result).toBe(`https://${bucketName}/${keyWithPath}`);
      });

      it('should use the bucket value from ConfigService', async () => {
        const customBucket = 'cdn.example.com';
        mockConfigGet.mockReturnValue(customBucket);

        const result = await service.upload(sampleKey, sampleBuffer, sampleContentType);

        expect(result).toBe(`https://${customBucket}/${sampleKey}`);
        expect(mockConfigGet).toHaveBeenCalledWith('S3_BUCKET');
      });
    });

    describe('config lookup', () => {
      beforeEach(() => {
        mockConfigGet.mockReturnValue(undefined);
        mockedFs.mkdir.mockResolvedValue(undefined);
        mockedFs.writeFile.mockResolvedValue(undefined);
      });

      it('should read the S3_BUCKET config key on every upload call', async () => {
        await service.upload('file1.txt', Buffer.from('first file'), 'text/plain');
        await service.upload('file2.txt', Buffer.from('second file'), 'text/plain');

        expect(mockConfigGet).toHaveBeenCalledTimes(2);
        expect(mockConfigGet).toHaveBeenNthCalledWith(1, 'S3_BUCKET');
        expect(mockConfigGet).toHaveBeenNthCalledWith(2, 'S3_BUCKET');
      });
    });
  });
});