import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createHash } from 'node:crypto';
import { ApiTokenAuthGuard } from './api-token-auth.guard';
import { DRIZZLE } from '../../database/database.provider';

function createMockExecutionContext(headers: Record<string, string> = {}): ExecutionContext {
  const request: Record<string, unknown> = { headers };
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    getClass: () => Object,
    getHandler: () => (() => {}),
    getArgs: () => [],
    getArgByIndex: () => undefined,
    switchToRpc: () => ({} as any),
    switchToWs: () => ({} as any),
    getType: () => 'http' as const,
  } as ExecutionContext;
}

function hashKey(apiKey: string): string {
  return createHash('sha256').update(apiKey).digest('hex');
}

describe('ApiTokenAuthGuard', () => {
  let guard: ApiTokenAuthGuard;
  let mockDb: {
    select: jest.Mock;
    update: jest.Mock;
  };

  const testApiKey = 'sk_live_abc123def456ghi789';
  const testKeyHash = hashKey(testApiKey);
  const testKeyRecord = {
    id: 'key-001',
    keyHash: testKeyHash,
    userId: 'user-42',
    lastUsedAt: null,
  };
  const testUser = {
    id: 'user-42',
    email: 'alice@example.com',
    role: 'admin',
  };

  beforeEach(async () => {
    const selectFromChain = {
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      limit: jest.fn(),
    };

    const updateSetChain = {
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockResolvedValue(undefined),
    };

    mockDb = {
      select: jest.fn().mockReturnValue(selectFromChain),
      update: jest.fn().mockReturnValue(updateSetChain),
    };

    const module = await Test.createTestingModule({
      providers: [
        ApiTokenAuthGuard,
        {
          provide: DRIZZLE,
          useValue: mockDb,
        },
      ],
    }).compile();

    guard = module.get<ApiTokenAuthGuard>(ApiTokenAuthGuard);
  });

  describe('canActivate', () => {
    it('throws UnauthorizedException when X-API-Key header is missing', async () => {
      const context = createMockExecutionContext({});

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing X-API-Key header');
    });

    it('throws UnauthorizedException when X-API-Key header is undefined', async () => {
      const context = createMockExecutionContext({ 'content-type': 'application/json' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing X-API-Key header');
    });

    it('throws UnauthorizedException when API key hash does not match any stored key', async () => {
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const context = createMockExecutionContext({ 'x-api-key': 'sk_invalid_key_999' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Invalid API key');
    });

    it('sets request.user and returns true for a valid API key with existing user', async () => {
      let selectCallCount = 0;
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockImplementation(() => {
          selectCallCount++;
          if (selectCallCount === 1) return Promise.resolve([testKeyRecord]);
          return Promise.resolve([testUser]);
        }),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const updateSetChain = {
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockResolvedValue(undefined),
      };
      mockDb.update.mockReturnValue(updateSetChain);

      const context = createMockExecutionContext({ 'x-api-key': testApiKey });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);

      const request = context.switchToHttp().getRequest();
      expect(request.user).toEqual({
        sub: 'user-42',
        email: 'alice@example.com',
        role: 'admin',
      });
    });

    it('updates lastUsedAt when a valid API key is found', async () => {
      let selectCallCount = 0;
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockImplementation(() => {
          selectCallCount++;
          if (selectCallCount === 1) return Promise.resolve([testKeyRecord]);
          return Promise.resolve([testUser]);
        }),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const updateSetChain = {
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockResolvedValue(undefined),
      };
      mockDb.update.mockReturnValue(updateSetChain);

      const context = createMockExecutionContext({ 'x-api-key': testApiKey });
      await guard.canActivate(context);

      expect(mockDb.update).toHaveBeenCalledTimes(1);
      expect(updateSetChain.set).toHaveBeenCalledWith(
        expect.objectContaining({ lastUsedAt: expect.any(Date) }),
      );
    });

    it('throws UnauthorizedException when the API key is valid but user is not found', async () => {
      let selectCallCount = 0;
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockImplementation(() => {
          selectCallCount++;
          if (selectCallCount === 1) return Promise.resolve([testKeyRecord]);
          return Promise.resolve([]);
        }),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const updateSetChain = {
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockResolvedValue(undefined),
      };
      mockDb.update.mockReturnValue(updateSetChain);

      const context = createMockExecutionContext({ 'x-api-key': testApiKey });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('User not found');
    });

    it('does not update lastUsedAt or query user when the API key is invalid', async () => {
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockResolvedValue([]),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const context = createMockExecutionContext({ 'x-api-key': 'sk_bogus_key' });

      await expect(guard.canActivate(context)).rejects.toThrow('Invalid API key');

      expect(mockDb.update).not.toHaveBeenCalled();
      expect(mockDb.select).toHaveBeenCalledTimes(1);
    });

    it('still updates lastUsedAt even when user lookup subsequently fails', async () => {
      let selectCallCount = 0;
      const selectFromChain = {
        from: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        limit: jest.fn().mockImplementation(() => {
          selectCallCount++;
          if (selectCallCount <= 2) return Promise.resolve([testKeyRecord]);
          return Promise.resolve([]);
        }),
      };
      mockDb.select.mockReturnValue(selectFromChain);

      const updateSetChain = {
        set: jest.fn().mockReturnThis(),
        where: jest.fn().mockResolvedValue(undefined),
      };
      mockDb.update.mockReturnValue(updateSetChain);

      const context = createMockExecutionContext({ 'x-api-key': testApiKey });

      await expect(guard.canActivate(context)).rejects.toThrow('User not found');

      expect(mockDb.update).toHaveBeenCalledTimes(1);
    });
  });
});