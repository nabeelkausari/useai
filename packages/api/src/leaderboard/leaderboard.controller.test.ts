import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { LeaderboardController } from './leaderboard.controller';
import { LeaderboardService } from './leaderboard.service';

const mockLeaderboardData = [
  { rank: 1, userId: 'user-001', displayName: 'Alice', score: 120.5 },
  { rank: 2, userId: 'user-002', displayName: 'Bob', score: 98.3 },
  { rank: 3, userId: 'user-003', displayName: 'Charlie', score: 75.0 },
];

describe('LeaderboardController', () => {
  let app: INestApplication;
  let leaderboardService: { getLeaderboard: jest.Mock };

  beforeEach(async () => {
    leaderboardService = {
      getLeaderboard: jest.fn().mockResolvedValue(mockLeaderboardData),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [LeaderboardController],
      providers: [
        { provide: LeaderboardService, useValue: leaderboardService },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  describe('GET /api/leaderboard', () => {
    it('returns leaderboard data with default parameters when none are provided', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(200);

      expect(response.body).toEqual(mockLeaderboardData);
      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'global',
        50,
      );
    });

    it('uses "hours" as the default dimension when dimension query param is omitted', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?scope=team&limit=10')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'team',
        10,
      );
    });

    it('uses "global" as the default scope when scope query param is omitted', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=commits&limit=25')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'commits',
        'global',
        25,
      );
    });

    it('uses 50 as the default limit when limit query param is omitted', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=streaks&scope=friends')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'streaks',
        'friends',
        50,
      );
    });

    it('passes all provided query parameters to the service', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=commits&scope=team&limit=100')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'commits',
        'team',
        100,
      );
    });

    it('parses the limit query parameter as an integer', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?limit=15')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'global',
        15,
      );
    });

    it('parses a non-numeric limit as NaN and passes it through', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?limit=abc')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'global',
        NaN,
      );
    });

    it('handles limit=0 by passing 0 to the service', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?limit=0')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'global',
        0,
      );
    });

    it('treats an empty dimension parameter as missing and uses the default', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=&scope=team')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'hours',
        'team',
        50,
      );
    });

    it('treats an empty scope parameter as missing and uses the default', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard?dimension=commits&scope=')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledWith(
        'commits',
        'global',
        50,
      );
    });

    it('returns the exact response from the service without transformation', async () => {
      const customResponse = {
        entries: [{ rank: 1, userId: 'user-999', score: 500 }],
        total: 1,
        dimension: 'hours',
      };
      leaderboardService.getLeaderboard.mockResolvedValue(customResponse);

      const response = await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(200);

      expect(response.body).toEqual(customResponse);
    });

    it('returns 500 when the service throws an error', async () => {
      leaderboardService.getLeaderboard.mockRejectedValue(
        new Error('Database connection failed'),
      );

      await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(500);
    });

    it('calls the service exactly once per request', async () => {
      await request(app.getHttpServer())
        .get('/api/leaderboard')
        .expect(200);

      expect(leaderboardService.getLeaderboard).toHaveBeenCalledTimes(1);
    });
  });
});