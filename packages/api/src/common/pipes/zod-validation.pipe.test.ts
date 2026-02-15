import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from './zod-validation.pipe';

describe('ZodValidationPipe', () => {
  describe('with a string schema', () => {
    const schema = z.string().min(3).max(100);
    let pipe: ZodValidationPipe;

    beforeEach(() => {
      pipe = new ZodValidationPipe(schema);
    });

    it('passes through a valid string unchanged', () => {
      const result = pipe.transform('hello world');
      expect(result).toBe('hello world');
    });

    it('passes through a string at the minimum length boundary', () => {
      const result = pipe.transform('abc');
      expect(result).toBe('abc');
    });

    it('throws BadRequestException for a string shorter than minimum length', () => {
      expect(() => pipe.transform('ab')).toThrow(BadRequestException);
    });

    it('throws BadRequestException when given a number instead of a string', () => {
      expect(() => pipe.transform(42)).toThrow(BadRequestException);
    });

    it('throws BadRequestException when given undefined', () => {
      expect(() => pipe.transform(undefined)).toThrow(BadRequestException);
    });

    it('throws BadRequestException when given null', () => {
      expect(() => pipe.transform(null)).toThrow(BadRequestException);
    });
  });

  describe('with an object schema', () => {
    const userSchema = z.object({
      email: z.string().email(),
      age: z.number().int().min(18).max(120),
      name: z.string().min(1),
    });
    let pipe: ZodValidationPipe;

    beforeEach(() => {
      pipe = new ZodValidationPipe(userSchema);
    });

    it('passes through a valid object and returns the parsed value', () => {
      const input = { email: 'user@example.com', age: 25, name: 'Alice' };
      const result = pipe.transform(input);
      expect(result).toEqual({ email: 'user@example.com', age: 25, name: 'Alice' });
    });

    it('strips unknown keys when schema does not allow them', () => {
      const strictSchema = z
        .object({ email: z.string().email() })
        .strict();
      const strictPipe = new ZodValidationPipe(strictSchema);

      expect(() =>
        strictPipe.transform({ email: 'user@example.com', extra: 'field' }),
      ).toThrow(BadRequestException);
    });

    it('throws BadRequestException when a required field is missing', () => {
      const input = { email: 'user@example.com', age: 25 };

      let caughtError: unknown;
      try {
        pipe.transform(input);
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(BadRequestException);
      const response = (caughtError as BadRequestException).getResponse() as Record<string, unknown>;
      expect(response.message).toBe('Validation failed');
      expect(response.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: 'invalid_type',
            path: ['name'],
          }),
        ]),
      );
    });

    it('throws BadRequestException with multiple errors when several fields are invalid', () => {
      const input = { email: 'not-an-email', age: 15, name: '' };

      let caughtError: unknown;
      try {
        pipe.transform(input);
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(BadRequestException);
      const response = (caughtError as BadRequestException).getResponse() as Record<string, unknown>;
      const errors = response.errors as z.ZodIssue[];
      expect(errors.length).toBeGreaterThanOrEqual(3);

      const errorPaths = errors.map((e) => e.path[0]);
      expect(errorPaths).toContain('email');
      expect(errorPaths).toContain('age');
      expect(errorPaths).toContain('name');
    });

    it('throws BadRequestException when given a non-object value', () => {
      expect(() => pipe.transform('not an object')).toThrow(BadRequestException);
    });

    it('throws BadRequestException when age is below minimum', () => {
      const input = { email: 'user@example.com', age: 10, name: 'Alice' };

      let caughtError: unknown;
      try {
        pipe.transform(input);
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(BadRequestException);
      const response = (caughtError as BadRequestException).getResponse() as Record<string, unknown>;
      expect(response.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            code: 'too_small',
            path: ['age'],
          }),
        ]),
      );
    });
  });

  describe('with a schema that applies transformations', () => {
    const transformSchema = z
      .string()
      .transform((val) => val.trim().toLowerCase());
    let pipe: ZodValidationPipe;

    beforeEach(() => {
      pipe = new ZodValidationPipe(transformSchema);
    });

    it('returns the transformed value after parsing', () => {
      const result = pipe.transform('  Hello World  ');
      expect(result).toBe('hello world');
    });
  });

  describe('with a schema using default values', () => {
    const defaultSchema = z.object({
      role: z.string().default('user'),
      active: z.boolean().default(true),
    });
    let pipe: ZodValidationPipe;

    beforeEach(() => {
      pipe = new ZodValidationPipe(defaultSchema);
    });

    it('applies default values for missing optional fields', () => {
      const result = pipe.transform({});
      expect(result).toEqual({ role: 'user', active: true });
    });

    it('uses provided values instead of defaults', () => {
      const result = pipe.transform({ role: 'admin', active: false });
      expect(result).toEqual({ role: 'admin', active: false });
    });
  });

  describe('error response structure', () => {
    const schema = z.object({ count: z.number().positive() });
    let pipe: ZodValidationPipe;

    beforeEach(() => {
      pipe = new ZodValidationPipe(schema);
    });

    it('includes "Validation failed" message in the BadRequestException response', () => {
      let caughtError: unknown;
      try {
        pipe.transform({ count: -5 });
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(BadRequestException);
      const response = (caughtError as BadRequestException).getResponse() as Record<string, unknown>;
      expect(response.message).toBe('Validation failed');
    });

    it('includes the Zod validation errors array in the response', () => {
      let caughtError: unknown;
      try {
        pipe.transform({ count: 'not a number' });
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(BadRequestException);
      const response = (caughtError as BadRequestException).getResponse() as Record<string, unknown>;
      expect(Array.isArray(response.errors)).toBe(true);
      expect((response.errors as z.ZodIssue[]).length).toBeGreaterThan(0);
    });
  });

  describe('non-Zod error propagation', () => {
    it('rethrows errors that are not ZodErrors', () => {
      const errorMessage = 'Unexpected internal failure';
      const throwingSchema = {
        parse: () => {
          throw new Error(errorMessage);
        },
      } as unknown as z.ZodSchema;

      const pipe = new ZodValidationPipe(throwingSchema);
      expect(() => pipe.transform('any value')).toThrow(new Error(errorMessage));
    });

    it('does not wrap non-Zod errors in BadRequestException', () => {
      const throwingSchema = {
        parse: () => {
          throw new TypeError('Type mismatch');
        },
      } as unknown as z.ZodSchema;

      const pipe = new ZodValidationPipe(throwingSchema);

      let caughtError: unknown;
      try {
        pipe.transform('any value');
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(TypeError);
      expect(caughtError).not.toBeInstanceOf(BadRequestException);
      expect((caughtError as TypeError).message).toBe('Type mismatch');
    });

    it('rethrows custom error classes without modification', () => {
      class DatabaseError extends Error {
        constructor(message: string) {
          super(message);
          this.name = 'DatabaseError';
        }
      }

      const throwingSchema = {
        parse: () => {
          throw new DatabaseError('Connection lost');
        },
      } as unknown as z.ZodSchema;

      const pipe = new ZodValidationPipe(throwingSchema);

      let caughtError: unknown;
      try {
        pipe.transform({ data: 'test' });
      } catch (error) {
        caughtError = error;
      }

      expect(caughtError).toBeInstanceOf(DatabaseError);
      expect((caughtError as DatabaseError).message).toBe('Connection lost');
    });
  });

  describe('edge cases', () => {
    it('handles an empty object when schema expects one', () => {
      const schema = z.object({});
      const pipe = new ZodValidationPipe(schema);
      const result = pipe.transform({});
      expect(result).toEqual({});
    });

    it('handles an empty string when schema allows it', () => {
      const schema = z.string();
      const pipe = new ZodValidationPipe(schema);
      const result = pipe.transform('');
      expect(result).toBe('');
    });

    it('handles zero as a valid number', () => {
      const schema = z.number();
      const pipe = new ZodValidationPipe(schema);
      const result = pipe.transform(0);
      expect(result).toBe(0);
    });

    it('handles boolean false as a valid value', () => {
      const schema = z.boolean();
      const pipe = new ZodValidationPipe(schema);
      const result = pipe.transform(false);
      expect(result).toBe(false);
    });

    it('handles arrays with the correct schema', () => {
      const schema = z.array(z.string().email());
      const pipe = new ZodValidationPipe(schema);
      const input = ['alice@example.com', 'bob@example.com'];
      const result = pipe.transform(input);
      expect(result).toEqual(['alice@example.com', 'bob@example.com']);
    });

    it('throws BadRequestException for invalid array elements', () => {
      const schema = z.array(z.string().email());
      const pipe = new ZodValidationPipe(schema);
      expect(() => pipe.transform(['valid@email.com', 'not-an-email'])).toThrow(
        BadRequestException,
      );
    });
  });
});