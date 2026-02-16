import type { SessionSeal, Milestone } from './api';

export interface ComputedStats {
  totalHours: number;
  totalSessions: number;
  currentStreak: number;
  filesTouched: number;
  byClient: Record<string, number>;
  byLanguage: Record<string, number>;
  byTaskType: Record<string, number>;
  byProject: Record<string, number>;
}

export function computeStats(sessions: SessionSeal[]): ComputedStats {
  let totalSeconds = 0;
  let filesTouched = 0;
  const byClient: Record<string, number> = {};
  const byLanguage: Record<string, number> = {};
  const byTaskType: Record<string, number> = {};
  const byProject: Record<string, number> = {};

  for (const s of sessions) {
    totalSeconds += s.duration_seconds;
    filesTouched += s.files_touched;

    byClient[s.client] = (byClient[s.client] ?? 0) + s.duration_seconds;

    for (const lang of s.languages) {
      byLanguage[lang] = (byLanguage[lang] ?? 0) + s.duration_seconds;
    }

    byTaskType[s.task_type] = (byTaskType[s.task_type] ?? 0) + s.duration_seconds;

    if (s.project) {
      byProject[s.project] = (byProject[s.project] ?? 0) + s.duration_seconds;
    }
  }

  return {
    totalHours: totalSeconds / 3600,
    totalSessions: sessions.length,
    currentStreak: calculateStreak(sessions),
    filesTouched,
    byClient,
    byLanguage,
    byTaskType,
    byProject,
  };
}

function calculateStreak(sessions: SessionSeal[]): number {
  if (sessions.length === 0) return 0;

  const days = new Set<string>();
  for (const s of sessions) {
    days.add(s.started_at.slice(0, 10));
  }

  const sorted = [...days].sort().reverse();
  if (sorted.length === 0) return 0;

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  if (sorted[0] !== today && sorted[0] !== yesterday) return 0;

  let streak = 1;
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(sorted[i - 1]!);
    const curr = new Date(sorted[i]!);
    const diffDays = (prev.getTime() - curr.getTime()) / 86400000;
    if (diffDays === 1) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

/** Filter sessions that overlap with a time window */
export function filterSessionsByWindow(
  sessions: SessionSeal[],
  start: number,
  end: number,
): SessionSeal[] {
  return sessions.filter((s) => {
    const sStart = new Date(s.started_at).getTime();
    const sEnd = new Date(s.ended_at).getTime();
    return sStart <= end && sEnd >= start;
  });
}

/** Filter milestones by time window */
export function filterMilestonesByWindow(
  milestones: Milestone[],
  start: number,
  end: number,
): Milestone[] {
  return milestones.filter((m) => {
    const t = new Date(m.created_at).getTime();
    return t >= start && t <= end;
  });
}

export interface SessionGroup {
  session: SessionSeal;
  milestones: Milestone[];
}

/** Group milestones by their session_id, ordered by most recent session first */
export function groupMilestonesBySession(
  milestones: Milestone[],
  sessions: SessionSeal[],
): SessionGroup[] {
  const sessionMap = new Map<string, SessionSeal>();
  for (const s of sessions) {
    sessionMap.set(s.session_id, s);
  }

  const groups = new Map<string, Milestone[]>();
  for (const m of milestones) {
    const existing = groups.get(m.session_id);
    if (existing) {
      existing.push(m);
    } else {
      groups.set(m.session_id, [m]);
    }
  }

  const result: SessionGroup[] = [];
  for (const [sessionId, mils] of groups) {
    const session = sessionMap.get(sessionId);
    if (session) {
      result.push({ session, milestones: mils });
    }
  }

  // Sort by session start time, most recent first
  result.sort((a, b) => new Date(b.session.started_at).getTime() - new Date(a.session.started_at).getTime());

  return result;
}

/** Get daily hours for last N days */
export function getDailyActivity(sessions: SessionSeal[], days: number): { date: string; hours: number }[] {
  const now = new Date();
  const result: { date: string; hours: number }[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);

    let seconds = 0;
    for (const s of sessions) {
      const sDate = s.started_at.slice(0, 10);
      if (sDate === dateStr) {
        seconds += s.duration_seconds;
      }
    }

    result.push({ date: dateStr, hours: seconds / 3600 });
  }

  return result;
}
