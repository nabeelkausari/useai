import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { ExecutionContext } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';

describe('UsersController', () => {
  let app: INestApplication;
  let usersService: UsersService;

  const mockUser = {
    _id: '507f1f77bcf86cd799439011',
    username: 'johndoe',
    display_name: 'John Doe',
    avatar_url: 'https://avatars.example.com/johndoe.png',
    bio: 'Software engineer who loves NestJS',
    email: 'john@example.com',
    created_at: '2025-01-15T10:00:00.000Z',
  };

  const mockUsersService = {
    findById: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest();
          req.user = { sub: '507f1f77bcf86cd799439011' };
          return true;
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    usersService = moduleRef.get<UsersService>(UsersService);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/users/me', () => {
    it('should return the current user profile', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);

      const response = await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(200);

      expect(response.body).toEqual(mockUser);
      expect(mockUsersService.findById).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
      expect(mockUsersService.findById).toHaveBeenCalledTimes(1);
    });

    it('should delegate to UsersService.findById with the authenticated user id', async () => {
      mockUsersService.findById.mockResolvedValue(mockUser);

      await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(200);

      expect(mockUsersService.findById).toHaveBeenCalledWith('507f1f77bcf86cd799439011');
    });

    it('should return 500 when UsersService.findById throws an error', async () => {
      mockUsersService.findById.mockRejectedValue(new Error('Database connection lost'));

      await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(500);
    });

    it('should return the response shape from UsersService without transformation', async () => {
      const minimalUser = { _id: '507f1f77bcf86cd799439011', username: 'minimal' };
      mockUsersService.findById.mockResolvedValue(minimalUser);

      const response = await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(200);

      expect(response.body).toEqual(minimalUser);
    });
  });

  describe('PATCH /api/users/me', () => {
    it('should update the user profile with all fields', async () => {
      const updateBody = {
        username: 'janedoe',
        display_name: 'Jane Doe',
        avatar_url: 'https://avatars.example.com/janedoe.png',
        bio: 'Full-stack developer',
      };
      const updatedUser = { ...mockUser, ...updateBody };
      mockUsersService.update.mockResolvedValue(updatedUser);

      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .send(updateBody)
        .expect(200);

      expect(response.body).toEqual(updatedUser);
      expect(mockUsersService.update).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        updateBody,
      );
      expect(mockUsersService.update).toHaveBeenCalledTimes(1);
    });

    it('should delegate to UsersService.update with userId and body', async () => {
      const updateBody = { display_name: 'Updated Name' };
      mockUsersService.update.mockResolvedValue({ ...mockUser, ...updateBody });

      await request(app.getHttpServer())
        .patch('/api/users/me')
        .send(updateBody)
        .expect(200);

      expect(mockUsersService.update).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        updateBody,
      );
    });

    it('should update only the username field', async () => {
      const updateBody = { username: 'newusername' };
      const updatedUser = { ...mockUser, username: 'newusername' };
      mockUsersService.update.mockResolvedValue(updatedUser);

      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .send(updateBody)
        .expect(200);

      expect(response.body.username).toBe('newusername');
      expect(mockUsersService.update).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        { username: 'newusername' },
      );
    });

    it('should update only the bio field', async () => {
      const updateBody = { bio: 'A new bio for my profile' };
      mockUsersService.update.mockResolvedValue({ ...mockUser, ...updateBody });

      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .send(updateBody)
        .expect(200);

      expect(response.body.bio).toBe('A new bio for my profile');
      expect(mockUsersService.update).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        { bio: 'A new bio for my profile' },
      );
    });

    it('should handle an empty update body', async () => {
      mockUsersService.update.mockResolvedValue(mockUser);

      const response = await request(app.getHttpServer())
        .patch('/api/users/me')
        .send({})
        .expect(200);

      expect(mockUsersService.update).toHaveBeenCalledWith(
        '507f1f77bcf86cd799439011',
        {},
      );
      expect(response.body).toEqual(mockUser);
    });

    it('should return 500 when UsersService.update throws an error', async () => {
      mockUsersService.update.mockRejectedValue(new Error('Update failed'));

      await request(app.getHttpServer())
        .patch('/api/users/me')
        .send({ username: 'failing' })
        .expect(500);
    });
  });

  describe('Authentication guard', () => {
    it('should reject requests when JwtAuthGuard denies access', async () => {
      await app.close();

      const moduleRef = await Test.createTestingModule({
        controllers: [UsersController],
        providers: [
          {
            provide: UsersService,
            useValue: mockUsersService,
          },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({
          canActivate: () => false,
        })
        .compile();

      app = moduleRef.createNestApplication();
      await app.init();

      await request(app.getHttpServer())
        .get('/api/users/me')
        .expect(403);

      expect(mockUsersService.findById).not.toHaveBeenCalled();
    });

    it('should reject PATCH requests when JwtAuthGuard denies access', async () => {
      await app.close();

      const moduleRef = await Test.createTestingModule({
        controllers: [UsersController],
        providers: [
          {
            provide: UsersService,
            useValue: mockUsersService,
          },
        ],
      })
        .overrideGuard(JwtAuthGuard)
        .useValue({
          canActivate: () => false,
        })
        .compile();

      app = moduleRef.createNestApplication();
      await app.init();

      await request(app.getHttpServer())
        .patch('/api/users/me')
        .send({ username: 'unauthorized' })
        .expect(403);

      expect(mockUsersService.update).not.toHaveBeenCalled();
    });
  });

  describe('HTTP method routing', () => {
    it('should not respond to POST /api/users/me', async () => {
      await request(app.getHttpServer())
        .post('/api/users/me')
        .send({ username: 'test' })
        .expect(404);
    });

    it('should not respond to DELETE /api/users/me', async () => {
      await request(app.getHttpServer())
        .delete('/api/users/me')
        .expect(404);
    });

    it('should not respond to PUT /api/users/me', async () => {
      await request(app.getHttpServer())
        .put('/api/users/me')
        .send({ username: 'test' })
        .expect(404);
    });
  });
});