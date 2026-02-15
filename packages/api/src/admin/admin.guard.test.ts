import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { AdminGuard } from './admin.guard';

describe('AdminGuard', () => {
  let guard: AdminGuard;
  let configService: { get: jest.Mock };

  function createMockExecutionContext(headers: Record<string, string> = {}): ExecutionContext {
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          headers,
        }),
      }),
    } as unknown as ExecutionContext;
  }

  beforeEach(async () => {
    configService = {
      get: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminGuard,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    guard = module.get<AdminGuard>(AdminGuard);
  });

  describe('development mode', () => {
    it('allows all access when NODE_ENV is development', async () => {
      configService.get.mockReturnValue('development');

      const context = createMockExecutionContext();
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('allows access without any authorization header in development', async () => {
      configService.get.mockReturnValue('development');

      const context = createMockExecutionContext({});
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('reads NODE_ENV from ConfigService with development as default', async () => {
      configService.get.mockReturnValue('development');

      const context = createMockExecutionContext();
      await guard.canActivate(context);

      expect(configService.get).toHaveBeenCalledWith('NODE_ENV', 'development');
    });
  });

  describe('production mode', () => {
    beforeEach(() => {
      configService.get.mockReturnValue('production');
    });

    it('throws ForbiddenException when authorization header is missing', async () => {
      const context = createMockExecutionContext({});

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException when authorization header does not start with Bearer', async () => {
      const context = createMockExecutionContext({
        authorization: 'Basic dXNlcjpwYXNzd29yZA==',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException when authorization header is an empty string', async () => {
      const context = createMockExecutionContext({
        authorization: '',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException for admin access not configured even with valid Bearer token', async () => {
      const context = createMockExecutionContext({
        authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });

    it('throws ForbiddenException when authorization is "Bearer " with no token value', async () => {
      const context = createMockExecutionContext({
        authorization: 'Bearer ',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });
  });

  describe('other environments', () => {
    it('enforces auth checks when NODE_ENV is staging', async () => {
      configService.get.mockReturnValue('staging');

      const context = createMockExecutionContext({});

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('enforces auth checks when NODE_ENV is test', async () => {
      configService.get.mockReturnValue('test');

      const context = createMockExecutionContext({
        authorization: 'Bearer some-valid-token',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });
  });
});