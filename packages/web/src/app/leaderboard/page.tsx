import Link from "next/link";
import { serverFetch } from "@/lib/api-client";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { LeaderboardTabs } from "./tabs";

export const revalidate = 3600;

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

const DIMENSIONS = [
  { label: "Hours", value: "hours" },
  { label: "Streak", value: "streak" },
  { label: "Tools", value: "tools" },
  { label: "Builds", value: "builds" },
];

const RANK_STYLES: Record<number, string> = {
  1: "text-[#fbbf24]", // gold
  2: "text-[#94a3b8]", // silver
  3: "text-[#cd7f32]", // bronze
};

interface LeaderboardPageProps {
  searchParams: Promise<{ dimension?: string }>;
}

export default async function LeaderboardPage({ searchParams }: LeaderboardPageProps) {
  const params = await searchParams;
  const dimension = params.dimension || "hours";

  const res = await serverFetch<LeaderboardEntry[]>(
    `/api/leaderboard?dimension=${dimension}&scope=global&limit=50`,
  );

  const entries = res.success && res.data ? res.data : [];

  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-2 text-3xl font-bold font-[family-name:var(--font-display)]">
        Leaderboard
      </h1>
      <p className="mb-8 text-text-muted">
        See who&apos;s building the most with AI assistance.
      </p>

      <LeaderboardTabs dimensions={DIMENSIONS} current={dimension} />

      <Card className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-text-muted">
                <th className="pb-3 pr-4 font-medium w-16">Rank</th>
                <th className="pb-3 pr-4 font-medium">Developer</th>
                <th className="pb-3 pr-4 font-medium text-right">Score</th>
                <th className="pb-3 font-medium text-right w-24">Verified</th>
              </tr>
            </thead>
            <tbody>
              {entries.length > 0 ? (
                entries.map((entry) => (
                  <tr
                    key={entry.user_id}
                    className="border-b border-border/50 last:border-0"
                  >
                    <td className="py-3 pr-4">
                      <span
                        className={`font-bold font-[family-name:var(--font-mono)] ${RANK_STYLES[entry.rank] || "text-text-muted"}`}
                      >
                        #{entry.rank}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <Link
                        href={`/${entry.username}`}
                        className="flex items-center gap-3 hover:text-accent transition-colors"
                      >
                        <Avatar
                          src={entry.avatar_url}
                          name={entry.display_name || entry.username}
                          size="sm"
                        />
                        <div>
                          <span className="font-medium text-text-primary">
                            {entry.display_name || entry.username}
                          </span>
                          <span className="ml-2 text-text-muted text-xs">
                            @{entry.username}
                          </span>
                        </div>
                      </Link>
                    </td>
                    <td className="py-3 pr-4 text-right">
                      <span className="font-[family-name:var(--font-mono)] font-bold text-text-primary">
                        {dimension === "hours"
                          ? entry.score.toFixed(1)
                          : Math.round(entry.score)}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      {entry.verified && (
                        <Badge variant="success">Verified</Badge>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="py-8 text-center text-text-muted" colSpan={4}>
                    Leaderboard data will appear here once users start syncing.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
