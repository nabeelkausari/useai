import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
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
    jwtService = module.get(JwtService);
  });

  function createMockExecutionContext(headers: Record<string, string> = {}): ExecutionContext {
    const request = { headers, user: undefined as unknown };
    return {
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => ({}),
        getNext: () => jest.fn(),
      }),
      getClass: jest.fn(),
      getHandler: jest.fn(),
      getArgs: jest.fn(),
      getArgByIndex: jest.fn(),
      switchToRpc: jest.fn(),
      switchToWs: jest.fn(),
      getType: jest.fn(),
    } as unknown as ExecutionContext;
  }

  describe('canActivate', () => {
    describe('with valid Bearer token', () => {
      it('verifies the JWT and attaches user payload to the request', async () => {
        const userPayload = { sub: 'user-123', email: 'alice@example.com', role: 'admin' };
        jwtService.verifyAsync.mockResolvedValue(userPayload);

        const context = createMockExecutionContext({
          authorization: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid-token-body.signature',
        });

        const result = await guard.canActivate(context);

        expect(result).toBe(true);
        expect(jwtService.verifyAsync).toHaveBeenCalledWith(
          'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.valid-token-body.signature',
        );
        const request = context.switchToHttp().getRequest();
        expect(request.user).toEqual(userPayload);
      });

      it('extracts only the token portion after "Bearer "', async () => {
        const userPayload = { sub: 'user-456' };
        jwtService.verifyAsync.mockResolvedValue(userPayload);

        const token = 'abc123.def456.ghi789';
        const context = createMockExecutionContext({
          authorization: `Bearer ${token}`,
        });

        await guard.canActivate(context);

        expect(jwtService.verifyAsync).toHaveBeenCalledWith(token);
      });
    });

    describe('with missing Authorization header', () => {
      it('throws UnauthorizedException when no authorization header is present', async () => {
        const context = createMockExecutionContext({});

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
        await expect(guard.canActivate(context)).rejects.toThrow(
          'Missing or invalid authorization header',
        );
      });

      it('throws UnauthorizedException when authorization header is undefined', async () => {
        const context = createMockExecutionContext({ 'content-type': 'application/json' });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      });
    });

    describe('with invalid authorization format', () => {
      it('throws UnauthorizedException when using Basic auth instead of Bearer', async () => {
        const context = createMockExecutionContext({
          authorization: 'Basic dXNlcjpwYXNz',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
        await expect(guard.canActivate(context)).rejects.toThrow(
          'Missing or invalid authorization header',
        );
      });

      it('throws UnauthorizedException when "Bearer" prefix is missing', async () => {
        const context = createMockExecutionContext({
          authorization: 'eyJhbGciOiJIUzI1NiJ9.token.signature',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      });

      it('throws UnauthorizedException when authorization header is an empty string', async () => {
        const context = createMockExecutionContext({
          authorization: '',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      });

      it('throws UnauthorizedException when "bearer" is lowercase (case-sensitive check)', async () => {
        const context = createMockExecutionContext({
          authorization: 'bearer some-token',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
      });
    });

    describe('with invalid or expired token', () => {
      it('throws UnauthorizedException when JWT verification fails', async () => {
        jwtService.verifyAsync.mockRejectedValue(new Error('invalid signature'));

        const context = createMockExecutionContext({
          authorization: 'Bearer invalid-token',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
        await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
      });

      it('throws UnauthorizedException when token is expired', async () => {
        jwtService.verifyAsync.mockRejectedValue(new Error('jwt expired'));

        const context = createMockExecutionContext({
          authorization: 'Bearer expired-token',
        });

        await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
        await expect(guard.canActivate(context)).rejects.toThrow('Invalid or expired token');
      });

      it('does not attach user to request when token is invalid', async () => {
        jwtService.verifyAsync.mockRejectedValue(new Error('malformed token'));

        const context = createMockExecutionContext({
          authorization: 'Bearer malformed-token',
        });

        try {
          await guard.canActivate(context);
        } catch {
          // expected
        }

        const request = context.switchToHttp().getRequest();
        expect(request.user).toBeUndefined();
      });
    });
  });
});