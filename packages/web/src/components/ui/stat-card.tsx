"use client";

import { motion } from "motion/react";
import { AnimatedNumber } from "./animated-number";
import clsx from "clsx";

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  delay?: number;
  className?: string;
}

export function StatCard({ label, value, suffix, delay = 0, className }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
      className={clsx(
        "rounded-xl border border-border bg-bg-surface-1 p-5",
        className,
      )}
    >
      <p className="text-xs font-medium text-text-muted uppercase tracking-wider mb-2">
        {label}
      </p>
      <p className="text-3xl font-bold font-[family-name:var(--font-mono)] text-text-primary">
        <AnimatedNumber value={value} />
        {suffix && <span className="text-lg text-text-muted ml-1">{suffix}</span>}
      </p>
    </motion.div>
  );
}
