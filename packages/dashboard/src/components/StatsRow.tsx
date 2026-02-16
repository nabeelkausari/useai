import { useEffect, useRef } from 'react';

interface StatCardProps {
  label: string;
  value: number;
  decimals?: number;
  unit?: string;
}

function animateCounter(
  el: HTMLSpanElement,
  target: number,
  decimals: number,
) {
  let startTime: number | null = null;
  const duration = 600;
  const start = 0;

  function step(ts: number) {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = start + (target - start) * eased;
    el.textContent =
      decimals > 0 ? current.toFixed(decimals) : String(Math.round(current));
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

function StatCard({ label, value, decimals = 0, unit }: StatCardProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const prevValue = useRef(0);

  useEffect(() => {
    if (!ref.current) return;
    if (value !== prevValue.current) {
      animateCounter(ref.current, value, decimals);
      prevValue.current = value;
    }
  }, [value, decimals]);

  return (
    <div className="bg-bg-surface-1 border border-border rounded-lg p-4">
      <div className="text-xs text-text-muted uppercase tracking-wider mb-1">
        {label}
      </div>
      <div className="font-mono text-2xl font-bold text-accent">
        <span ref={ref}>{decimals > 0 ? value.toFixed(decimals) : value}</span>
        {unit && (
          <span className="text-sm text-text-muted font-normal ml-1">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

interface StatsRowProps {
  totalHours: number;
  totalSessions: number;
  currentStreak: number;
  filesTouched: number;
}

export function StatsRow({
  totalHours,
  totalSessions,
  currentStreak,
  filesTouched,
}: StatsRowProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
      <StatCard label="Total Hours" value={totalHours} decimals={1} />
      <StatCard label="Sessions" value={totalSessions} />
      <StatCard label="Current Streak" value={currentStreak} unit="days" />
      <StatCard label="Files Touched" value={filesTouched} />
    </div>
  );
}
