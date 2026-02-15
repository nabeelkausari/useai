"use client";

import { useApi } from "./use-api";

interface PublicProfile {
  username: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  total_hours: number;
  current_streak: number;
  longest_streak: number;
  top_tools: { tool: string; hours: number }[];
  top_languages: { language: string; hours: number }[];
  verification_rate: number;
  member_since: string;
}

export function useProfile(username: string | null) {
  return useApi<PublicProfile>(username ? `/api/profile/${username}` : null);
}
