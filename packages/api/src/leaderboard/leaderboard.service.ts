import { Injectable, Inject, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { eq, and, sql, desc } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';

@Injectable()
export class LeaderboardService {
  private readonly logger = new Logger(LeaderboardService.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async getLeaderboard(dimension: string, scope: string, limit: number) {
    const entries = await this.db
      .select({
        rank: schema.leaderboard.rank,
        userId: schema.leaderboard.userId,
        score: schema.leaderboard.score,
        dimension: schema.leaderboard.dimension,
        scope: schema.leaderboard.scope,
        username: schema.users.username,
        displayName: schema.users.displayName,
        avatarUrl: schema.users.avatarUrl,
      })
      .from(schema.leaderboard)
      .innerJoin(schema.users, eq(schema.leaderboard.userId, schema.users.id))
      .where(
        and(
          eq(schema.leaderboard.dimension, dimension),
          eq(schema.leaderboard.scope, scope),
        ),
      )
      .orderBy(schema.leaderboard.rank)
      .limit(limit);

    return entries.map((e) => ({
      rank: e.rank,
      user_id: e.userId,
      username: e.username,
      display_name: e.displayName,
      avatar_url: e.avatarUrl,
      score: e.score,
      dimension: e.dimension,
      scope: e.scope,
    }));
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async recomputeLeaderboard() {
    this.logger.log('Recomputing leaderboard...');

    // Compute hours dimension for global scope
    const userHours = await this.db
      .select({
        userId: schema.dailySyncs.userId,
        totalSeconds: sql<number>`SUM(${schema.dailySyncs.totalSeconds})`,
      })
      .from(schema.dailySyncs)
      .groupBy(schema.dailySyncs.userId)
      .orderBy(desc(sql`SUM(${schema.dailySyncs.totalSeconds})`));

    // Delete old rankings for this dimension/scope
    await this.db
      .delete(schema.leaderboard)
      .where(
        and(
          eq(schema.leaderboard.dimension, 'hours'),
          eq(schema.leaderboard.scope, 'global'),
        ),
      );

    // Insert new rankings
    for (let i = 0; i < userHours.length; i++) {
      const entry = userHours[i]!;
      await this.db.insert(schema.leaderboard).values({
        userId: entry.userId,
        dimension: 'hours',
        scope: 'global',
        rank: i + 1,
        score: Math.round((entry.totalSeconds / 3600) * 10) / 10,
      });
    }

    // Compute streak dimension
    const userStreaks = await this.db
      .select()
      .from(schema.streaks)
      .orderBy(desc(schema.streaks.currentStreak));

    await this.db
      .delete(schema.leaderboard)
      .where(
        and(
          eq(schema.leaderboard.dimension, 'streak'),
          eq(schema.leaderboard.scope, 'global'),
        ),
      );

    for (let i = 0; i < userStreaks.length; i++) {
      const entry = userStreaks[i]!;
      await this.db.insert(schema.leaderboard).values({
        userId: entry.userId,
        dimension: 'streak',
        scope: 'global',
        rank: i + 1,
        score: entry.currentStreak,
      });
    }

    this.logger.log('Leaderboard recomputed');
  }
}
