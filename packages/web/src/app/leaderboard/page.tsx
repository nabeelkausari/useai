import { Card } from "@/components/ui/card";

const tabs = ["Hours", "Streak", "Tools", "Builds"];

export const revalidate = 3600;

export default function LeaderboardPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-2 text-3xl font-bold">Leaderboard</h1>
      <p className="mb-8 text-gray-600">
        See who&apos;s building the most with AI assistance.
      </p>

      <div className="mb-6 flex gap-2">
        {tabs.map((tab) => (
          <button
            key={tab}
            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            {tab}
          </button>
        ))}
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-gray-500">
                <th className="pb-3 pr-4 font-medium">Rank</th>
                <th className="pb-3 pr-4 font-medium">Developer</th>
                <th className="pb-3 pr-4 font-medium">Score</th>
                <th className="pb-3 font-medium">Streak</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="py-6 text-center text-gray-400" colSpan={4}>
                  Leaderboard data will appear here once users start syncing.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
