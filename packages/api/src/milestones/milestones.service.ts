import { Injectable, Inject } from '@nestjs/common';
import { eq, desc } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';

interface MilestoneInput {
  id: string;
  title: string;
  private_title?: string;
  category: string;
  complexity: string;
  duration_minutes: number;
  languages: string[];
  client: string;
  chain_hash: string;
}

@Injectable()
export class MilestonesService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async publish(userId: string, milestones: unknown[]) {
    const items = milestones as MilestoneInput[];
    let published = 0;

    for (const m of items) {
      await this.db.insert(schema.milestones).values({
        userId,
        sessionId: m.id,
        title: m.title,
        privateTitle: m.private_title,
        category: m.category,
        complexity: m.complexity,
        durationMinutes: m.duration_minutes,
        languages: m.languages,
        client: m.client,
        chainHash: m.chain_hash,
        published: true,
        publishedAt: new Date(),
      });
      published++;
    }

    return { published };
  }

  async list(userId: string, limit: number, offset: number) {
    const items = await this.db
      .select()
      .from(schema.milestones)
      .where(eq(schema.milestones.userId, userId))
      .orderBy(desc(schema.milestones.createdAt))
      .limit(limit)
      .offset(offset);

    return items;
  }
}
