import { useEffect, useRef } from 'react';
import { Clock, Rocket, Bug, Brain, Zap, FileCode2 } from 'lucide-react';
import { motion } from 'motion/react';

function animateCounter(
  el: HTMLSpanElement,
  target: number,
  decimals: number,
) {
  let startTime: number | null = null;
  const duration = 800;

  function step(ts: number) {
    if (!startTime) startTime = ts;
    const progress = Math.min((ts - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 4); // Quartic ease out
    const current = target * eased;
    el.textContent =
      decimals > 0 ? current.toFixed(decimals) : String(Math.round(current));
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

function StatCard({
  label,
  value,
  suffix,
  decimals = 0,
  icon: Icon,
  delay = 0,
  variant = 'default',
}: {
  label: string;
  value: number;
  suffix?: string;
  decimals?: number;
  icon: any;
  delay?: number;
  variant?: 'default' | 'accent';
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const prevValue = useRef(0);

  useEffect(() => {
    if (!ref.current) return;
    if (value !== prevValue.current) {
      animateCounter(ref.current, value, decimals);
      prevValue.current = value;
    }
  }, [value, decimals]);

  const isAccent = variant === 'accent';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className={`px-3 py-2 rounded-lg border flex items-center gap-2.5 group transition-all duration-300 ${
        isAccent
          ? 'shrink-0 bg-streak-bg border-streak-border hover:border-streak'
          : 'flex-1 min-w-[120px] bg-bg-surface-1 border-border/50 hover:border-accent/30'
      }`}
    >
      <div className={`p-1.5 rounded-md transition-colors ${
        isAccent
          ? 'bg-streak-bg'
          : 'bg-bg-surface-2 group-hover:bg-accent/10'
      }`}>
        <Icon className={`w-3.5 h-3.5 transition-colors ${
          isAccent
            ? 'text-streak'
            : 'text-text-muted group-hover:text-accent'
        }`} />
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex items-baseline gap-0.5">
          <span ref={ref} className={`text-lg font-bold tracking-tight leading-none ${
            isAccent ? 'text-streak' : 'text-text-primary'
          }`}>
            {decimals > 0 ? value.toFixed(decimals) : value}
          </span>
          {suffix && <span className={`text-[10px] font-medium ${
            isAccent ? 'text-streak-muted' : 'text-text-muted'
          }`}>{suffix}</span>}
        </div>
        <span className={`text-[9px] font-mono uppercase tracking-wider leading-none mt-0.5 ${
          isAccent ? 'text-streak-muted' : 'text-text-muted'
        }`}>{label}</span>
      </div>
    </motion.div>
  );
}

interface StatsBarProps {
  totalHours: number;
  totalSessions: number;
  currentStreak: number;
  filesTouched: number;
  featuresShipped: number;
  bugsFixed: number;
  complexSolved: number;
}

export function StatsBar({
  totalHours,
  featuresShipped,
  bugsFixed,
  complexSolved,
  currentStreak,
  filesTouched,
}: StatsBarProps) {
  return (
    <div className="flex gap-2 mb-4">
      <div className="grid grid-cols-3 lg:grid-cols-5 gap-2 flex-1">
        <StatCard
          label="Active Hours"
          value={totalHours}
          suffix="hrs"
          decimals={1}
          icon={Clock}
          delay={0.1}
        />
        <StatCard
          label="Features"
          value={featuresShipped}
          icon={Rocket}
          delay={0.15}
        />
        <StatCard
          label="Bugs Fixed"
          value={bugsFixed}
          icon={Bug}
          delay={0.2}
        />
        <StatCard
          label="Complex"
          value={complexSolved}
          icon={Brain}
          delay={0.25}
        />
        <StatCard
          label="Files"
          value={filesTouched}
          icon={FileCode2}
          delay={0.3}
        />
      </div>
      <div className="w-px bg-border/30 self-stretch my-1" />
      <StatCard
        label="Streak"
        value={currentStreak}
        suffix="days"
        icon={Zap}
        delay={0.35}
        variant="accent"
      />
    </div>
  );
}
