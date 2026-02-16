import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { eq, sql, desc } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';

@Injectable()
export class ProfilesService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async getPublicProfile(username: string) {
    const [user] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.username, username))
      .limit(1);

    if (!user) throw new NotFoundException('User not found');

    // Aggregate total hours from daily syncs
    const [totals] = await this.db
      .select({
        totalSeconds: sql<number>`COALESCE(SUM(${schema.dailySyncs.totalSeconds}), 0)`,
      })
      .from(schema.dailySyncs)
      .where(eq(schema.dailySyncs.userId, user.id));

    // Get streak
    const [streak] = await this.db
      .select()
      .from(schema.streaks)
      .where(eq(schema.streaks.userId, user.id))
      .limit(1);

    // Compute verification rate
    const syncRecords = await this.db
      .select()
      .from(schema.dailySyncs)
      .where(eq(schema.dailySyncs.userId, user.id));

    const verified = syncRecords.filter((r) => r.verificationTier === 'verified').length;
    const verificationRate = syncRecords.length > 0 ? verified / syncRecords.length : 0;

    // Fetch recent public milestones (public title only, no private_title)
    const recentMilestones = await this.db
      .select({
        title: schema.milestones.title,
        category: schema.milestones.category,
        complexity: schema.milestones.complexity,
        createdAt: schema.milestones.createdAt,
      })
      .from(schema.milestones)
      .where(eq(schema.milestones.userId, user.id))
      .orderBy(desc(schema.milestones.createdAt))
      .limit(20);

    return {
      username: user.username,
      display_name: user.displayName,
      avatar_url: user.avatarUrl,
      bio: user.bio,
      total_hours: Math.round(((totals?.totalSeconds ?? 0) / 3600) * 10) / 10,
      current_streak: streak?.currentStreak ?? 0,
      longest_streak: streak?.longestStreak ?? 0,
      top_tools: [],
      top_languages: [],
      verification_rate: Math.round(verificationRate * 100) / 100,
      member_since: user.createdAt.toISOString(),
      milestones: recentMilestones,
    };
  }
}
