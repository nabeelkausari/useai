"use client";

import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";

interface LeaderboardTabsProps {
  dimensions: { label: string; value: string }[];
  current: string;
}

export function LeaderboardTabs({ dimensions, current }: LeaderboardTabsProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  function handleClick(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("dimension", value);
    router.push(`/leaderboard?${params.toString()}`);
  }

  return (
    <div className="flex gap-1 border-b border-border">
      {dimensions.map((dim) => (
        <button
          key={dim.value}
          onClick={() => handleClick(dim.value)}
          className={clsx(
            "relative px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer",
            current === dim.value
              ? "text-accent"
              : "text-text-muted hover:text-text-secondary",
          )}
        >
          {dim.label}
          {current === dim.value && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-accent" />
          )}
        </button>
      ))}
    </div>
  );
}
