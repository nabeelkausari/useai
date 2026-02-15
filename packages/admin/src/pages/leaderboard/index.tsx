import { useState } from 'react';
import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

const dimensions = ['hours', 'streak', 'tools', 'milestones'] as const;
type Dimension = (typeof dimensions)[number];

interface LeaderboardEntry {
  rank: number;
  userId: string;
  score: number;
  username: string;
  displayName: string;
  [key: string]: unknown;
}

const columns = [
  { key: 'rank', header: '#', sortable: false },
  { key: 'username', header: 'User', sortable: true },
  { key: 'displayName', header: 'Display Name', sortable: true },
  { key: 'score', header: 'Score', sortable: true },
];

export function LeaderboardPage() {
  const [activeDimension, setActiveDimension] = useState<Dimension>('hours');
  const { data, loading, error } = useApi<LeaderboardEntry[]>(
    `/leaderboard?dimension=${activeDimension}&scope=global`,
  );

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const entries = data ?? [];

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

      {entries.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
          No rankings computed yet
        </div>
      ) : (
        <DataTable columns={columns} data={entries} keyField="rank" />
      )}
    </div>
  );
}
