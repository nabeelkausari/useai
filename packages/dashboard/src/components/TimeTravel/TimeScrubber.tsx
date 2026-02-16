import { useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import type { SessionSeal, Milestone } from '../../lib/api';
import { CATEGORY_COLORS, TOOL_DISPLAY_NAMES } from '../../lib/constants';
import type { TimeScale } from './types';

interface TimeScrubberProps {
  value: number;
  onChange: (newValue: number) => void;
  scale: TimeScale;
  sessions?: SessionSeal[];
  milestones?: Milestone[];
}

const SCALE_CONFIG: Record<
  TimeScale,
  {
    visibleDuration: number;
    majorTickInterval: number;
    minorTickInterval: number;
    labelFormat: (date: Date) => string;
  }
> = {
  '15m': {
    visibleDuration: 15 * 60 * 1000,
    majorTickInterval: 5 * 60 * 1000,
    minorTickInterval: 1 * 60 * 1000,
    labelFormat: (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  },
  '30m': {
    visibleDuration: 30 * 60 * 1000,
    majorTickInterval: 10 * 60 * 1000,
    minorTickInterval: 2 * 60 * 1000,
    labelFormat: (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  },
  '1h': {
    visibleDuration: 60 * 60 * 1000,
    majorTickInterval: 15 * 60 * 1000,
    minorTickInterval: 5 * 60 * 1000,
    labelFormat: (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  },
  '12h': {
    visibleDuration: 12 * 60 * 60 * 1000,
    majorTickInterval: 2 * 60 * 60 * 1000,
    minorTickInterval: 30 * 60 * 1000,
    labelFormat: (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  },
  '24h': {
    visibleDuration: 24 * 60 * 60 * 1000,
    majorTickInterval: 4 * 60 * 60 * 1000,
    minorTickInterval: 1 * 60 * 60 * 1000,
    labelFormat: (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
  },
};

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function TimeScrubber({
  value,
  onChange,
  scale,
  sessions = [],
  milestones = [],
}: TimeScrubberProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    setWidth(containerRef.current.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  const config = SCALE_CONFIG[scale];
  const pxPerMs = width > 0 ? width / config.visibleDuration : 0;

  // Drag handling (native pointer events)
  const [dragging, setDragging] = useState(false);
  const lastX = useRef(0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      setDragging(true);
      lastX.current = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!dragging || pxPerMs === 0) return;
      const dx = e.clientX - lastX.current;
      lastX.current = e.clientX;
      onChange(value + -dx / pxPerMs);
    },
    [dragging, pxPerMs, value, onChange],
  );

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  // Generate ticks
  const ticks = useMemo(() => {
    if (!width || pxPerMs === 0) return [];

    const halfDuration = config.visibleDuration / 2;
    const startTime = value - halfDuration;
    const endTime = value + halfDuration;
    const renderStart = startTime - config.majorTickInterval;
    const renderEnd = endTime + config.majorTickInterval;

    const result: { type: 'major' | 'minor'; time: number; position: number; label?: string }[] = [];

    // Major ticks
    const firstMajorTick =
      Math.ceil(renderStart / config.majorTickInterval) * config.majorTickInterval;
    for (let t = firstMajorTick; t <= renderEnd; t += config.majorTickInterval) {
      result.push({
        type: 'major',
        time: t,
        position: (t - value) * pxPerMs,
        label: config.labelFormat(new Date(t)),
      });
    }

    // Minor ticks
    const firstMinorTick =
      Math.ceil(renderStart / config.minorTickInterval) * config.minorTickInterval;
    for (let t = firstMinorTick; t <= renderEnd; t += config.minorTickInterval) {
      if (t % config.majorTickInterval === 0) continue;
      result.push({
        type: 'minor',
        time: t,
        position: (t - value) * pxPerMs,
      });
    }

    return result;
  }, [value, width, pxPerMs, config]);

  // Pre-parse sessions for efficient rendering
  const parsedSessions = useMemo(
    () =>
      sessions.map((s) => ({
        session: s,
        start: new Date(s.started_at).getTime(),
        end: new Date(s.ended_at).getTime(),
      })),
    [sessions],
  );

  // Visible session blocks
  const sessionBlocks = useMemo(() => {
    if (!width || pxPerMs === 0) return [];

    const halfDuration = config.visibleDuration / 2;
    const startTime = value - halfDuration;
    const endTime = value + halfDuration;

    return parsedSessions
      .filter((s) => s.start <= endTime && s.end >= startTime)
      .map((s) => ({
        session: s.session,
        leftOffset: (Math.max(s.start, startTime) - value) * pxPerMs,
        width: (Math.min(s.end, endTime) - Math.max(s.start, startTime)) * pxPerMs,
      }));
  }, [parsedSessions, value, width, pxPerMs, config]);

  // Pre-parse milestones
  const parsedMilestones = useMemo(
    () =>
      milestones
        .map((m) => ({ milestone: m, time: new Date(m.created_at).getTime() }))
        .sort((a, b) => a.time - b.time),
    [milestones],
  );

  // Visible milestone dots (binary search for range)
  const milestoneDots = useMemo(() => {
    if (!width || pxPerMs === 0 || !parsedMilestones.length) return [];

    const halfDuration = config.visibleDuration / 2;
    const startTime = value - halfDuration;
    const endTime = value + halfDuration;

    // Binary search for start
    let lo = 0,
      hi = parsedMilestones.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (parsedMilestones[mid]!.time < startTime) lo = mid + 1;
      else hi = mid;
    }
    const startIdx = lo;

    // Binary search for end
    hi = parsedMilestones.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (parsedMilestones[mid]!.time <= endTime) lo = mid + 1;
      else hi = mid;
    }
    const endIdx = lo;

    const result = [];
    for (let i = startIdx; i < endIdx; i++) {
      const m = parsedMilestones[i]!;
      result.push({
        ...m,
        offset: (m.time - value) * pxPerMs,
      });
    }
    return result;
  }, [parsedMilestones, value, width, pxPerMs, config]);

  // Tooltip state
  const [tooltip, setTooltip] = useState<{
    type: 'session' | 'milestone';
    data: SessionSeal | Milestone;
    x: number;
    y: number;
  } | null>(null);

  // Dismiss tooltip on drag
  const tooltipValueRef = useRef(value);
  useEffect(() => {
    if (tooltip && Math.abs(value - tooltipValueRef.current) > 1000) {
      setTooltip(null);
    }
    tooltipValueRef.current = value;
  }, [value, tooltip]);

  return (
    <div className="relative h-16">
      <div
        className="absolute inset-0 bg-transparent border-t border-border overflow-hidden select-none touch-none cursor-grab active:cursor-grabbing"
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        style={{ touchAction: 'none' }}
      >
        {/* Playhead */}
        <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-accent z-10 -translate-x-1/2">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-accent rounded-b-sm" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 bg-accent rounded-t-sm" />
        </div>

        {/* Ticks + markers container (centered on playhead) */}
        <div className="absolute inset-0 left-1/2 top-0 bottom-0 pointer-events-none">
          {/* Ticks */}
          {ticks.map((tick) => (
            <div
              key={tick.time}
              className="absolute top-0 border-l border-border"
              style={{
                left: tick.position,
                height: tick.type === 'major' ? '100%' : '25%',
                bottom: 0,
                opacity: tick.type === 'major' ? 0.7 : 0.3,
              }}
            >
              {tick.type === 'major' && tick.label && (
                <span className="absolute top-2 left-1 text-[10px] font-medium text-text-muted whitespace-nowrap">
                  {tick.label}
                </span>
              )}
            </div>
          ))}

          {/* Session blocks */}
          {sessionBlocks.map((block) => (
            <div
              key={block.session.session_id}
              className="absolute bottom-0 rounded-t-sm pointer-events-auto cursor-pointer"
              style={{
                left: block.leftOffset,
                width: Math.max(block.width, 2),
                height: '40%',
                backgroundColor: 'rgba(212, 160, 74, 0.15)',
                borderTop: '2px solid rgba(212, 160, 74, 0.4)',
              }}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltip({
                  type: 'session',
                  data: block.session,
                  x: rect.left + rect.width / 2,
                  y: rect.top,
                });
              }}
              onMouseLeave={() => setTooltip(null)}
            />
          ))}

          {/* Milestone dots */}
          {milestoneDots.map((dot, i) => (
            <div
              key={i}
              className="absolute bottom-2 pointer-events-auto cursor-pointer z-20"
              style={{
                left: dot.offset,
                transform: 'translateX(-50%)',
              }}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setTooltip({
                  type: 'milestone',
                  data: dot.milestone,
                  x: rect.left + rect.width / 2,
                  y: rect.top,
                });
              }}
              onMouseLeave={() => setTooltip(null)}
              onClick={(e) => {
                e.stopPropagation();
                onChange(dot.time);
              }}
            >
              <div
                className="w-2.5 h-2.5 rounded-full border border-bg-surface-1"
                style={{
                  backgroundColor:
                    CATEGORY_COLORS[dot.milestone.category] ?? '#9c9588',
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Tooltip portal */}
      {tooltip &&
        createPortal(
          <div
            className="fixed z-[9999] pointer-events-none"
            style={{
              left: tooltip.x,
              top: tooltip.y,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div className="mb-1.5 bg-bg-surface-3 text-text-primary rounded-lg shadow-lg px-2.5 py-2 text-[11px] max-w-[220px] border border-border">
              {tooltip.type === 'session' ? (
                <SessionTooltip session={tooltip.data as SessionSeal} />
              ) : (
                <MilestoneTooltip milestone={tooltip.data as Milestone} />
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

function SessionTooltip({ session }: { session: SessionSeal }) {
  const name = TOOL_DISPLAY_NAMES[session.client] ?? session.client;
  return (
    <>
      <div className="font-semibold text-xs text-accent">{name}</div>
      <div className="text-text-secondary capitalize">{session.task_type}</div>
      <div className="text-text-muted">{formatDuration(session.duration_seconds)}</div>
      {session.project && (
        <div className="text-text-muted font-mono mt-0.5">{session.project}</div>
      )}
    </>
  );
}

function MilestoneTooltip({ milestone }: { milestone: Milestone }) {
  const title = milestone.private_title ?? milestone.title;
  return (
    <>
      <div className="font-semibold text-xs break-words">{title}</div>
      <div className="capitalize" style={{ color: CATEGORY_COLORS[milestone.category] ?? '#9c9588' }}>
        {milestone.category}
      </div>
      {milestone.complexity && (
        <div className="text-text-muted">{milestone.complexity}</div>
      )}
    </>
  );
}
