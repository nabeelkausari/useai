import { useMemo } from 'react';

interface DayData {
  date: string;
  hours: number;
}

interface ActivityChartProps {
  data: DayData[];
  onDayClick?: (date: string) => void;
  highlightDate?: string;
}

export function ActivityChart({ data, onDayClick, highlightDate }: ActivityChartProps) {
  const maxHours = useMemo(
    () => Math.max(...data.map((d) => d.hours), 0.1),
    [data],
  );

  if (data.length === 0) return null;

  return (
    <div className="bg-bg-surface-1 border border-border rounded-lg p-5 mb-4">
      <h2 className="text-xs text-text-muted uppercase tracking-wider font-semibold mb-4">
        Daily Activity (Last 30 Days)
      </h2>
      <div className="flex items-end gap-[3px] h-24">
        {data.map((day) => {
          const heightPct = maxHours > 0 ? (day.hours / maxHours) * 100 : 0;
          const isHighlighted = day.date === highlightDate;
          const dayOfWeek = new Date(day.date + 'T12:00:00').toLocaleDateString(
            [],
            { weekday: 'short' },
          );

          return (
            <div
              key={day.date}
              className="flex-1 flex flex-col items-center justify-end h-full group relative"
            >
              {/* Tooltip */}
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 hidden group-hover:block z-10">
                <div className="bg-bg-surface-3 text-text-primary text-[10px] font-mono px-2 py-1 rounded shadow-lg whitespace-nowrap border border-border">
                  {day.date} — {day.hours.toFixed(1)}h
                </div>
              </div>

              <div
                className="w-full rounded-t cursor-pointer transition-all duration-200 hover:opacity-80"
                style={{
                  height: `${Math.max(heightPct, day.hours > 0 ? 4 : 0)}%`,
                  minHeight: day.hours > 0 ? '2px' : '0px',
                  backgroundColor: isHighlighted
                    ? 'var(--color-accent-bright)'
                    : day.hours > 0
                      ? `rgba(212, 160, 74, ${0.3 + (day.hours / maxHours) * 0.7})`
                      : 'var(--color-bg-surface-2)',
                }}
                onClick={() => onDayClick?.(day.date)}
                title={`${dayOfWeek} ${day.date}: ${day.hours.toFixed(1)}h`}
              />
            </div>
          );
        })}
      </div>
      {/* X-axis labels (show every 7th day) */}
      <div className="flex gap-[3px] mt-1">
        {data.map((day, i) => (
          <div key={day.date} className="flex-1 text-center">
            {i % 7 === 0 && (
              <span className="text-[9px] text-text-muted font-mono">
                {day.date.slice(5)}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
