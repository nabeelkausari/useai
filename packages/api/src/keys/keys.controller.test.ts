import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { KeysController } from './keys.controller';
import { KeysService } from './keys.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';

const SAMPLE_PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA0Z3VS5JJcds3xfn/ygWe
FLaEgLFMSKSBSgSqjQh+aXsVFcGTDiPQ+YJKkMCAimSyHlNvIvN3dME+jOnVGHe
5MHo1Bub3KnR+BACo5pECbqFMBqR5aGRF+Wl9SadJBQMOT9ksMJB0MkOHCk8ngHr
u5xJEFdq7bGAN+oqfbQ5MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA
QWERASD==
-----END PUBLIC KEY-----`;

const TEST_USER_ID = 'user-9f2e3d4c-a1b2-c3d4-e5f6-7890abcdef12';

describe('KeysController - POST /api/keys/register', () => {
  let app: INestApplication;
  let keysService: { registerPublicKey: jest.Mock };

  beforeEach(async () => {
    keysService = {
      registerPublicKey: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [KeysController],
      providers: [
        {
          provide: KeysService,
          useValue: keysService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers.authorization === 'Bearer valid-token') {
            req.user = { sub: TEST_USER_ID };
            return true;
          }
          return false;
        },
      })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('successful registration', () => {
    it('should register a public key and return the service result with 201', async () => {
      const serviceResponse = {
        id: 'key-abc123',
        userId: TEST_USER_ID,
        fingerprint: 'SHA256:abc123def456',
        createdAt: new Date().toISOString(),
      };
      keysService.registerPublicKey.mockResolvedValue(serviceResponse);

      const response = await request(app.getHttpServer())
        .post('/api/keys/register')
        .set('Authorization', 'Bearer valid-token')
        .send({ public_key_pem: SAMPLE_PUBLIC_KEY_PEM })
        .expect(201);

      expect(response.body).toEqual(serviceResponse);
    });

    it('should pass user.sub and public_key_pem to keysService.registerPublicKey', async () => {
      keysService.registerPublicKey.mockResolvedValue({ id: 'key-abc123' });

      await request(app.getHttpServer())
        .post('/api/keys/register')
        .set('Authorization', 'Bearer valid-token')
        .send({ public_key_pem: SAMPLE_PUBLIC_KEY_PEM })
        .expect(201);

      expect(keysService.registerPublicKey).toHaveBeenCalledTimes(1);
      expect(keysService.registerPublicKey).toHaveBeenCalledWith(
        TEST_USER_ID,
        SAMPLE_PUBLIC_KEY_PEM,
      );
    });
  });

  describe('authentication enforcement', () => {
    it('should reject requests without an Authorization header', async () => {
      await request(app.getHttpServer())
        .post('/api/keys/register')
        .send({ public_key_pem: SAMPLE_PUBLIC_KEY_PEM })
        .expect(403);

      expect(keysService.registerPublicKey).not.toHaveBeenCalled();
    });

    it('should reject requests with an invalid bearer token', async () => {
      await request(app.getHttpServer())
        .post('/api/keys/register')
        .set('Authorization', 'Bearer expired-or-invalid-token')
        .send({ public_key_pem: SAMPLE_PUBLIC_KEY_PEM })
        .expect(403);

      expect(keysService.registerPublicKey).not.toHaveBeenCalled();
    });
  });

  describe('service delegation', () => {
    it('should propagate errors from keysService as 500', async () => {
      keysService.registerPublicKey.mockRejectedValue(
        new Error('Duplicate public key'),
      );

      await request(app.getHttpServer())
        .post('/api/keys/register')
        .set('Authorization', 'Bearer valid-token')
        .send({ public_key_pem: SAMPLE_PUBLIC_KEY_PEM })
        .expect(500);

      expect(keysService.registerPublicKey).toHaveBeenCalledWith(
        TEST_USER_ID,
        SAMPLE_PUBLIC_KEY_PEM,
      );
    });

    it('should handle empty body by passing undefined to service', async () => {
      keysService.registerPublicKey.mockResolvedValue({ id: 'key-xyz789' });

      await request(app.getHttpServer())
        .post('/api/keys/register')
        .set('Authorization', 'Bearer valid-token')
        .send({})
        .expect(201);

      expect(keysService.registerPublicKey).toHaveBeenCalledWith(
        TEST_USER_ID,
        undefined,
      );
    });
  });
});