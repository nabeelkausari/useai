import type { HealthInfo } from '../lib/api';
import { Activity } from 'lucide-react';

interface HeaderProps {
  health: HealthInfo | null;
  timeContextLabel: string;
}

export function Header({ health, timeContextLabel }: HeaderProps) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center shadow-[0_0_15px_rgba(99,102,241,0.4)]">
          <span className="font-mono text-white font-bold text-lg">U</span>
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-text-primary flex items-center gap-2">
            UseAI
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-surface-2 text-text-muted font-mono uppercase tracking-widest border border-border/50">
              Dashboard
            </span>
          </h1>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        {health && health.active_sessions > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-success/10 border border-success/20">
            <div className="relative">
              <div className="w-2 h-2 rounded-full bg-success animate-ping absolute inset-0" />
              <div className="w-2 h-2 rounded-full bg-success relative" />
            </div>
            <span className="text-xs font-medium text-success">
              {health.active_sessions} active session{health.active_sessions !== 1 ? 's' : ''}
            </span>
          </div>
        )}
        <div className="flex items-center gap-2 text-xs text-text-muted font-mono bg-bg-surface-1 px-3 py-1.5 rounded-md border border-border">
          <Activity className="w-3 h-3" />
          {timeContextLabel}
        </div>
      </div>
    </div>
  );
}
