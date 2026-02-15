import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { DRIZZLE } from '../database/database.provider';

describe('AuthService', () => {
  let authService: AuthService;
  let jwtService: JwtService;
  let db: Record<string, jest.Mock>;

  const TEST_EMAIL = 'alice@example.com';
  const TEST_OTP = '482917';
  const TEST_USER_ID = 'user-uuid-001';
  const TEST_JWT = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.mock-token';

  beforeEach(async () => {
    db = {
      insert: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      returning: jest.fn(),
      select: jest.fn().mockReturnThis(),
      from: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn(),
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: DRIZZLE,
          useValue: db,
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: jest.fn().mockResolvedValue(TEST_JWT),
          },
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    jwtService = module.get<JwtService>(JwtService);
  });

  describe('sendOtp', () => {
    it('should generate a 6-digit OTP code and insert a hashed version into the database', async () => {
      let capturedValues: any;
      db.values.mockImplementation((vals: any) => {
        capturedValues = vals;
        return db;
      });

      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      await authService.sendOtp(TEST_EMAIL);

      expect(db.insert).toHaveBeenCalled();
      expect(capturedValues).toBeDefined();
      expect(capturedValues.email).toBe(TEST_EMAIL);

      // codeHash should be a bcrypt hash (starts with $2a$ or $2b$)
      expect(capturedValues.codeHash).toMatch(/^\$2[aby]\$/);

      // expiresAt should be ~10 minutes in the future
      const expectedExpiry = Date.now() + 10 * 60 * 1000;
      const expiresAtMs = capturedValues.expiresAt.getTime();
      expect(expiresAtMs).toBeGreaterThan(Date.now());
      expect(expiresAtMs).toBeLessThanOrEqual(expectedExpiry + 1000);

      // The logged OTP code should be 6 digits
      const logCall = consoleSpy.mock.calls[0][0] as string;
      const otpMatch = logCall.match(/OTP for .+: (\d{6})/);
      expect(otpMatch).not.toBeNull();
      const loggedCode = otpMatch![1];
      expect(loggedCode).toHaveLength(6);

      // The logged code should match the stored hash
      const hashMatchesCode = await bcrypt.compare(loggedCode, capturedValues.codeHash);
      expect(hashMatchesCode).toBe(true);

      consoleSpy.mockRestore();
    });

    it('should log the OTP code with the correct email for development', async () => {
      db.values.mockReturnThis();
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      await authService.sendOtp('dev@startup.io');

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('dev@startup.io'),
      );
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringMatching(/\[DEV\] OTP for dev@startup\.io: \d{6}/),
      );

      consoleSpy.mockRestore();
    });
  });

  describe('verifyOtp', () => {
    const validCodeHash = bcrypt.hashSync(TEST_OTP, 10);

    function buildOtpRecord(overrides: Partial<{
      id: string;
      email: string;
      codeHash: string;
      attempts: number;
      expiresAt: Date;
      createdAt: Date;
    }> = {}) {
      return {
        id: 'otp-record-001',
        email: TEST_EMAIL,
        codeHash: validCodeHash,
        attempts: 0,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        createdAt: new Date(),
        ...overrides,
      };
    }

    const existingUser = {
      id: TEST_USER_ID,
      email: TEST_EMAIL,
      username: 'alice',
      role: 'user',
    };

    it('should verify a valid OTP and return a JWT token for an existing user', async () => {
      const otpRecord = buildOtpRecord();
      db.limit
        .mockResolvedValueOnce([otpRecord])   // OTP lookup
        .mockResolvedValueOnce([existingUser]); // User lookup
      db.where.mockReturnThis();

      const result = await authService.verifyOtp(TEST_EMAIL, TEST_OTP);

      expect(result.token).toBe(TEST_JWT);
      expect(result.user).toEqual({
        id: TEST_USER_ID,
        email: TEST_EMAIL,
        username: 'alice',
        role: 'user',
      });

      // Should clean up OTP records
      expect(db.delete).toHaveBeenCalled();

      // Should sign JWT with correct payload
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: TEST_USER_ID,
        email: TEST_EMAIL,
        role: 'user',
      });
    });

    it('should create a new user on first login when no user exists', async () => {
      const otpRecord = buildOtpRecord();
      const newUser = {
        id: 'new-user-uuid',
        email: TEST_EMAIL,
        username: null,
        role: 'user',
      };

      db.limit
        .mockResolvedValueOnce([otpRecord])  // OTP lookup
        .mockResolvedValueOnce([]);           // User lookup returns empty
      db.returning.mockResolvedValueOnce([newUser]);
      db.where.mockReturnThis();

      const result = await authService.verifyOtp(TEST_EMAIL, TEST_OTP);

      expect(result.token).toBe(TEST_JWT);
      expect(result.user).toEqual({
        id: 'new-user-uuid',
        email: TEST_EMAIL,
        username: null,
        role: 'user',
      });

      // Should have inserted a new user
      expect(db.insert).toHaveBeenCalled();
      expect(db.returning).toHaveBeenCalled();
    });

    it('should throw UnauthorizedException when no valid OTP records exist', async () => {
      db.limit.mockResolvedValueOnce([]); // No OTP records

      await expect(authService.verifyOtp(TEST_EMAIL, '123456'))
        .rejects
        .toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException with descriptive message when no OTP found', async () => {
      db.limit.mockResolvedValueOnce([]);

      await expect(authService.verifyOtp(TEST_EMAIL, '123456'))
        .rejects
        .toThrow('No valid OTP found');
    });

    it('should throw BadRequestException when OTP has exactly 3 attempts', async () => {
      const otpRecord = buildOtpRecord({ attempts: 3 });
      db.limit.mockResolvedValueOnce([otpRecord]);

      await expect(authService.verifyOtp(TEST_EMAIL, TEST_OTP))
        .rejects
        .toThrow(BadRequestException);
    });

    it('should throw BadRequestException with descriptive message when too many attempts', async () => {
      const otpRecord = buildOtpRecord({ attempts: 3 });
      db.limit.mockResolvedValueOnce([otpRecord]);

      await expect(authService.verifyOtp(TEST_EMAIL, TEST_OTP))
        .rejects
        .toThrow('Too many attempts. Request a new OTP.');
    });

    it('should throw BadRequestException when OTP has more than 3 attempts', async () => {
      const otpRecord = buildOtpRecord({ attempts: 5 });
      db.limit.mockResolvedValueOnce([otpRecord]);

      await expect(authService.verifyOtp(TEST_EMAIL, TEST_OTP))
        .rejects
        .toThrow(BadRequestException);
    });

    it('should increment the attempt counter before validating the code', async () => {
      const otpRecord = buildOtpRecord({ id: 'otp-456', attempts: 1 });
      db.limit.mockResolvedValueOnce([otpRecord]);
      db.where.mockReturnThis();

      // The code is wrong, so it will throw after incrementing
      await expect(authService.verifyOtp(TEST_EMAIL, '000000'))
        .rejects
        .toThrow(UnauthorizedException);

      // Should have called update to increment attempts
      expect(db.update).toHaveBeenCalled();
      expect(db.set).toHaveBeenCalledWith({ attempts: 2 });
    });

    it('should throw UnauthorizedException for an invalid OTP code', async () => {
      const otpRecord = buildOtpRecord();
      db.limit.mockResolvedValueOnce([otpRecord]);
      db.where.mockReturnThis();

      await expect(authService.verifyOtp(TEST_EMAIL, '999999'))
        .rejects
        .toThrow('Invalid OTP');
    });

    it('should use the latest OTP record when multiple non-expired records exist', async () => {
      const olderOtp = buildOtpRecord({
        id: 'otp-old',
        codeHash: bcrypt.hashSync('111111', 10),
        createdAt: new Date(Date.now() - 5 * 60 * 1000),
      });
      const newerOtp = buildOtpRecord({
        id: 'otp-new',
        codeHash: validCodeHash,
        createdAt: new Date(),
      });

      // Returned in createdAt order, so latest is last
      db.limit.mockResolvedValueOnce([olderOtp, newerOtp]);
      db.where.mockReturnThis();
      // After successful verification: user lookup
      db.limit.mockResolvedValueOnce([existingUser]);

      const result = await authService.verifyOtp(TEST_EMAIL, TEST_OTP);

      expect(result.token).toBe(TEST_JWT);
      // Attempt increment should target the newer record
      expect(db.set).toHaveBeenCalledWith({ attempts: 1 });
    });

    it('should delete all OTP records for the email after successful verification', async () => {
      const otpRecord = buildOtpRecord();
      db.limit
        .mockResolvedValueOnce([otpRecord])
        .mockResolvedValueOnce([existingUser]);
      db.where.mockReturnThis();

      await authService.verifyOtp(TEST_EMAIL, TEST_OTP);

      // db.delete should have been called to clean up OTPs
      expect(db.delete).toHaveBeenCalled();
    });
  });
});