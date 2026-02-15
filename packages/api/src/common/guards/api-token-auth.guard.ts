import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { createHash } from 'node:crypto';
import { DRIZZLE } from '../../database/database.provider';
import type { DrizzleDB } from '../../database/database.provider';
import * as schema from '../../database/schema';

@Injectable()
export class ApiTokenAuthGuard implements CanActivate {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers['x-api-key'] as string | undefined;
    if (!apiKey) {
      throw new UnauthorizedException('Missing X-API-Key header');
    }

    const keyHash = createHash('sha256').update(apiKey).digest('hex');
    const [key] = await this.db
      .select()
      .from(schema.apiKeys)
      .where(eq(schema.apiKeys.keyHash, keyHash))
      .limit(1);

    if (!key) {
      throw new UnauthorizedException('Invalid API key');
    }

    await this.db
      .update(schema.apiKeys)
      .set({ lastUsedAt: new Date() })
      .where(eq(schema.apiKeys.id, key.id));

    const [user] = await this.db
      .select()
      .from(schema.users)
      .where(eq(schema.users.id, key.userId))
      .limit(1);

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    request.user = { sub: user.id, email: user.email, role: user.role };
    return true;
  }
}
