import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { SessionSeal, Milestone } from '../lib/api';
import { TOOL_DISPLAY_NAMES } from '../lib/constants';
import { CATEGORY_COLORS } from '../lib/constants';

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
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
    <span
      className={`text-[0.7rem] px-2 py-0.5 rounded font-mono uppercase tracking-wide font-semibold ${cls}`}
    >
      {category}
    </span>
  );
}

interface SessionGroupProps {
  session: SessionSeal;
  milestones: Milestone[];
  defaultExpanded?: boolean;
}

export function SessionGroup({
  session,
  milestones,
  defaultExpanded = false,
}: SessionGroupProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const clientName =
    TOOL_DISPLAY_NAMES[session.client] ?? session.client;

  return (
    <div className="border-b border-border last:border-b-0">
      {/* Session header */}
      <button
        className="w-full flex items-center gap-3 px-3 py-3 hover:bg-bg-surface-2/50 transition-colors text-left"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? (
          <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
        ) : (
          <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
        )}

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-medium text-text-primary">
              {clientName}
            </span>
            <span className="text-xs font-mono text-text-muted">
              {session.task_type}
            </span>
            {session.project && (
              <span className="text-[0.68rem] px-1.5 py-0.5 rounded bg-bg-surface-2 text-accent-dim font-mono">
                {session.project}
              </span>
            )}
            {session.languages.length > 0 && (
              <span className="text-xs text-text-muted font-mono">
                {session.languages.join(', ')}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <span className="text-xs font-mono text-text-muted">
            {milestones.length} milestone{milestones.length !== 1 ? 's' : ''}
          </span>
          <span className="text-xs font-mono text-text-muted">
            {formatDuration(session.duration_seconds)}
          </span>
          <span className="text-xs font-mono text-text-muted">
            {formatDate(session.started_at)}
          </span>
        </div>
      </button>

      {/* Milestones */}
      {expanded && (
        <div className="pl-10 pr-3 pb-2">
          {milestones.map((m) => {
            const hasPrivate = !!m.private_title;
            const displayTitle = hasPrivate ? m.private_title : m.title;
            const dur = fmtMinutes(m.duration_minutes);

            return (
              <div
                key={m.id}
                className="flex items-start gap-3 py-2 border-t border-border/50"
              >
                <div
                  className="w-2 h-2 rounded-full mt-1.5 flex-shrink-0"
                  style={{
                    backgroundColor:
                      CATEGORY_COLORS[m.category] ?? '#9c9588',
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {hasPrivate && (
                      <svg
                        className="w-3 h-3 text-accent-dim opacity-70 flex-shrink-0"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                      >
                        <path d="M4 7V5a4 4 0 118 0v2h1a1 1 0 011 1v6a1 1 0 01-1 1H3a1 1 0 01-1-1V8a1 1 0 011-1h1zm2-2v2h4V5a2 2 0 10-4 0z" />
                      </svg>
                    )}
                    <span className="text-sm text-text-primary truncate">
                      {displayTitle}
                    </span>
                    {m.project && (
                      <span className="text-[0.68rem] px-1.5 py-0.5 rounded bg-bg-surface-2 text-accent-dim font-mono flex-shrink-0">
                        {m.project}
                      </span>
                    )}
                  </div>
                  {hasPrivate && (
                    <div className="flex items-center gap-1 mt-0.5 text-xs text-text-muted">
                      <svg
                        className="w-2.5 h-2.5 opacity-50"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                      >
                        <path d="M8 0a8 8 0 100 16A8 8 0 008 0zm5.3 5H11a13 13 0 00-1-3.2A6 6 0 0113.3 5zM8 1.5c.7.9 1.2 2.1 1.5 3.5h-3C6.8 3.6 7.3 2.4 8 1.5zM1.5 9a6 6 0 010-2h2.6a14 14 0 000 2H1.5zM2.7 11H5a13 13 0 001 3.2A6 6 0 012.7 11zM5 11h6a11 11 0 01-1.5 3.5c-.3.4-.7.7-1.1.9a6 6 0 01-1.9-1c-.4-.5-.7-1-.9-1.5-.2-.5-.4-1.2-.6-1.9zm6.9 0h2.4a6 6 0 01-3.3 3.2c.5-.9.8-2 1-3.2zm2.6-2h-2.6a14 14 0 000-2h2.6a6 6 0 010 2zM5.1 7a12 12 0 000 2H11a12 12 0 000-2H5.1zM6 1.8A6 6 0 012.7 5H5a13 13 0 011-3.2z" />
                      </svg>
                      {m.title}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <CategoryBadge category={m.category} />
                  {m.complexity && (
                    <span className="text-[0.7rem] text-text-muted font-mono">
                      {m.complexity}
                    </span>
                  )}
                  {dur && (
                    <span className="text-[0.7rem] text-text-muted font-mono whitespace-nowrap">
                      {dur}
                    </span>
                  )}
                  <span className="text-[0.72rem] text-text-muted font-mono whitespace-nowrap">
                    {formatDate(m.created_at)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
