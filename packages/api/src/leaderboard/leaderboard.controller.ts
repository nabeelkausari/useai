import { Controller, Get, Query } from '@nestjs/common';
import { LeaderboardService } from './leaderboard.service';

@Controller('api/leaderboard')
export class LeaderboardController {
  constructor(private readonly leaderboardService: LeaderboardService) {}

  @Get()
  async getLeaderboard(
    @Query('dimension') dimension?: string,
    @Query('scope') scope?: string,
    @Query('limit') limit?: string,
  ) {
    return this.leaderboardService.getLeaderboard(
      dimension || 'hours',
      scope || 'global',
      parseInt(limit || '50', 10),
    );
  }
}
