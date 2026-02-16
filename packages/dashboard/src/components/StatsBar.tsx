import { useEffect, useRef } from 'react';

function animateCounter(
  el: HTMLSpanElement,
  target: number,
  decimals: number,
) {
  let startTime: number | null = null;
  const duration = 600;

  function step(ts: number) {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = target * eased;
    el.textContent =
      decimals > 0 ? current.toFixed(decimals) : String(Math.round(current));
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

function Stat({ value, suffix, decimals = 0 }: { value: number; suffix: string; decimals?: number }) {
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
    <span className="flex items-center gap-1">
      <span ref={ref} className="font-mono text-sm text-text-primary">
        {decimals > 0 ? value.toFixed(decimals) : value}
      </span>
      <span className="text-xs text-text-muted">{suffix}</span>
    </span>
  );
}

function Sep() {
  return <span className="text-text-muted/30">|</span>;
}

interface StatsBarProps {
  totalHours: number;
  totalSessions: number;
  currentStreak: number;
  filesTouched: number;
}

export function StatsBar({
  totalHours,
  totalSessions,
  currentStreak,
  filesTouched,
}: StatsBarProps) {
  return (
    <div className="flex items-center gap-6 px-1 mb-4">
      <Stat value={totalHours} suffix="total" decimals={1} />
      <Sep />
      <Stat value={totalSessions} suffix="sessions" />
      <Sep />
      <Stat value={currentStreak} suffix="d streak" />
      <Sep />
      <Stat value={filesTouched} suffix="files" />
    </div>
  );
}
