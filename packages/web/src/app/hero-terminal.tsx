"use client";

import { motion } from "motion/react";

export function HeroTerminal() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="mx-auto max-w-lg"
    >
      <div className="rounded-xl border border-border bg-bg-surface-1 overflow-hidden glow-accent">
        {/* Title bar */}
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
          <div className="h-3 w-3 rounded-full bg-error/60" />
          <div className="h-3 w-3 rounded-full bg-accent/60" />
          <div className="h-3 w-3 rounded-full bg-success/60" />
          <span className="ml-2 text-xs text-text-muted font-[family-name:var(--font-mono)]">
            Terminal
          </span>
        </div>
        {/* Content */}
        <div className="px-5 py-4 text-left font-[family-name:var(--font-mono)] text-sm">
          <p className="text-text-muted mb-1"># Install the MCP server</p>
          <p className="text-accent">
            $ npx @devness/useai init
            <span className="cursor-blink ml-0.5 inline-block w-2 h-4 bg-accent/70 align-middle" />
          </p>
        </div>
      </div>
    </motion.div>
  );
}
