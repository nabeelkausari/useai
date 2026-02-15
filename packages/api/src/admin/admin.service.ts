import {
  Injectable,
  Inject,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { eq, and, desc, sql } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async getDashboard() {
    try {
      const [userCount] = await this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.users);

      const [sessionCount] = await this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.sessions);

      const [milestoneCount] = await this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.milestones);

      const [syncCount] = await this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.dailySyncs);

      const [totalHours] = await this.db
        .select({
          hours: sql<number>`COALESCE(SUM(${schema.dailySyncs.totalSeconds}), 0) / 3600.0`,
        })
        .from(schema.dailySyncs);

      const [alertCount] = await this.db
        .select({ count: sql<number>`COUNT(*)` })
        .from(schema.alerts)
        .where(eq(schema.alerts.dismissed, false));

      return {
        users: userCount?.count ?? 0,
        sessions: sessionCount?.count ?? 0,
        milestones: milestoneCount?.count ?? 0,
        syncs: syncCount?.count ?? 0,
        total_hours: Math.round((totalHours?.hours ?? 0) * 10) / 10,
        active_alerts: alertCount?.count ?? 0,
      };
    } catch (error) {
      this.logger.error('Failed to load dashboard stats', error);
      return {
        users: 0,
        sessions: 0,
        milestones: 0,
        syncs: 0,
        total_hours: 0,
        active_alerts: 0,
      };
    }
  }

  async getUsers(limit: number, offset: number) {
    try {
      return await this.db
        .select({
          id: schema.users.id,
          email: schema.users.email,
          username: schema.users.username,
          displayName: schema.users.displayName,
          role: schema.users.role,
          createdAt: schema.users.createdAt,
        })
        .from(schema.users)
        .orderBy(desc(schema.users.createdAt))
        .limit(limit)
        .offset(offset);
    } catch (error) {
      this.logger.error('Failed to load users', error);
      return [];
    }
  }

  async getSessions(limit: number, offset: number) {
    try {
      return await this.db
        .select()
        .from(schema.sessions)
        .orderBy(desc(schema.sessions.syncedAt))
        .limit(limit)
        .offset(offset);
    } catch (error) {
      this.logger.error('Failed to load sessions', error);
      return [];
    }
  }

  async getMilestones(limit: number, offset: number, flaggedOnly: boolean) {
    try {
      if (flaggedOnly) {
        return await this.db
          .select()
          .from(schema.milestones)
          .where(eq(schema.milestones.flagged, true))
          .orderBy(desc(schema.milestones.createdAt))
          .limit(limit)
          .offset(offset);
      }

      return await this.db
        .select()
        .from(schema.milestones)
        .orderBy(desc(schema.milestones.createdAt))
        .limit(limit)
        .offset(offset);
    } catch (error) {
      this.logger.error('Failed to load milestones', error);
      return [];
    }
  }

  async flagMilestone(id: string, reason: string) {
    const [milestone] = await this.db
      .update(schema.milestones)
      .set({ flagged: true, flagReason: reason })
      .where(eq(schema.milestones.id, id))
      .returning();

    if (!milestone) throw new NotFoundException('Milestone not found');
    return milestone;
  }

  async getSyncs(limit: number, offset: number) {
    try {
      return await this.db
        .select()
        .from(schema.dailySyncs)
        .orderBy(desc(schema.dailySyncs.updatedAt))
        .limit(limit)
        .offset(offset);
    } catch (error) {
      this.logger.error('Failed to load syncs', error);
      return [];
    }
  }

  async getAnalytics() {
    try {
      // Daily active users (last 30 days)
      const dailyActive = await this.db
        .select({
          date: schema.dailySyncs.date,
          activeUsers: sql<number>`COUNT(DISTINCT ${schema.dailySyncs.userId})`,
          totalSeconds: sql<number>`SUM(${schema.dailySyncs.totalSeconds})`,
        })
        .from(schema.dailySyncs)
        .groupBy(schema.dailySyncs.date)
        .orderBy(desc(schema.dailySyncs.date))
        .limit(30);

      // Top languages
      const languageBreakdown = await this.db
        .select({
          languages: schema.dailySyncs.languages,
        })
        .from(schema.dailySyncs);

      const langTotals: Record<string, number> = {};
      for (const row of languageBreakdown) {
        const langs = row.languages as Record<string, number> | null;
        if (langs) {
          for (const [lang, seconds] of Object.entries(langs)) {
            langTotals[lang] = (langTotals[lang] || 0) + seconds;
          }
        }
      }

      return {
        daily_active: dailyActive,
        language_breakdown: langTotals,
      };
    } catch (error) {
      this.logger.error('Failed to load analytics', error);
      return {
        daily_active: [],
        language_breakdown: {},
      };
    }
  }

  async getAlerts(limit: number, includeDismissed: boolean) {
    try {
      if (includeDismissed) {
        return await this.db
          .select()
          .from(schema.alerts)
          .orderBy(desc(schema.alerts.createdAt))
          .limit(limit);
      }

      return await this.db
        .select()
        .from(schema.alerts)
        .where(eq(schema.alerts.dismissed, false))
        .orderBy(desc(schema.alerts.createdAt))
        .limit(limit);
    } catch (error) {
      this.logger.error('Failed to load alerts', error);
      return [];
    }
  }

  async getLeaderboard(dimension: string, scope: string) {
    try {
      return await this.db
        .select({
          rank: schema.leaderboard.rank,
          userId: schema.leaderboard.userId,
          score: schema.leaderboard.score,
          username: schema.users.username,
          displayName: schema.users.displayName,
        })
        .from(schema.leaderboard)
        .innerJoin(
          schema.users,
          eq(schema.leaderboard.userId, schema.users.id),
        )
        .where(
          and(
            eq(schema.leaderboard.dimension, dimension),
            eq(schema.leaderboard.scope, scope),
          ),
        )
        .orderBy(schema.leaderboard.rank);
    } catch (error) {
      this.logger.error('Failed to load leaderboard', error);
      return [];
    }
  }

  async getSystemHealth() {
    try {
      await this.db.select({ one: sql`1` }).from(schema.users).limit(1);
      return {
        status: 'healthy',
        database: 'connected',
        timestamp: new Date().toISOString(),
      };
    } catch {
      return {
        status: 'unhealthy',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      };
    }
  }
}
