"use client";

import { useApi } from "./use-api";

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  username: string;
  display_name?: string;
  avatar_url?: string;
  score: number;
  dimension: string;
  scope: string;
  verified: boolean;
}

export function useLeaderboard(dimension = "hours", scope = "global", limit = 50) {
  return useApi<LeaderboardEntry[]>(
    `/api/leaderboard?dimension=${dimension}&scope=${scope}&limit=${limit}`,
  );
}
