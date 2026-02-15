import { useState } from 'react';
import { DataTable } from '@/components/shared/data-table';

const dimensions = ['hours', 'streak', 'tools', 'milestones'] as const;

const mockLeaderboard = [
  { rank: 1, username: 'carol', score: 310, hours: 310, streak: 45, tools: 1420, milestones: 28 },
  { rank: 2, username: 'alice', score: 142, hours: 142, streak: 23, tools: 890, milestones: 15 },
  { rank: 3, username: 'bob', score: 56, hours: 56, streak: 7, tools: 340, milestones: 6 },
  { rank: 4, username: 'dave', score: 18, hours: 18, streak: 3, tools: 120, milestones: 2 },
];

const columns = [
  { key: 'rank', header: '#', sortable: false },
  { key: 'username', header: 'User', sortable: true },
  { key: 'score', header: 'Score', sortable: true },
  { key: 'hours', header: 'Hours', sortable: true },
  { key: 'streak', header: 'Streak', sortable: true },
  { key: 'tools', header: 'Tools', sortable: true },
  { key: 'milestones', header: 'Milestones', sortable: true },
];

export function LeaderboardPage() {
  const [activeDimension, setActiveDimension] =
    useState<(typeof dimensions)[number]>('hours');

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Leaderboard</h1>
        <button className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700">
          Recompute Rankings
        </button>
      </div>

      <div className="mb-4 flex gap-1 rounded-lg bg-gray-100 p-1">
        {dimensions.map((d) => (
          <button
            key={d}
            onClick={() => setActiveDimension(d)}
            className={`rounded-md px-4 py-1.5 text-sm capitalize ${
              activeDimension === d
                ? 'bg-white font-medium text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {d}
          </button>
        ))}
      </div>

      <DataTable columns={columns} data={mockLeaderboard} keyField="rank" />
    </div>
  );
}
