interface BarChartProps {
  title: string;
  data: Record<string, number>;
  formatValue?: (seconds: number) => string;
  color?: string;
}

function formatHours(seconds: number): string {
  const h = seconds / 3600;
  return h < 0.1 ? h.toFixed(2) : h.toFixed(1);
}

export function BarChart({
  title,
  data,
  formatValue = (s) => `${formatHours(s)}h`,
  color = 'var(--color-accent)',
}: BarChartProps) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);

  if (entries.length === 0) return null;

  const max = entries[0]![1];

  return (
    <div className="bg-bg-surface-1 border border-border rounded-lg p-5 mb-4">
      <h2 className="text-xs text-text-muted uppercase tracking-wider font-semibold mb-4">
        {title}
      </h2>
      <div className="space-y-2.5">
        {entries.map(([name, value]) => {
          const pct = max > 0 ? (value / max) * 100 : 0;
          return (
            <div key={name}>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-mono text-text-primary">{name}</span>
                <span className="font-mono text-text-secondary">
                  {formatValue(value)}
                </span>
              </div>
              <div className="h-2 bg-bg-base rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-600"
                  style={{ width: `${pct}%`, backgroundColor: color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
