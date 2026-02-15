import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { getStats } from './stats.service';
import type { AggregatedStats } from './stats.service';

vi.mock('@useai/shared/utils', () => ({
  readJson: vi.fn(),
}));

vi.mock('@useai/shared/constants', () => ({
  SESSIONS_FILE: '/mock/sessions.json',
}));

import { readJson } from '@useai/shared/utils';

const mockedReadJson = vi.mocked(readJson);

function makeSession(overrides: {
  duration_seconds?: number;
  client?: string;
  languages?: string[];
  task_type?: string;
  started_at?: string;
} = {}) {
  return {
    duration_seconds: overrides.duration_seconds ?? 3600,
    client: overrides.client ?? 'claude',
    languages: overrides.languages ?? ['typescript'],
    task_type: overrides.task_type ?? 'feature',
    started_at: overrides.started_at ?? '2026-02-15T10:00:00Z',
  };
}

describe('getStats', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns zeroed stats when there are no sessions', () => {
    mockedReadJson.mockReturnValue([]);

    const stats = getStats();

    expect(stats.totalHours).toBe(0);
    expect(stats.totalSessions).toBe(0);
    expect(stats.byClient).toEqual({});
    expect(stats.byLanguage).toEqual({});
    expect(stats.byTaskType).toEqual({});
    expect(stats.currentStreak).toBe(0);
  });

  it('calculates totalHours by converting seconds to hours', () => {
    mockedReadJson.mockReturnValue([
      makeSession({ duration_seconds: 7200 }), // 2 hours
      makeSession({ duration_seconds: 1800 }), // 0.5 hours
    ]);

    const stats = getStats();

    expect(stats.totalHours).toBe(2.5);
  });

  it('counts totalSessions correctly', () => {
    mockedReadJson.mockReturnValue([
      makeSession(),
      makeSession(),
      makeSession(),
    ]);

    const stats = getStats();

    expect(stats.totalSessions).toBe(3);
  });

  it('aggregates duration by client', () => {
    mockedReadJson.mockReturnValue([
      makeSession({ client: 'claude', duration_seconds: 3600 }),
      makeSession({ client: 'cursor', duration_seconds: 1800 }),
      makeSession({ client: 'claude', duration_seconds: 900 }),
    ]);

    const stats = getStats();

    expect(stats.byClient).toEqual({
      claude: 4500,
      cursor: 1800,
    });
  });

  it('aggregates duration by language, distributing full duration to each language in a session', () => {
    mockedReadJson.mockReturnValue([
      makeSession({ languages: ['typescript', 'python'], duration_seconds: 3600 }),
      makeSession({ languages: ['typescript'], duration_seconds: 1800 }),
      makeSession({ languages: ['rust'], duration_seconds: 900 }),
    ]);

    const stats = getStats();

    expect(stats.byLanguage).toEqual({
      typescript: 5400,
      python: 3600,
      rust: 900,
    });
  });

  it('aggregates duration by task type', () => {
    mockedReadJson.mockReturnValue([
      makeSession({ task_type: 'feature', duration_seconds: 3600 }),
      makeSession({ task_type: 'bugfix', duration_seconds: 1800 }),
      makeSession({ task_type: 'feature', duration_seconds: 900 }),
      makeSession({ task_type: 'refactor', duration_seconds: 2700 }),
    ]);

    const stats = getStats();

    expect(stats.byTaskType).toEqual({
      feature: 4500,
      bugfix: 1800,
      refactor: 2700,
    });
  });

  it('handles a session with an empty languages array', () => {
    mockedReadJson.mockReturnValue([
      makeSession({ languages: [], duration_seconds: 3600 }),
    ]);

    const stats = getStats();

    expect(stats.totalHours).toBe(1);
    expect(stats.totalSessions).toBe(1);
    expect(stats.byLanguage).toEqual({});
  });

  it('returns a complete AggregatedStats object with all fields', () => {
    mockedReadJson.mockReturnValue([
      makeSession({
        client: 'claude',
        languages: ['typescript'],
        task_type: 'feature',
        duration_seconds: 7200,
        started_at: '2026-02-15T08:00:00Z',
      }),
    ]);

    const stats: AggregatedStats = getStats();

    expect(stats).toEqual({
      totalHours: 2,
      totalSessions: 1,
      byClient: { claude: 7200 },
      byLanguage: { typescript: 7200 },
      byTaskType: { feature: 7200 },
      currentStreak: 1,
    });
  });
});

describe('calculateStreak (via getStats)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('returns 0 when there are no sessions', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(0);
  });

  it('returns 1 when the only session is from today', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-15T09:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(1);
  });

  it('returns 1 when the only session is from yesterday', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-14T09:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(1);
  });

  it('returns 0 when the most recent session is older than yesterday', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-13T09:00:00Z' }),
      makeSession({ started_at: '2026-02-12T09:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(0);
  });

  it('counts consecutive days as a streak starting from today', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-15T10:00:00Z' }),
      makeSession({ started_at: '2026-02-14T10:00:00Z' }),
      makeSession({ started_at: '2026-02-13T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(3);
  });

  it('counts consecutive days as a streak starting from yesterday', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-14T10:00:00Z' }),
      makeSession({ started_at: '2026-02-13T10:00:00Z' }),
      makeSession({ started_at: '2026-02-12T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(3);
  });

  it('breaks the streak at a gap in consecutive days', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-15T10:00:00Z' }),
      makeSession({ started_at: '2026-02-14T10:00:00Z' }),
      // gap: 2026-02-13 is missing
      makeSession({ started_at: '2026-02-12T10:00:00Z' }),
      makeSession({ started_at: '2026-02-11T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(2);
  });

  it('deduplicates multiple sessions on the same day', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-15T08:00:00Z' }),
      makeSession({ started_at: '2026-02-15T14:00:00Z' }),
      makeSession({ started_at: '2026-02-14T09:00:00Z' }),
      makeSession({ started_at: '2026-02-14T17:00:00Z' }),
      makeSession({ started_at: '2026-02-13T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(3);
  });

  it('handles sessions in non-chronological order', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-13T10:00:00Z' }),
      makeSession({ started_at: '2026-02-15T10:00:00Z' }),
      makeSession({ started_at: '2026-02-14T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(3);
  });

  it('returns a long streak for many consecutive days', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    const sessions = [];
    for (let i = 0; i < 30; i++) {
      const date = new Date('2026-02-15T10:00:00Z');
      date.setDate(date.getDate() - i);
      sessions.push(makeSession({ started_at: date.toISOString() }));
    }
    mockedReadJson.mockReturnValue(sessions);

    const stats = getStats();

    expect(stats.currentStreak).toBe(30);
  });

  it('returns 1 when there is a single day with no consecutive days before it', () => {
    vi.setSystemTime(new Date('2026-02-15T12:00:00Z'));
    mockedReadJson.mockReturnValue([
      makeSession({ started_at: '2026-02-15T10:00:00Z' }),
      // gap
      makeSession({ started_at: '2026-02-10T10:00:00Z' }),
    ]);

    const stats = getStats();

    expect(stats.currentStreak).toBe(1);
  });
});