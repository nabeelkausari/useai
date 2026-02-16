import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { SessionSeal, Milestone } from '../lib/api';
import { TOOL_COLORS, TOOL_INITIALS, CATEGORY_COLORS } from '../lib/constants';

function formatTimeRange(startIso: string, endIso: string): string {
  const fmt = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
  };
  return `${fmt(startIso)} — ${fmt(endIso)}`;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function fmtMinutes(mins: number): string {
  if (!mins || mins <= 0) return '';
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const BADGE_CLASSES: Record<string, string> = {
  feature: 'bg-[#2a3520] text-[#4ade80]',
  bugfix: 'bg-[#3a2020] text-[#f87171]',
  refactor: 'bg-[#202a3a] text-[#a78bfa]',
  test: 'bg-[#202535] text-[#38bdf8]',
  docs: 'bg-[#2a2820] text-[#c4a854]',
  setup: 'bg-[#252520] text-[#b0a070]',
  deployment: 'bg-[#202525] text-[#70b0a0]',
};

function CategoryBadge({ category }: { category: string }) {
  const cls = BADGE_CLASSES[category] ?? 'bg-[#252525] text-[#9c9588]';
  return (
    <span className={`text-[0.7rem] px-2 py-0.5 rounded font-mono uppercase tracking-wide font-semibold ${cls}`}>
      {category}
    </span>
  );
}

interface SessionCardProps {
  session: SessionSeal;
  milestones: Milestone[];
  defaultExpanded?: boolean;
}

export function SessionCard({ session, milestones, defaultExpanded = false }: SessionCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const color = TOOL_COLORS[session.client] ?? '#9c9588';
  const initials = TOOL_INITIALS[session.client] ?? session.client.slice(0, 2).toUpperCase();
  const hasMilestones = milestones.length > 0;

  return (
    <div className="border-b border-border last:border-b-0">
      <button
        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-bg-surface-2/50 transition-colors text-left"
        onClick={() => hasMilestones && setExpanded(!expanded)}
        style={{ cursor: hasMilestones ? 'pointer' : 'default' }}
      >
        {/* Client avatar */}
        <span
          className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold font-mono flex-shrink-0"
          style={{ backgroundColor: `${color}15`, color }}
        >
          {initials}
        </span>

        {/* Time range */}
        <span className="text-xs font-mono text-text-secondary whitespace-nowrap flex-shrink-0">
          {formatTimeRange(session.started_at, session.ended_at)}
        </span>

        {/* Duration */}
        <span className="text-xs font-mono text-text-muted flex-shrink-0">
          {formatDuration(session.duration_seconds)}
        </span>

        {/* Tags */}
        <div className="flex items-center gap-1.5 flex-1 min-w-0 overflow-hidden">
          {session.project && (
            <span className="text-[0.68rem] px-1.5 py-0.5 rounded bg-bg-surface-2 text-accent-dim font-mono flex-shrink-0">
              {session.project}
            </span>
          )}
          {session.languages.length > 0 && (
            <span className="text-[0.68rem] text-text-muted font-mono truncate">
              {session.languages.join(', ')}
            </span>
          )}
        </div>

        {/* Milestones count + chevron */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {hasMilestones && (
            <span className="text-xs font-mono text-text-muted">
              {milestones.length} milestone{milestones.length !== 1 ? 's' : ''}
            </span>
          )}
          {hasMilestones ? (
            expanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-text-muted" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
            )
          ) : (
            <span className="w-3.5" />
          )}
        </div>
      </button>

      {/* Expanded milestones */}
      {expanded && hasMilestones && (
        <div className="pl-12 pr-3 pb-2">
          {milestones.map((m) => {
            const hasPrivate = !!m.private_title;
            const displayTitle = hasPrivate ? m.private_title : m.title;
            const dur = fmtMinutes(m.duration_minutes);

            return (
              <div
                key={m.id}
                className="flex items-start gap-3 py-1.5 border-t border-border/50"
              >
                <div
                  className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                  style={{ backgroundColor: CATEGORY_COLORS[m.category] ?? '#9c9588' }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {hasPrivate && (
                      <svg className="w-3 h-3 text-accent-dim opacity-70 flex-shrink-0" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M4 7V5a4 4 0 118 0v2h1a1 1 0 011 1v6a1 1 0 01-1 1H3a1 1 0 01-1-1V8a1 1 0 011-1h1zm2-2v2h4V5a2 2 0 10-4 0z" />
                      </svg>
                    )}
                    <span className="text-sm text-text-primary truncate">{displayTitle}</span>
                  </div>
                  {hasPrivate && (
                    <div className="flex items-center gap-1 mt-0.5 text-xs text-text-muted">
                      <svg className="w-2.5 h-2.5 opacity-50" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M8 0a8 8 0 100 16A8 8 0 008 0zm5.3 5H11a13 13 0 00-1-3.2A6 6 0 0113.3 5zM8 1.5c.7.9 1.2 2.1 1.5 3.5h-3C6.8 3.6 7.3 2.4 8 1.5z" />
                      </svg>
                      {m.title}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <CategoryBadge category={m.category} />
                  {m.complexity && (
                    <span className="text-[0.7rem] text-text-muted font-mono">{m.complexity}</span>
                  )}
                  {dur && (
                    <span className="text-[0.7rem] text-text-muted font-mono whitespace-nowrap">{dur}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
