import type { HealthInfo } from '../lib/api';

interface HeaderProps {
  health: HealthInfo | null;
  timeContextLabel: string;
}

export function Header({ health, timeContextLabel }: HeaderProps) {
  return (
    <div className="flex items-center justify-between mb-3">
      <span className="font-mono text-lg font-bold text-accent">UseAI</span>
      <div className="flex items-center gap-3">
        {health && health.active_sessions > 0 && (
          <span className="flex items-center gap-1.5 text-xs text-text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
            {health.active_sessions} active
          </span>
        )}
        <span className="text-xs text-text-muted font-mono">{timeContextLabel}</span>
      </div>
    </div>
  );
}
