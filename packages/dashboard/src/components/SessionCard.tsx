import { useState } from 'react';
import { ChevronDown, Clock, Lock, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { SessionSeal, Milestone } from '../lib/api';
import { TOOL_COLORS, TOOL_INITIALS, CATEGORY_COLORS, TOOL_DISPLAY_NAMES } from '../lib/constants';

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
  feature: 'bg-success/10 text-success border-success/20',
  bugfix: 'bg-error/10 text-error border-error/20',
  refactor: 'bg-purple/10 text-purple border-purple/20',
  test: 'bg-blue/10 text-blue border-blue/20',
  docs: 'bg-accent/10 text-accent border-accent/20',
  setup: 'bg-text-muted/10 text-text-muted border-text-muted/20',
  deployment: 'bg-emerald/10 text-emerald border-emerald/20',
};

function CategoryBadge({ category }: { category: string }) {
  const cls = BADGE_CLASSES[category] ?? 'bg-bg-surface-2 text-text-secondary border-border';
  return (
    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium uppercase tracking-wider ${cls}`}>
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
  const color = TOOL_COLORS[session.client] ?? '#91919a';
  const initials = TOOL_INITIALS[session.client] ?? session.client.slice(0, 2).toUpperCase();
  const hasMilestones = milestones.length > 0;

  // Determine display title — priority: session title > project > milestone > fallback
  const UNTITLED_PROJECTS = ['untitled', 'mcp', 'unknown', 'default', 'none', 'null', 'undefined'];
  const rawProject = session.project?.trim() || '';
  const isUntitled = !rawProject || UNTITLED_PROJECTS.includes(rawProject.toLowerCase());

  const firstMilestone = milestones[0];
  let displayTitle = rawProject || 'Untitled Session';
  let isPrivateTitle = false;

  // 1. Session-level title (from useai_start) takes priority
  if (session.private_title) {
    displayTitle = session.private_title;
    isPrivateTitle = true;
  } else if (session.title) {
    displayTitle = session.title;
  } else if (isUntitled && firstMilestone) {
    // 2. Fall back to first milestone title
    displayTitle = firstMilestone.private_title || firstMilestone.title;
    isPrivateTitle = !!firstMilestone.private_title;
  } else if (isUntitled && !firstMilestone) {
    // 3. Last resort: Client + Task Type (e.g. "Claude Code Coding")
    const clientName = TOOL_DISPLAY_NAMES[session.client] ?? session.client;
    const taskType = session.task_type.charAt(0).toUpperCase() + session.task_type.slice(1);
    displayTitle = `${clientName} ${taskType}`;
  }

  return (
    <div className={`mb-1.5 rounded-lg border transition-all duration-200 ${
      expanded ? 'bg-bg-surface-1 border-border-accent' : 'bg-bg-surface-1/30 border-border hover:border-border-accent/50'
    }`}>
      <button
        className="w-full flex items-center gap-3 px-3 py-2 text-left"
        onClick={() => hasMilestones && setExpanded(!expanded)}
        style={{ cursor: hasMilestones ? 'pointer' : 'default' }}
      >
        {/* Client avatar - Slightly larger than previous compact version */}
        <div
          className="w-8 h-8 rounded-md flex items-center justify-center text-[11px] font-bold font-mono flex-shrink-0"
          style={{ backgroundColor: `${color}15`, color, border: `1px solid ${color}20` }}
        >
          {initials}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {isPrivateTitle && (
              <Lock className="w-3 h-3 text-accent-dim flex-shrink-0" />
            )}
            <span className="text-sm font-bold truncate text-text-primary">
              {displayTitle}
            </span>
            <span className="text-[10px] text-text-muted font-mono bg-bg-surface-2 px-1.5 rounded uppercase tracking-tighter">
              {session.client}
            </span>
            {session.evaluation && (
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                session.evaluation.task_outcome === 'completed'
                  ? 'bg-success/10 text-success border-success/20'
                  : session.evaluation.task_outcome === 'partial'
                  ? 'bg-accent/10 text-accent border-accent/20'
                  : 'bg-error/10 text-error border-error/20'
              }`}>
                {session.evaluation.task_outcome === 'completed' ? '✓' : session.evaluation.task_outcome === 'partial' ? '~' : '✗'}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-3 text-xs text-text-muted font-medium mt-0.5">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 opacity-70" />
              {formatDuration(session.duration_seconds)}
            </span>
            {session.duration_seconds >= 900 && (() => {
              const expected = Math.floor(session.duration_seconds / 900);
              const focus = expected > 0 ? Math.min(session.heartbeat_count / expected, 1) : 0;
              const focusColor = focus >= 0.8 ? 'text-success' : focus >= 0.5 ? 'text-accent' : 'text-text-muted';
              return (
                <span className={`flex items-center gap-0.5 text-[10px] font-mono ${focusColor}`} title={`Focus: ${Math.round(focus * 100)}%`}>
                  <Zap className="w-3 h-3" />
                  {Math.round(focus * 100)}%
                </span>
              );
            })()}
            <span className="text-[10px] opacity-60 font-mono">
              {formatTimeRange(session.started_at, session.ended_at).split(' — ')[0]}
            </span>
          </div>
        </div>

        {/* Minimal Tags */}
        <div className="hidden sm:flex items-center gap-2 mr-1">
          {session.languages.length > 0 && (
            <span className="text-[10px] font-mono text-text-muted/70 bg-bg-surface-2/50 px-1.5 py-0.5 rounded">
              {session.languages[0]}
            </span>
          )}
          {hasMilestones && (
            <span className="text-[10px] font-bold text-accent/80 bg-accent/5 px-2 py-0.5 rounded border border-accent/10">
              {milestones.length}
            </span>
          )}
        </div>

        {/* Compact Chevron */}
        {hasMilestones && (
          <div className={`transition-transform duration-200 ${expanded ? 'rotate-180 text-accent' : 'text-text-muted'}`}>
            <ChevronDown className="w-4 h-4" />
          </div>
        )}
      </button>

      {/* Condensed expanded milestones */}
      <AnimatePresence>
        {expanded && hasMilestones && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-1 space-y-1">
              <div className="h-px bg-border/30 mb-2 mx-1" />
              {session.evaluation && (
                <div className="flex items-center gap-3 px-2 py-1.5 text-[10px] text-text-muted font-mono">
                  <span>prompt: {session.evaluation.prompt_quality}/5</span>
                  <span>context: {session.evaluation.context_provided}/5</span>
                  <span>scope: {session.evaluation.scope_quality}/5</span>
                  <span>turns: {session.evaluation.iteration_count}</span>
                </div>
              )}
              {milestones.map((m) => {
                const hasPrivate = !!m.private_title;
                const displayTitle = hasPrivate ? m.private_title : m.title;
                const dur = fmtMinutes(m.duration_minutes);

                return (
                  <div
                    key={m.id}
                    className="group flex items-center gap-3 p-1.5 rounded-md hover:bg-bg-surface-2/40 transition-colors"
                  >
                    <div
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[m.category] ?? '#9c9588' }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-text-secondary group-hover:text-text-primary truncate">
                          {displayTitle}
                        </span>
                        <CategoryBadge category={m.category} />
                      </div>
                    </div>
                    {dur && (
                      <span className="text-[10px] text-text-muted font-mono">{dur}</span>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
