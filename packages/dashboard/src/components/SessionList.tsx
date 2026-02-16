import { useMemo } from 'react';
import type { SessionSeal, Milestone } from '../lib/api';
import type { Filters } from '../store';
import { groupSessionsWithMilestones } from '../lib/stats';
import { SessionCard } from './SessionCard';

interface SessionListProps {
  sessions: SessionSeal[];
  milestones: Milestone[];
  filters: Filters;
}

export function SessionList({ sessions, milestones, filters }: SessionListProps) {
  // Filter sessions by client, language, project
  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (filters.client !== 'all' && s.client !== filters.client) return false;
      if (filters.language !== 'all' && !s.languages.includes(filters.language)) return false;
      if (filters.project !== 'all' && (s.project ?? '') !== filters.project) return false;
      return true;
    });
  }, [sessions, filters]);

  // Filter milestones by category
  const filteredMilestones = useMemo(() => {
    if (filters.category === 'all') return milestones;
    return milestones.filter((m) => m.category === filters.category);
  }, [milestones, filters.category]);

  // Group all sessions with attached milestones
  const groups = useMemo(
    () => groupSessionsWithMilestones(filtered, filteredMilestones),
    [filtered, filteredMilestones],
  );

  if (groups.length === 0) {
    return (
      <div className="text-center text-text-muted py-8 text-sm mb-4">
        No sessions in this window
      </div>
    );
  }

  return (
    <div className="border border-border rounded-lg mb-4 overflow-hidden">
      {groups.map((g, i) => (
        <SessionCard
          key={g.session.session_id}
          session={g.session}
          milestones={g.milestones}
          defaultExpanded={i === 0 && g.milestones.length > 0}
        />
      ))}
    </div>
  );
}
