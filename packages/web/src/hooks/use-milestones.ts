"use client";

import { useApi } from "./use-api";

interface Milestone {
  id: string;
  title: string;
  category: string;
  complexity: string;
  duration_minutes: number;
  languages: string[];
  client: string;
  created_at: string;
}

export function useMilestones(limit = 20, offset = 0) {
  return useApi<Milestone[]>(
    `/api/milestones?limit=${limit}&offset=${offset}`,
  );
}
