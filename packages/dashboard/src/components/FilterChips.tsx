import type { SessionSeal } from '../lib/api';
import type { Filters } from '../store';
import { useMemo } from 'react';
import { TOOL_DISPLAY_NAMES } from '../lib/constants';

interface FilterChipsProps {
  sessions: SessionSeal[];
  filters: Filters;
  onFilterChange: (key: keyof Filters, value: string) => void;
}

function Chip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`text-[11px] font-mono px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
        active
          ? 'bg-accent/10 border border-accent/30 text-accent'
          : 'bg-transparent border border-border/30 text-text-muted hover:text-text-secondary hover:border-border/50'
      }`}
    >
      {label}
    </button>
  );
}

function Sep() {
  return <span className="text-text-muted/20 mx-0.5">|</span>;
}

export function FilterChips({ sessions, filters, onFilterChange }: FilterChipsProps) {
  const clients = useMemo(
    () => [...new Set(sessions.map((s) => s.client))].sort(),
    [sessions],
  );
  const languages = useMemo(
    () => [...new Set(sessions.flatMap((s) => s.languages))].sort(),
    [sessions],
  );
  const projects = useMemo(
    () => [...new Set(sessions.map((s) => s.project).filter(Boolean) as string[])].sort(),
    [sessions],
  );

  const hasFilters = clients.length > 0 || languages.length > 0 || projects.length > 0;
  if (!hasFilters) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5 mb-4 px-1">
      <Chip label="All" active={filters.client === 'all' && filters.language === 'all' && filters.project === 'all'} onClick={() => { onFilterChange('client', 'all'); onFilterChange('language', 'all'); onFilterChange('project', 'all'); }} />

      {clients.length > 0 && (
        <>
          <Sep />
          {clients.map((c) => (
            <Chip
              key={c}
              label={TOOL_DISPLAY_NAMES[c] ?? c}
              active={filters.client === c}
              onClick={() => onFilterChange('client', filters.client === c ? 'all' : c)}
            />
          ))}
        </>
      )}

      {languages.length > 0 && (
        <>
          <Sep />
          {languages.map((l) => (
            <Chip
              key={l}
              label={l}
              active={filters.language === l}
              onClick={() => onFilterChange('language', filters.language === l ? 'all' : l)}
            />
          ))}
        </>
      )}

      {projects.length > 0 && (
        <>
          <Sep />
          {projects.map((p) => (
            <Chip
              key={p}
              label={p}
              active={filters.project === p}
              onClick={() => onFilterChange('project', filters.project === p ? 'all' : p)}
            />
          ))}
        </>
      )}
    </div>
  );
}
