import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { KeysService } from './keys.service';
import { DRIZZLE } from '../database/database.provider';

const VALID_RSA_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0Z3VS5JJcds3xfn/yGOB
hQKMxU+NpO3JFRLoSQnIUEjMiJGF9bDnRPjFjhAEoHK8Wv2rJCFOkHYCR2mSmkC
qXFiwMkHbGNSzVBSdCOsmyEh0dGRpTziPnW3p/bJCiKPuvJgGh3BGk+xyBZRLa5F
mFBVdfl02GWA0eFwwHK/W4PXJSPxMwW+iYr7OP0HKnViDBz0TfSLjG7UjG5ay6dn
szRePejnr2dXIPYskGRPJNaY2Xj8kB2cJB2mY3MTXJaKOwyVVE9y4iXoC5sToweU
x+fiNKMicojaLIJz7sGkpTO2KItqEbO+0nDFPOoqVuIREjaMPENGiA/IxLxPZLAi
nwIDAQAB
-----END PUBLIC KEY-----`;

describe('KeysService', () => {
  let service: KeysService;
  let mockDb: {
    delete: jest.Mock;
    insert: jest.Mock;
    select: jest.Mock;
  };

  beforeEach(async () => {
    // Build chainable mock for delete().where()
    const deleteWhere = jest.fn().mockResolvedValue(undefined);
    const deleteFn = jest.fn().mockReturnValue({ where: deleteWhere });

    // Build chainable mock for insert().values().returning()
    const insertReturning = jest.fn().mockResolvedValue([
      { id: 'key-abc-123', registeredAt: new Date('2025-06-01T12:00:00Z') },
    ]);
    const insertValues = jest.fn().mockReturnValue({ returning: insertReturning });
    const insertFn = jest.fn().mockReturnValue({ values: insertValues });

    // Build chainable mock for select().from().where().limit()
    const selectLimit = jest.fn().mockResolvedValue([]);
    const selectWhere = jest.fn().mockReturnValue({ limit: selectLimit });
    const selectFrom = jest.fn().mockReturnValue({ where: selectWhere });
    const selectFn = jest.fn().mockReturnValue({ from: selectFrom });

    mockDb = {
      delete: deleteFn,
      insert: insertFn,
      select: selectFn,
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        KeysService,
        { provide: DRIZZLE, useValue: mockDb },
      ],
    }).compile();

    service = module.get<KeysService>(KeysService);
  });

  describe('registerPublicKey', () => {
    it('should register a valid PEM public key and return id and registered_at', async () => {
      const userId = 'user-001';

      const result = await service.registerPublicKey(userId, VALID_RSA_PUBLIC_KEY);

      expect(result).toEqual({
        id: 'key-abc-123',
        registered_at: new Date('2025-06-01T12:00:00Z'),
      });
    });

    it('should delete existing keys for the user before inserting the new one', async () => {
      const userId = 'user-002';

      await service.registerPublicKey(userId, VALID_RSA_PUBLIC_KEY);

      // delete was called before insert
      expect(mockDb.delete).toHaveBeenCalledTimes(1);
      expect(mockDb.insert).toHaveBeenCalledTimes(1);

      // Verify delete was invoked before insert by checking call order
      const deleteOrder = mockDb.delete.mock.invocationCallOrder[0];
      const insertOrder = mockDb.insert.mock.invocationCallOrder[0];
      expect(deleteOrder).toBeLessThan(insertOrder!);
    });

    it('should insert with the correct userId and publicKeyPem values', async () => {
      const userId = 'user-003';

      await service.registerPublicKey(userId, VALID_RSA_PUBLIC_KEY);

      const insertChain = mockDb.insert.mock.results[0]!.value;
      expect(insertChain.values).toHaveBeenCalledWith({
        userId: 'user-003',
        publicKeyPem: VALID_RSA_PUBLIC_KEY,
      });
    });

    it('should throw BadRequestException when publicKeyPem is an empty string', async () => {
      await expect(service.registerPublicKey('user-004', '')).rejects.toThrow(BadRequestException);
      await expect(service.registerPublicKey('user-004', '')).rejects.toThrow(
        'Invalid public key format',
      );
    });

    it('should throw BadRequestException when publicKeyPem does not contain PUBLIC KEY marker', async () => {
      const invalidKey = 'ssh-rsa AAAAB3NzaC1yc2EAAAABIwAAAQEArandomdata== user@host';

      await expect(service.registerPublicKey('user-005', invalidKey)).rejects.toThrow(
        BadRequestException,
      );
      await expect(service.registerPublicKey('user-005', invalidKey)).rejects.toThrow(
        'Invalid public key format',
      );
    });

    it('should throw BadRequestException when publicKeyPem is null or undefined', async () => {
      await expect(
        service.registerPublicKey('user-006', null as unknown as string),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.registerPublicKey('user-007', undefined as unknown as string),
      ).rejects.toThrow(BadRequestException);
    });

    it('should not call delete or insert when key format is invalid', async () => {
      try {
        await service.registerPublicKey('user-008', 'not-a-key');
      } catch {
        // expected
      }

      expect(mockDb.delete).not.toHaveBeenCalled();
      expect(mockDb.insert).not.toHaveBeenCalled();
    });

    it('should accept a key with PUBLIC KEY anywhere in the string', async () => {
      const edDsaKey = '-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA...\n-----END PUBLIC KEY-----';

      const result = await service.registerPublicKey('user-009', edDsaKey);

      expect(result).toEqual({
        id: 'key-abc-123',
        registered_at: new Date('2025-06-01T12:00:00Z'),
      });
    });
  });

  describe('getPublicKey', () => {
    it('should return the publicKeyPem when a key exists for the user', async () => {
      // Override the select chain to return a key
      const selectLimit = jest.fn().mockResolvedValue([
        { publicKeyPem: VALID_RSA_PUBLIC_KEY, userId: 'user-010', id: 'key-xyz' },
      ]);
      const selectWhere = jest.fn().mockReturnValue({ limit: selectLimit });
      const selectFrom = jest.fn().mockReturnValue({ where: selectWhere });
      mockDb.select.mockReturnValue({ from: selectFrom });

      const result = await service.getPublicKey('user-010');

      expect(result).toBe(VALID_RSA_PUBLIC_KEY);
    });

    it('should return null when no key exists for the user', async () => {
      // Default mock returns empty array
      const result = await service.getPublicKey('user-nonexistent');

      expect(result).toBeNull();
    });

    it('should query with a limit of 1', async () => {
      const selectLimit = jest.fn().mockResolvedValue([]);
      const selectWhere = jest.fn().mockReturnValue({ limit: selectLimit });
      const selectFrom = jest.fn().mockReturnValue({ where: selectWhere });
      mockDb.select.mockReturnValue({ from: selectFrom });

      await service.getPublicKey('user-011');

      expect(selectLimit).toHaveBeenCalledWith(1);
    });
  });
});