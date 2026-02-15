import { Injectable, Inject, BadRequestException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '../database/database.provider';
import type { DrizzleDB } from '../database/database.provider';
import * as schema from '../database/schema';

@Injectable()
export class KeysService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async registerPublicKey(userId: string, publicKeyPem: string) {
    if (!publicKeyPem || !publicKeyPem.includes('PUBLIC KEY')) {
      throw new BadRequestException('Invalid public key format');
    }

    // Delete existing keys for user (one key per user)
    await this.db.delete(schema.publicKeys).where(eq(schema.publicKeys.userId, userId));

    const [key] = await this.db
      .insert(schema.publicKeys)
      .values({ userId, publicKeyPem })
      .returning();

    return { id: key!.id, registered_at: key!.registeredAt };
  }

  async getPublicKey(userId: string): Promise<string | null> {
    const [key] = await this.db
      .select()
      .from(schema.publicKeys)
      .where(eq(schema.publicKeys.userId, userId))
      .limit(1);

    return key?.publicKeyPem ?? null;
  }
}
