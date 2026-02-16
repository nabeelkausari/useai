import type { ComputedStats } from '../lib/stats';
import { TOOL_COLORS, TOOL_DISPLAY_NAMES } from '../lib/constants';

interface SummaryChipsProps {
  stats: ComputedStats;
}

function formatHours(seconds: number): string {
  const h = seconds / 3600;
  return h < 0.1 ? `${h.toFixed(2)}h` : `${h.toFixed(1)}h`;
}

function topN(record: Record<string, number>, n: number): [string, number][] {
  return Object.entries(record)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);
}

function ChipGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px] text-text-muted uppercase tracking-wider">{label}:</span>
      {children}
    </div>
  );
}

export function SummaryChips({ stats }: SummaryChipsProps) {
  const clients = topN(stats.byClient, 3);
  const languages = topN(stats.byLanguage, 3);
  const tasks = topN(stats.byTaskType, 3);

  if (clients.length === 0 && languages.length === 0 && tasks.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mb-4 px-1">
      {clients.length > 0 && (
        <ChipGroup label="Clients">
          {clients.map(([key, val]) => {
            const color = TOOL_COLORS[key];
            return (
              <span
                key={key}
                className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-bg-surface-1 border border-border/40"
                style={color ? { borderLeftWidth: '2px', borderLeftColor: color } : undefined}
                title={formatHours(val)}
              >
                {TOOL_DISPLAY_NAMES[key] ?? key}
              </span>
            );
          })}
        </ChipGroup>
      )}

      {languages.length > 0 && (
        <ChipGroup label="Languages">
          {languages.map(([key, val]) => (
            <span
              key={key}
              className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-bg-surface-1 border border-border/40"
              title={formatHours(val)}
            >
              {key}
            </span>
          ))}
        </ChipGroup>
      )}

      {tasks.length > 0 && (
        <ChipGroup label="Tasks">
          {tasks.map(([key, val]) => (
            <span
              key={key}
              className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-bg-surface-1 border border-border/40"
              title={formatHours(val)}
            >
              {key}
            </span>
          ))}
        </ChipGroup>
      )}
    </div>
  );
}
