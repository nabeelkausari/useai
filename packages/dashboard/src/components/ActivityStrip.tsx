import { useMemo } from 'react';
import type { SessionSeal } from '../lib/api';
import { getDailyActivity, getHourlyActivity } from '../lib/stats';
import type { TimeScale } from '../store';

interface ActivityStripProps {
  sessions: SessionSeal[];
  timeScale: TimeScale;
  effectiveTime: number;
  isLive: boolean;
  onDayClick?: (date: string) => void;
  highlightDate?: string;
}

export function ActivityStrip({
  sessions,
  timeScale,
  effectiveTime,
  isLive,
  onDayClick,
  highlightDate,
}: ActivityStripProps) {
  const useHourly = timeScale === '24h' || timeScale === '12h';
  const effectiveDate = new Date(effectiveTime).toISOString().slice(0, 10);

  const hourlyData = useMemo(
    () => (useHourly ? getHourlyActivity(sessions, effectiveDate) : []),
    [sessions, effectiveDate, useHourly],
  );

  const dailyData = useMemo(
    () => (useHourly ? [] : getDailyActivity(sessions, 7)),
    [sessions, useHourly],
  );

  const title = useHourly
    ? `Hourly — ${new Date(effectiveTime).toLocaleDateString([], { month: 'short', day: 'numeric' })}`
    : 'Last 7 Days';

  if (useHourly) {
    const maxMinutes = Math.max(...hourlyData.map((d) => d.minutes), 1);

    return (
      <div className="mb-4">
        <div className="text-[11px] text-text-muted uppercase tracking-wider font-semibold mb-2 px-1">
          {title}
        </div>
        <div className="flex items-end gap-[2px] h-12">
          {hourlyData.map((entry) => {
            const heightPct = maxMinutes > 0 ? (entry.minutes / maxMinutes) * 100 : 0;
            return (
              <div
                key={entry.hour}
                className="flex-1 flex flex-col items-center justify-end h-full group relative"
              >
                <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block z-10">
                  <div className="bg-bg-surface-3 text-text-primary text-[10px] font-mono px-2 py-1 rounded shadow-lg whitespace-nowrap border border-border">
                    {entry.hour}:00 — {entry.minutes.toFixed(0)}m
                  </div>
                </div>
                <div
                  className="w-full rounded-sm transition-all duration-200 hover:opacity-80"
                  style={{
                    height: `${Math.max(heightPct, entry.minutes > 0 ? 6 : 0)}%`,
                    minHeight: entry.minutes > 0 ? '2px' : '0px',
                    backgroundColor:
                      entry.minutes > 0
                        ? `rgba(212, 160, 74, ${0.3 + (entry.minutes / maxMinutes) * 0.7})`
                        : 'var(--color-bg-surface-2)',
                  }}
                />
              </div>
            );
          })}
        </div>
        <div className="flex gap-[2px] mt-1">
          {hourlyData.map((entry) => (
            <div key={entry.hour} className="flex-1 text-center">
              {entry.hour % 6 === 0 && (
                <span className="text-[9px] text-text-muted font-mono">
                  {entry.hour === 0 ? '12a' : entry.hour < 12 ? `${entry.hour}a` : entry.hour === 12 ? '12p' : `${entry.hour - 12}p`}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Daily mode (7 days)
  const maxHours = Math.max(...dailyData.map((d) => d.hours), 0.1);

  return (
    <div className="mb-4">
      <div className="text-[11px] text-text-muted uppercase tracking-wider font-semibold mb-2 px-1">
        {title}
      </div>
      <div className={`flex items-end gap-[3px] ${isLive ? 'h-12' : 'h-12'}`}>
        {dailyData.map((day) => {
          const heightPct = maxHours > 0 ? (day.hours / maxHours) * 100 : 0;
          const isHighlighted = day.date === highlightDate;
          return (
            <div
              key={day.date}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
            >
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 hidden group-hover:block z-10">
                <div className="bg-bg-surface-3 text-text-primary text-[10px] font-mono px-2 py-1 rounded shadow-lg whitespace-nowrap border border-border">
                  {day.date} — {day.hours.toFixed(1)}h
                </div>
              </div>
              <div
                className="w-full rounded-sm cursor-pointer transition-all duration-200 hover:opacity-80"
                style={{
                  height: `${Math.max(heightPct, day.hours > 0 ? 6 : 0)}%`,
                  minHeight: day.hours > 0 ? '2px' : '0px',
                  backgroundColor: isHighlighted
                    ? 'var(--color-accent-bright)'
                    : day.hours > 0
                      ? `rgba(212, 160, 74, ${0.3 + (day.hours / maxHours) * 0.7})`
                      : 'var(--color-bg-surface-2)',
                }}
                onClick={() => onDayClick?.(day.date)}
              />
            </div>
          );
        })}
      </div>
      <div className="flex gap-[3px] mt-1">
        {dailyData.map((day) => (
          <div key={day.date} className="flex-1 text-center">
            <span className="text-[9px] text-text-muted font-mono">
              {new Date(day.date + 'T12:00:00').toLocaleDateString([], { weekday: 'short' })}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
