import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  unique,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  username: varchar('username', { length: 64 }).unique(),
  displayName: varchar('display_name', { length: 128 }),
  avatarUrl: text('avatar_url'),
  bio: text('bio'),
  role: varchar('role', { length: 16 }).default('user').notNull(),
  passwordHash: text('password_hash'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const apiKeys = pgTable('api_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  keyHash: varchar('key_hash', { length: 255 }).notNull(),
  name: varchar('name', { length: 128 }).notNull(),
  lastUsedAt: timestamp('last_used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const publicKeys = pgTable('public_keys', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  publicKeyPem: text('public_key_pem').notNull(),
  registeredAt: timestamp('registered_at').defaultNow().notNull(),
});

export const dailySyncs = pgTable(
  'daily_syncs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id)
      .notNull(),
    date: varchar('date', { length: 10 }).notNull(),
    totalSeconds: integer('total_seconds').notNull(),
    clients: jsonb('clients').notNull(),
    taskTypes: jsonb('task_types').notNull(),
    languages: jsonb('languages').notNull(),
    verificationTier: varchar('verification_tier', { length: 16 }).notNull(),
    sealSignatures: jsonb('seal_signatures'),
    syncSignature: text('sync_signature'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [unique('daily_syncs_user_date').on(table.userId, table.date)],
);

export const sessions = pgTable('sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  sessionId: varchar('session_id', { length: 128 }).notNull().unique(),
  client: varchar('client', { length: 64 }),
  taskType: varchar('task_type', { length: 32 }),
  languages: jsonb('languages'),
  filesTouched: integer('files_touched'),
  project: varchar('project', { length: 128 }),
  startedAt: varchar('started_at', { length: 64 }),
  endedAt: varchar('ended_at', { length: 64 }),
  durationSeconds: integer('duration_seconds'),
  heartbeatCount: integer('heartbeat_count'),
  recordCount: integer('record_count'),
  chainStartHash: text('chain_start_hash'),
  chainEndHash: text('chain_end_hash'),
  sealSignature: text('seal_signature'),
  verificationTier: varchar('verification_tier', { length: 16 }),
  syncedAt: timestamp('synced_at').defaultNow(),
});

export const milestones = pgTable('milestones', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull(),
  sessionId: varchar('session_id', { length: 128 }),
  title: varchar('title', { length: 500 }).notNull(),
  privateTitle: varchar('private_title', { length: 500 }),
  category: varchar('category', { length: 32 }).notNull(),
  complexity: varchar('complexity', { length: 16 }),
  durationMinutes: integer('duration_minutes'),
  languages: jsonb('languages'),
  client: varchar('client', { length: 64 }),
  chainHash: text('chain_hash'),
  published: boolean('published').default(false).notNull(),
  publishedAt: timestamp('published_at'),
  flagged: boolean('flagged').default(false).notNull(),
  flagReason: text('flag_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const leaderboard = pgTable(
  'leaderboard',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id)
      .notNull(),
    dimension: varchar('dimension', { length: 32 }).notNull(),
    scope: varchar('scope', { length: 64 }).notNull(),
    rank: integer('rank').notNull(),
    score: real('score').notNull(),
    computedAt: timestamp('computed_at').defaultNow().notNull(),
  },
  (table) => [unique('leaderboard_user_dim_scope').on(table.userId, table.dimension, table.scope)],
);

export const streaks = pgTable('streaks', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  currentStreak: integer('current_streak').default(0).notNull(),
  longestStreak: integer('longest_streak').default(0).notNull(),
  lastActiveDate: varchar('last_active_date', { length: 10 }),
});

export const otpCodes = pgTable('otp_codes', {
  id: uuid('id').defaultRandom().primaryKey(),
  email: varchar('email', { length: 255 }).notNull(),
  codeHash: varchar('code_hash', { length: 255 }).notNull(),
  attempts: integer('attempts').default(0).notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const alerts = pgTable('alerts', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id),
  type: varchar('type', { length: 64 }).notNull(),
  severity: varchar('severity', { length: 16 }).notNull(),
  message: text('message').notNull(),
  data: jsonb('data'),
  dismissed: boolean('dismissed').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
