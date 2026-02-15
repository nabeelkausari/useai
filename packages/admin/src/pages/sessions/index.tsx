import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

interface Session {
  id: string;
  user: string;
  client: string;
  date: string;
  duration: number;
  tools: number;
  tier: string;
  verified: boolean;
  [key: string]: unknown;
}

const columns = [
  { key: 'user', header: 'User', sortable: true },
  { key: 'client', header: 'Client', sortable: true },
  { key: 'date', header: 'Date', sortable: true },
  { key: 'duration', header: 'Duration (min)', sortable: true },
  { key: 'tools', header: 'Tools Used', sortable: true },
  { key: 'tier', header: 'Tier', sortable: true },
  {
    key: 'verified',
    header: 'Verified',
    sortable: true,
    render: (row: Session) => (
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          row.verified
            ? 'bg-green-100 text-green-700'
            : 'bg-yellow-100 text-yellow-700'
        }`}
      >
        {row.verified ? 'Yes' : 'Pending'}
      </span>
    ),
  },
];

export function SessionsPage() {
  const { data, loading, error } = useApi<Session[]>('/sessions');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const sessions = data ?? [];

  if (sessions.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-xl font-semibold text-gray-900">Sessions</h1>
        <div className="p-8 text-center text-gray-400">No sessions synced yet</div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Sessions</h1>
      <DataTable columns={columns} data={sessions} keyField="id" />
    </div>
  );
}
