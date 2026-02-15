import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

interface Sync {
  id: string;
  date: string;
  usersProcessed: number;
  sessionsVerified: number;
  chainFailures: number;
  duration: string;
  status: string;
  [key: string]: unknown;
}

const columns = [
  { key: 'date', header: 'Date', sortable: true },
  { key: 'usersProcessed', header: 'Users', sortable: true },
  { key: 'sessionsVerified', header: 'Sessions Verified', sortable: true },
  { key: 'chainFailures', header: 'Chain Failures', sortable: true },
  { key: 'duration', header: 'Duration', sortable: false },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row: Sync) => {
      const style =
        row.status === 'success'
          ? 'bg-green-100 text-green-700'
          : 'bg-yellow-100 text-yellow-700';
      return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
          {row.status}
        </span>
      );
    },
  },
];

export function SyncsPage() {
  const { data, loading, error } = useApi<Sync[]>('/syncs');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const syncs = data ?? [];

  if (syncs.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-xl font-semibold text-gray-900">Sync Log</h1>
        <div className="p-8 text-center text-gray-400">No syncs recorded yet</div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Sync Log</h1>
      <DataTable columns={columns} data={syncs} keyField="id" />
    </div>
  );
}
