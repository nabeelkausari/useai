import { useMemo } from 'react';
import type { SessionSeal, Milestone } from '../lib/api';
import type { Filters } from '../store';
import { groupMilestonesBySession } from '../lib/stats';
import { FilterBar } from './FilterBar';
import { SessionGroup } from './SessionGroup';

interface MilestoneListProps {
  sessions: SessionSeal[];
  milestones: Milestone[];
  filters: Filters;
  onFilterChange: (key: keyof Filters, value: string) => void;
}

export function MilestoneList({
  sessions,
  milestones,
  filters,
  onFilterChange,
}: MilestoneListProps) {
  // Derive unique filter options from data
  const categories = useMemo(
    () => [...new Set(milestones.map((m) => m.category))].sort(),
    [milestones],
  );
  const clients = useMemo(
    () => [...new Set(milestones.map((m) => m.client))].sort(),
    [milestones],
  );
  const projects = useMemo(
    () =>
      [...new Set(milestones.map((m) => m.project).filter(Boolean) as string[])].sort(),
    [milestones],
  );

  // Apply filters
  const filtered = useMemo(() => {
    return milestones.filter((m) => {
      if (filters.category !== 'all' && m.category !== filters.category)
        return false;
      if (filters.client !== 'all' && m.client !== filters.client) return false;
      if (filters.project !== 'all' && (m.project ?? '') !== filters.project)
        return false;
      return true;
    });
  }, [milestones, filters]);

  // Group by session
  const groups = useMemo(
    () => groupMilestonesBySession(filtered, sessions),
    [filtered, sessions],
  );

  return (
    <div className="bg-bg-surface-1 border border-border rounded-lg mb-4 overflow-hidden">
      <div className="px-5 pt-5 pb-3">
        <h2 className="text-xs text-text-muted uppercase tracking-wider font-semibold mb-4">
          Milestones
        </h2>
        <FilterBar
          filters={filters}
          onFilterChange={onFilterChange}
          categories={categories}
          clients={clients}
          projects={projects}
        />
      </div>

      {groups.length === 0 ? (
        <div className="text-center text-text-muted py-8 text-sm">
          No milestones recorded yet
        </div>
      ) : (
        <div>
          {groups.map((g, i) => (
            <SessionGroup
              key={g.session.session_id}
              session={g.session}
              milestones={g.milestones}
              defaultExpanded={i === 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
