import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, BadRequestException } from '@nestjs/common';
import * as request from 'supertest';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let app: INestApplication;
  let authService: AuthService;

  const mockAuthService = {
    sendOtp: jest.fn(),
    verifyOtp: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();

    authService = module.get<AuthService>(AuthService);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('POST /api/auth/send-otp', () => {
    it('should send OTP and return success message for a valid email', async () => {
      mockAuthService.sendOtp.mockResolvedValue(undefined);

      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: 'user@example.com' })
        .expect(201);

      expect(response.body).toEqual({ message: 'OTP sent' });
      expect(mockAuthService.sendOtp).toHaveBeenCalledWith('user@example.com');
      expect(mockAuthService.sendOtp).toHaveBeenCalledTimes(1);
    });

    it('should return 400 when email is missing from the request body', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({})
        .expect(400);

      expect(response.body.message).toBe('Email is required');
      expect(mockAuthService.sendOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when email is explicitly undefined', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: undefined })
        .expect(400);

      expect(response.body.message).toBe('Email is required');
      expect(mockAuthService.sendOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when request body is empty', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send()
        .expect(400);

      expect(response.body.message).toBe('Email is required');
      expect(mockAuthService.sendOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when email is an empty string (falsy)', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: '' })
        .expect(400);

      expect(response.body.message).toBe('Email is required');
      expect(mockAuthService.sendOtp).not.toHaveBeenCalled();
    });

    it('should propagate service errors as 500 when sendOtp throws', async () => {
      mockAuthService.sendOtp.mockRejectedValue(new Error('SMTP connection failed'));

      const response = await request(app.getHttpServer())
        .post('/api/auth/send-otp')
        .send({ email: 'user@example.com' })
        .expect(500);

      expect(response.body.message).toBe('Internal Server Error');
      expect(mockAuthService.sendOtp).toHaveBeenCalledWith('user@example.com');
    });
  });

  describe('POST /api/auth/verify-otp', () => {
    const validPayload = { email: 'user@example.com', code: '724392' };

    it('should verify OTP and return token and user data', async () => {
      const verifyResult = {
        token: 'jwt-token-abc123',
        user: { id: 'user-1', email: 'user@example.com' },
      };
      mockAuthService.verifyOtp.mockResolvedValue(verifyResult);

      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send(validPayload)
        .expect(201);

      expect(response.body).toEqual(verifyResult);
      expect(response.body.token).toBe('jwt-token-abc123');
      expect(response.body.user.email).toBe('user@example.com');
      expect(mockAuthService.verifyOtp).toHaveBeenCalledWith('user@example.com', '724392');
      expect(mockAuthService.verifyOtp).toHaveBeenCalledTimes(1);
    });

    it('should return 400 when email is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ code: '724392' })
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when code is missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: 'user@example.com' })
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when both email and code are missing', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({})
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when email is an empty string', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: '', code: '724392' })
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when code is an empty string', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: 'user@example.com', code: '' })
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should return 400 when request body is empty', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send()
        .expect(400);

      expect(response.body.message).toBe('Email and code are required');
      expect(mockAuthService.verifyOtp).not.toHaveBeenCalled();
    });

    it('should propagate service errors as 500 when verifyOtp throws', async () => {
      mockAuthService.verifyOtp.mockRejectedValue(new Error('Database unavailable'));

      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send(validPayload)
        .expect(500);

      expect(response.body.message).toBe('Internal Server Error');
      expect(mockAuthService.verifyOtp).toHaveBeenCalledWith('user@example.com', '724392');
    });

    it('should return the full result shape from the auth service', async () => {
      const verifyResult = {
        token: 'eyJhbGciOiJIUzI1NiJ9.test-payload.signature',
        user: {
          id: 'user-42',
          email: 'admin@company.org',
          role: 'admin',
        },
        expiresIn: 3600,
      };
      mockAuthService.verifyOtp.mockResolvedValue(verifyResult);

      const response = await request(app.getHttpServer())
        .post('/api/auth/verify-otp')
        .send({ email: 'admin@company.org', code: '999888' })
        .expect(201);

      expect(response.body).toEqual(verifyResult);
      expect(response.body.user.role).toBe('admin');
      expect(response.body.expiresIn).toBe(3600);
    });
  });
});