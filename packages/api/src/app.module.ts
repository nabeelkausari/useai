import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { DatabaseModule } from './database/database.module';
import { EmailModule } from './email/email.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { KeysModule } from './keys/keys.module';
import { SyncModule } from './sync/sync.module';
import { MilestonesModule } from './milestones/milestones.module';
import { ProfilesModule } from './profiles/profiles.module';
import { LeaderboardModule } from './leaderboard/leaderboard.module';
import { RenderModule } from './render/render.module';
import { QueueModule } from './queue/queue.module';
import { AdminModule } from './admin/admin.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    DatabaseModule,
    EmailModule,
    AuthModule,
    UsersModule,
    KeysModule,
    SyncModule,
    MilestonesModule,
    ProfilesModule,
    LeaderboardModule,
    RenderModule,
    QueueModule,
    AdminModule,
  ],
})
export class AppModule {}
