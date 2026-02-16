import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { eq, and } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import { KeysService } from '../keys/keys.service';
import * as schema from '../database/schema';

interface SyncPayload {
  date: string;
  total_seconds: number;
  clients: Record<string, number>;
  task_types: Record<string, number>;
  languages: Record<string, number>;
  sessions: SessionSeal[];
  sync_signature: string;
}

interface SessionSeal {
  session_id: string;
  client: string;
  task_type: string;
  languages: string[];
  files_touched: number;
  project?: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  heartbeat_count: number;
  record_count: number;
  chain_start_hash: string;
  chain_end_hash: string;
  seal_signature: string;
}

@Injectable()
export class SyncService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly keysService: KeysService,
  ) {}

  async processSync(userId: string, payload: Record<string, unknown>) {
    const data = payload as unknown as SyncPayload;
    if (!data.date || data.total_seconds === undefined) {
      throw new BadRequestException('Invalid sync payload');
    }

    // Determine verification tier
    const publicKey = await this.keysService.getPublicKey(userId);
    const verificationTier = publicKey ? 'verified' : 'unverified';

    // Upsert daily sync
    const existing = await this.db
      .select()
      .from(schema.dailySyncs)
      .where(and(eq(schema.dailySyncs.userId, userId), eq(schema.dailySyncs.date, data.date)))
      .limit(1);

    if (existing.length > 0) {
      await this.db
        .update(schema.dailySyncs)
        .set({
          totalSeconds: data.total_seconds,
          clients: data.clients,
          taskTypes: data.task_types,
          languages: data.languages,
          verificationTier,
          sealSignatures: data.sessions.map((s) => s.seal_signature),
          syncSignature: data.sync_signature,
          updatedAt: new Date(),
        })
        .where(eq(schema.dailySyncs.id, existing[0]!.id));
    } else {
      await this.db.insert(schema.dailySyncs).values({
        userId,
        date: data.date,
        totalSeconds: data.total_seconds,
        clients: data.clients,
        taskTypes: data.task_types,
        languages: data.languages,
        verificationTier,
        sealSignatures: data.sessions.map((s) => s.seal_signature),
        syncSignature: data.sync_signature,
      });
    }

    // Upsert sessions (dedup by session_id)
    let sessionsInserted = 0;
    for (const session of data.sessions) {
      const existingSession = await this.db
        .select()
        .from(schema.sessions)
        .where(eq(schema.sessions.sessionId, session.session_id))
        .limit(1);

      if (existingSession.length === 0) {
        await this.db.insert(schema.sessions).values({
          userId,
          sessionId: session.session_id,
          client: session.client,
          taskType: session.task_type,
          languages: session.languages,
          filesTouched: session.files_touched,
          project: session.project,
          startedAt: session.started_at,
          endedAt: session.ended_at,
          durationSeconds: session.duration_seconds,
          heartbeatCount: session.heartbeat_count,
          recordCount: session.record_count,
          chainStartHash: session.chain_start_hash,
          chainEndHash: session.chain_end_hash,
          sealSignature: session.seal_signature,
          verificationTier,
        });
        sessionsInserted++;
      }
    }

    // Update streaks
    await this.updateStreak(userId, data.date);

    return {
      synced: true,
      date: data.date,
      sessions_inserted: sessionsInserted,
      verification_tier: verificationTier,
    };
  }

  private async updateStreak(userId: string, date: string) {
    const [existing] = await this.db
      .select()
      .from(schema.streaks)
      .where(eq(schema.streaks.userId, userId))
      .limit(1);

    if (!existing) {
      await this.db.insert(schema.streaks).values({
        userId,
        currentStreak: 1,
        longestStreak: 1,
        lastActiveDate: date,
      });
      return;
    }

    const lastDate = existing.lastActiveDate;
    if (lastDate === date) return; // Already counted today

    const yesterday = new Date(date);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().slice(0, 10);

    let newStreak: number;
    if (lastDate === yesterdayStr) {
      newStreak = existing.currentStreak + 1;
    } else {
      newStreak = 1;
    }

    const newLongest = Math.max(existing.longestStreak, newStreak);

    await this.db
      .update(schema.streaks)
      .set({
        currentStreak: newStreak,
        longestStreak: newLongest,
        lastActiveDate: date,
      })
      .where(eq(schema.streaks.id, existing.id));
  }
}
