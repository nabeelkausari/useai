"use client";

import { StatCard } from "@/components/ui/stat-card";

interface ProfileStatsProps {
  profile: {
    total_hours: number;
    current_streak: number;
    longest_streak: number;
    verification_rate: number;
  };
}

export function ProfileStats({ profile }: ProfileStatsProps) {
  return (
    <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Total Hours" value={profile.total_hours} delay={0} />
      <StatCard
        label="Current Streak"
        value={profile.current_streak}
        suffix="d"
        delay={0.05}
      />
      <StatCard
        label="Longest Streak"
        value={profile.longest_streak}
        suffix="d"
        delay={0.1}
      />
      <StatCard
        label="Verified"
        value={Math.round(profile.verification_rate * 100)}
        suffix="%"
        delay={0.15}
      />
    </div>
  );
}
