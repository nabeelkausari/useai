import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { DRIZZLE } from '../database/database.provider';

const mockUser = {
  id: 'usr_abc123',
  email: 'alice@example.com',
  username: 'alice',
  displayName: 'Alice Johnson',
  avatarUrl: 'https://cdn.example.com/avatars/alice.png',
  bio: 'Software engineer',
  passwordHash: '$2b$10$hashedpasswordvalue',
  createdAt: new Date('2025-01-15T10:00:00Z'),
  updatedAt: new Date('2025-06-01T12:00:00Z'),
};

function createMockDb() {
  const chainable = {
    select: jest.fn().mockReturnThis(),
    from: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    limit: jest.fn().mockResolvedValue([mockUser]),
    update: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue([mockUser]),
  };
  return chainable;
}

describe('UsersService', () => {
  let service: UsersService;
  let db: ReturnType<typeof createMockDb>;

  beforeEach(async () => {
    db = createMockDb();

    const module = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: DRIZZLE, useValue: db },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  describe('findById', () => {
    it('returns the user without passwordHash when found', async () => {
      const result = await service.findById('usr_abc123');

      expect(result).toEqual({
        id: 'usr_abc123',
        email: 'alice@example.com',
        username: 'alice',
        displayName: 'Alice Johnson',
        avatarUrl: 'https://cdn.example.com/avatars/alice.png',
        bio: 'Software engineer',
        createdAt: mockUser.createdAt,
        updatedAt: mockUser.updatedAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('queries the database with the correct user id', async () => {
      await service.findById('usr_abc123');

      expect(db.select).toHaveBeenCalled();
      expect(db.from).toHaveBeenCalled();
      expect(db.where).toHaveBeenCalled();
      expect(db.limit).toHaveBeenCalledWith(1);
    });

    it('throws NotFoundException when no user exists with the given id', async () => {
      db.limit.mockResolvedValue([]);

      await expect(service.findById('usr_nonexistent')).rejects.toThrow(NotFoundException);
      await expect(service.findById('usr_nonexistent')).rejects.toThrow('User not found');
    });
  });

  describe('findByEmail', () => {
    it('returns the full user object when found by email', async () => {
      const result = await service.findByEmail('alice@example.com');

      expect(result).toEqual(mockUser);
      expect(result!.passwordHash).toBe('$2b$10$hashedpasswordvalue');
    });

    it('returns null when no user exists with the given email', async () => {
      db.limit.mockResolvedValue([]);

      const result = await service.findByEmail('unknown@example.com');

      expect(result).toBeNull();
    });
  });

  describe('findByUsername', () => {
    it('returns the full user object when found by username', async () => {
      const result = await service.findByUsername('alice');

      expect(result).toEqual(mockUser);
      expect(result!.username).toBe('alice');
    });

    it('returns null when no user exists with the given username', async () => {
      db.limit.mockResolvedValue([]);

      const result = await service.findByUsername('ghost_user');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('updates partial fields and returns the user without passwordHash', async () => {
      const updatedUser = { ...mockUser, username: 'alice_updated' };
      db.returning.mockResolvedValue([updatedUser]);

      const result = await service.update('usr_abc123', { username: 'alice_updated' });

      expect(result).toEqual({
        id: 'usr_abc123',
        email: 'alice@example.com',
        username: 'alice_updated',
        displayName: 'Alice Johnson',
        avatarUrl: 'https://cdn.example.com/avatars/alice.png',
        bio: 'Software engineer',
        createdAt: mockUser.createdAt,
        updatedAt: mockUser.updatedAt,
      });
      expect(result).not.toHaveProperty('passwordHash');
    });

    it('passes updatedAt along with the provided fields to db.set', async () => {
      const beforeUpdate = new Date();

      await service.update('usr_abc123', {
        display_name: 'Alice J.',
        bio: 'Full-stack developer',
      });

      const setCall = db.set.mock.calls[0][0];
      expect(setCall.displayName).toBe('Alice J.');
      expect(setCall.bio).toBe('Full-stack developer');
      expect(setCall.updatedAt).toBeInstanceOf(Date);
      expect(setCall.updatedAt.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime());
    });

    it('maps snake_case input fields to camelCase for the database', async () => {
      await service.update('usr_abc123', {
        avatar_url: 'https://cdn.example.com/avatars/new.png',
      });

      const setCall = db.set.mock.calls[0][0];
      expect(setCall.avatarUrl).toBe('https://cdn.example.com/avatars/new.png');
      expect(setCall).not.toHaveProperty('avatar_url');
    });

    it('only includes fields that are explicitly provided (not undefined)', async () => {
      await service.update('usr_abc123', { username: 'new_alice' });

      const setCall = db.set.mock.calls[0][0];
      expect(setCall).toHaveProperty('username');
      expect(setCall).toHaveProperty('updatedAt');
      expect(setCall).not.toHaveProperty('displayName');
      expect(setCall).not.toHaveProperty('avatarUrl');
      expect(setCall).not.toHaveProperty('bio');
    });

    it('throws NotFoundException when updating a non-existent user', async () => {
      db.returning.mockResolvedValue([]);

      await expect(
        service.update('usr_nonexistent', { username: 'ghost' }),
      ).rejects.toThrow(NotFoundException);
      await expect(
        service.update('usr_nonexistent', { username: 'ghost' }),
      ).rejects.toThrow('User not found');
    });
  });
});