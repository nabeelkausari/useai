import { Link } from 'react-router-dom';
import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

interface Milestone {
  id: string;
  user: string;
  description: string;
  status: string;
  date: string;
  [key: string]: unknown;
}

const columns = [
  { key: 'user', header: 'User', sortable: true },
  { key: 'description', header: 'Description', sortable: false },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row: Milestone) => {
      const styles: Record<string, string> = {
        published: 'bg-green-100 text-green-700',
        flagged: 'bg-red-100 text-red-700',
        draft: 'bg-gray-100 text-gray-600',
      };
      return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[row.status] ?? 'bg-gray-100 text-gray-600'}`}>
          {row.status}
        </span>
      );
    },
  },
  { key: 'date', header: 'Date', sortable: true },
];

export function MilestonesPage() {
  const { data, loading, error } = useApi<Milestone[]>('/milestones');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const milestones = data ?? [];
  const flaggedCount = milestones.filter((m) => m.status === 'flagged').length;

  if (milestones.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-xl font-semibold text-gray-900">Milestones</h1>
        <div className="p-8 text-center text-gray-400">No milestones published yet</div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Milestones</h1>
        {flaggedCount > 0 && (
          <Link
            to="/milestones/flagged"
            className="rounded-md bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            {flaggedCount} flagged for review
          </Link>
        )}
      </div>
      <DataTable columns={columns} data={milestones} keyField="id" />
    </div>
  );
}
