import { TransformInterceptor } from './transform.interceptor';
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of, lastValueFrom, throwError } from 'rxjs';

describe('TransformInterceptor', () => {
  let interceptor: TransformInterceptor<unknown>;
  let mockExecutionContext: ExecutionContext;

  beforeEach(() => {
    interceptor = new TransformInterceptor();
    mockExecutionContext = {} as ExecutionContext;
  });

  describe('intercept', () => {
    it('wraps a plain object response in { success: true, data }', async () => {
      const responseBody = { id: 1, name: 'Alice Johnson', email: 'alice@example.com' };
      const callHandler: CallHandler = {
        handle: () => of(responseBody),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({
        success: true,
        data: { id: 1, name: 'Alice Johnson', email: 'alice@example.com' },
      });
    });

    it('wraps a string response in { success: true, data }', async () => {
      const callHandler: CallHandler = {
        handle: () => of('Operation completed successfully'),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({
        success: true,
        data: 'Operation completed successfully',
      });
    });

    it('wraps a numeric response in { success: true, data }', async () => {
      const callHandler: CallHandler = {
        handle: () => of(42),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: 42 });
    });

    it('wraps an array response in { success: true, data }', async () => {
      const items = [
        { id: 1, title: 'First item' },
        { id: 2, title: 'Second item' },
      ];
      const callHandler: CallHandler = {
        handle: () => of(items),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({
        success: true,
        data: [
          { id: 1, title: 'First item' },
          { id: 2, title: 'Second item' },
        ],
      });
    });

    it('wraps a null response in { success: true, data: null }', async () => {
      const callHandler: CallHandler = {
        handle: () => of(null),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: null });
    });

    it('wraps an undefined response in { success: true, data: undefined }', async () => {
      const callHandler: CallHandler = {
        handle: () => of(undefined),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: undefined });
    });

    it('wraps an empty object response', async () => {
      const callHandler: CallHandler = {
        handle: () => of({}),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: {} });
    });

    it('wraps an empty array response', async () => {
      const callHandler: CallHandler = {
        handle: () => of([]),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: [] });
    });

    it('wraps a boolean false response without altering it', async () => {
      const callHandler: CallHandler = {
        handle: () => of(false),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: false });
    });

    it('wraps zero as data without treating it as falsy', async () => {
      const callHandler: CallHandler = {
        handle: () => of(0),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result).toEqual({ success: true, data: 0 });
    });

    it('wraps a deeply nested object response', async () => {
      const nested = {
        user: {
          profile: {
            address: { city: 'San Francisco', zip: '94102' },
          },
          preferences: { theme: 'dark', notifications: true },
        },
      };
      const callHandler: CallHandler = {
        handle: () => of(nested),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual(nested);
    });

    it('does not modify the original data object', async () => {
      const original = { id: 10, status: 'active' };
      const callHandler: CallHandler = {
        handle: () => of(original),
      };

      await lastValueFrom(interceptor.intercept(mockExecutionContext, callHandler));

      expect(original).toEqual({ id: 10, status: 'active' });
    });

    it('propagates errors from the handler without wrapping them', async () => {
      const error = new Error('Database connection failed');
      const callHandler: CallHandler = {
        handle: () => throwError(() => error),
      };

      await expect(
        lastValueFrom(interceptor.intercept(mockExecutionContext, callHandler)),
      ).rejects.toThrow('Database connection failed');
    });

    it('always sets success to true regardless of data content', async () => {
      const errorLikeData = { error: 'Something went wrong', code: 500 };
      const callHandler: CallHandler = {
        handle: () => of(errorLikeData),
      };

      const result = await lastValueFrom(
        interceptor.intercept(mockExecutionContext, callHandler),
      );

      expect(result.success).toBe(true);
      expect(result.data).toEqual({ error: 'Something went wrong', code: 500 });
    });

    it('does not depend on the execution context', async () => {
      const contexts = [
        {} as ExecutionContext,
        { switchToHttp: jest.fn() } as unknown as ExecutionContext,
        null as unknown as ExecutionContext,
      ];
      const responseData = { message: 'hello' };

      for (const ctx of contexts) {
        const callHandler: CallHandler = {
          handle: () => of(responseData),
        };

        const result = await lastValueFrom(interceptor.intercept(ctx, callHandler));
        expect(result).toEqual({ success: true, data: { message: 'hello' } });
      }
    });
  });
});