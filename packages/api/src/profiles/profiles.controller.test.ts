import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { ProfilesController } from './profiles.controller';
import { ProfilesService } from './profiles.service';

describe('ProfilesController - GET /api/profile/:username', () => {
  let app: INestApplication;
  let profilesService: { getPublicProfile: jest.Mock };

  beforeEach(async () => {
    profilesService = {
      getPublicProfile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProfilesController],
      providers: [
        {
          provide: ProfilesService,
          useValue: profilesService,
        },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('successful requests', () => {
    it('should return 200 and the public profile for a valid username', async () => {
      const profileData = {
        username: 'johndoe',
        displayName: 'John Doe',
        bio: 'Full-stack developer based in San Francisco',
        avatarUrl: 'https://example.com/avatars/johndoe.png',
      };
      profilesService.getPublicProfile.mockResolvedValue(profileData);

      const response = await request(app.getHttpServer())
        .get('/api/profile/johndoe')
        .expect(200);

      expect(response.body).toEqual(profileData);
      expect(profilesService.getPublicProfile).toHaveBeenCalledWith('johndoe');
    });

    it('should delegate to profilesService.getPublicProfile with the username param', async () => {
      profilesService.getPublicProfile.mockResolvedValue({ username: 'alice_smith' });

      await request(app.getHttpServer())
        .get('/api/profile/alice_smith')
        .expect(200);

      expect(profilesService.getPublicProfile).toHaveBeenCalledTimes(1);
      expect(profilesService.getPublicProfile).toHaveBeenCalledWith('alice_smith');
    });

    it('should handle usernames with special URL-safe characters', async () => {
      const profileData = {
        username: 'user-name_123',
        displayName: 'User Name',
      };
      profilesService.getPublicProfile.mockResolvedValue(profileData);

      const response = await request(app.getHttpServer())
        .get('/api/profile/user-name_123')
        .expect(200);

      expect(response.body).toEqual(profileData);
      expect(profilesService.getPublicProfile).toHaveBeenCalledWith('user-name_123');
    });

    it('should return the exact shape from the service without transformation', async () => {
      const fullProfile = {
        username: 'devuser',
        displayName: 'Dev User',
        bio: 'Building cool things',
        avatarUrl: 'https://cdn.example.com/devuser.jpg',
        joinedAt: '2024-03-15T10:00:00Z',
        projectCount: 12,
      };
      profilesService.getPublicProfile.mockResolvedValue(fullProfile);

      const response = await request(app.getHttpServer())
        .get('/api/profile/devuser')
        .expect(200);

      expect(response.body).toEqual(fullProfile);
    });
  });

  describe('missing or not found profiles', () => {
    it('should return 404 when service throws a NotFoundException', async () => {
      const { NotFoundException } = await import('@nestjs/common');
      profilesService.getPublicProfile.mockRejectedValue(
        new NotFoundException('Profile not found for username: ghost_user'),
      );

      const response = await request(app.getHttpServer())
        .get('/api/profile/ghost_user')
        .expect(404);

      expect(response.body.statusCode).toBe(404);
      expect(response.body.message).toContain('Profile not found');
    });

    it('should return 500 when service throws an unexpected error', async () => {
      profilesService.getPublicProfile.mockRejectedValue(
        new Error('Database connection lost'),
      );

      const response = await request(app.getHttpServer())
        .get('/api/profile/any_user')
        .expect(500);

      expect(response.body.statusCode).toBe(500);
    });
  });

  describe('edge cases', () => {
    it('should handle very long usernames by passing them through to the service', async () => {
      const longUsername = 'a'.repeat(200);
      profilesService.getPublicProfile.mockResolvedValue({ username: longUsername });

      await request(app.getHttpServer())
        .get(`/api/profile/${longUsername}`)
        .expect(200);

      expect(profilesService.getPublicProfile).toHaveBeenCalledWith(longUsername);
    });

    it('should handle numeric-only usernames as strings', async () => {
      profilesService.getPublicProfile.mockResolvedValue({ username: '123456' });

      await request(app.getHttpServer())
        .get('/api/profile/123456')
        .expect(200);

      expect(profilesService.getPublicProfile).toHaveBeenCalledWith('123456');
    });

    it('should return 200 with empty object when service returns empty profile', async () => {
      profilesService.getPublicProfile.mockResolvedValue({});

      const response = await request(app.getHttpServer())
        .get('/api/profile/minimal_user')
        .expect(200);

      expect(response.body).toEqual({});
    });

    it('should call the service only once per request', async () => {
      profilesService.getPublicProfile.mockResolvedValue({ username: 'single_call' });

      await request(app.getHttpServer())
        .get('/api/profile/single_call')
        .expect(200);

      expect(profilesService.getPublicProfile).toHaveBeenCalledTimes(1);
    });
  });
});