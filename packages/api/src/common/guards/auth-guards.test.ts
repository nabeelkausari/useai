import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AdminGuard } from '../../admin/admin.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

function createMockExecutionContext(headers: Record<string, string> = {}): ExecutionContext {
  const request = { headers, user: undefined as any };
  return {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    getClass: () => Object,
    getHandler: () => Object,
    getArgs: () => [],
    getArgByIndex: () => null,
    switchToRpc: () => ({} as any),
    switchToWs: () => ({} as any),
    getType: () => 'http' as const,
  } as unknown as ExecutionContext;
}

function getRequestFromContext(context: ExecutionContext) {
  return context.switchToHttp().getRequest();
}

describe('AdminGuard', () => {
  let guard: AdminGuard;
  let configService: ConfigService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AdminGuard,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<AdminGuard>(AdminGuard);
    configService = module.get<ConfigService>(ConfigService);
  });

  describe('development mode (default)', () => {
    it('returns true when NODE_ENV is development', async () => {
      (configService.get as jest.Mock).mockReturnValue('development');

      const context = createMockExecutionContext({});
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });

    it('returns true regardless of authorization header in development', async () => {
      (configService.get as jest.Mock).mockReturnValue('development');

      const context = createMockExecutionContext({ authorization: 'Bearer some-token' });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
    });
  });

  describe('missing authorization header', () => {
    beforeEach(() => {
      (configService.get as jest.Mock).mockReturnValue('production');
    });

    it('throws ForbiddenException when no authorization header is present', async () => {
      const context = createMockExecutionContext({});

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException when authorization header is empty string', async () => {
      const context = createMockExecutionContext({ authorization: '' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException when authorization header does not start with Bearer', async () => {
      const context = createMockExecutionContext({ authorization: 'Basic abc123' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });

    it('throws ForbiddenException when authorization header is just "Bearer" without trailing space', async () => {
      const context = createMockExecutionContext({ authorization: 'Bearer' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing authorization');
    });
  });

  describe('valid Bearer token in production', () => {
    beforeEach(() => {
      (configService.get as jest.Mock).mockReturnValue('production');
    });

    it('throws ForbiddenException with "Admin access not configured" when a valid Bearer token is provided', async () => {
      const context = createMockExecutionContext({ authorization: 'Bearer valid-token-123' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });

    it('throws ForbiddenException with "Admin access not configured" for any Bearer token', async () => {
      const context = createMockExecutionContext({ authorization: 'Bearer my-secret-jwt-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });

    it('throws ForbiddenException with "Admin access not configured" even for admin tokens', async () => {
      const context = createMockExecutionContext({ authorization: 'Bearer valid-admin-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
      await expect(guard.canActivate(context)).rejects.toThrow('Admin access not configured');
    });
  });
});

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let jwtService: JwtService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        JwtAuthGuard,
        {
          provide: JwtService,
          useValue: {
            verifyAsync: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<JwtAuthGuard>(JwtAuthGuard);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('missing authorization header', () => {
    it('throws UnauthorizedException when no authorization header is present', async () => {
      const context = createMockExecutionContext({});

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing or invalid authorization header');
    });

    it('throws UnauthorizedException when authorization header is empty', async () => {
      const context = createMockExecutionContext({ authorization: '' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing or invalid authorization header');
    });

    it('throws UnauthorizedException when authorization header uses wrong scheme', async () => {
      const context = createMockExecutionContext({ authorization: 'Token abc123' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Missing or invalid authorization header');
    });
  });

  describe('invalid token', () => {
    it('throws UnauthorizedException when JWT verification fails with expired token', async () => {
      (jwtService.verifyAsync as jest.Mock).mockRejectedValue(new Error('jwt expired'));

      const context = createMockExecutionContext({ authorization: 'Bearer expired-jwt-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
    });

    it('throws UnauthorizedException when JWT verification fails with invalid signature', async () => {
      (jwtService.verifyAsync as jest.Mock).mockRejectedValue(new Error('invalid signature'));

      const context = createMockExecutionContext({ authorization: 'Bearer tampered-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
    });
  });

  describe('valid token', () => {
    it('returns true and sets request.user with the decoded payload', async () => {
      const userPayload = {
        sub: 'user-101',
        email: 'alice@example.com',
        role: 'user',
      };
      (jwtService.verifyAsync as jest.Mock).mockResolvedValue(userPayload);

      const context = createMockExecutionContext({ authorization: 'Bearer valid-user-token' });
      const result = await guard.canActivate(context);

      expect(result).toBe(true);
      expect(getRequestFromContext(context).user).toEqual(userPayload);
    });

    it('sets the full payload on request.user including custom claims', async () => {
      const payloadWithCustomClaims = {
        sub: 'user-202',
        email: 'bob@example.com',
        role: 'user',
        orgId: 'org-55',
        permissions: ['read', 'write'],
      };
      (jwtService.verifyAsync as jest.Mock).mockResolvedValue(payloadWithCustomClaims);

      const context = createMockExecutionContext({ authorization: 'Bearer token-with-claims' });
      await guard.canActivate(context);

      const request = getRequestFromContext(context);
      expect(request.user).toEqual(payloadWithCustomClaims);
      expect(request.user.orgId).toBe('org-55');
      expect(request.user.permissions).toEqual(['read', 'write']);
    });

    it('passes the extracted token to jwtService.verifyAsync', async () => {
      (jwtService.verifyAsync as jest.Mock).mockResolvedValue({ sub: 'user-303', email: 'carol@example.com' });

      const context = createMockExecutionContext({ authorization: 'Bearer the-actual-jwt-string' });
      await guard.canActivate(context);

      expect(jwtService.verifyAsync).toHaveBeenCalledWith('the-actual-jwt-string');
    });

    it('does not throw for non-admin roles (unlike AdminGuard)', async () => {
      (jwtService.verifyAsync as jest.Mock).mockResolvedValue({
        sub: 'user-404',
        email: 'regular@example.com',
        role: 'user',
      });

      const context = createMockExecutionContext({ authorization: 'Bearer regular-user-token' });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });
  });
});