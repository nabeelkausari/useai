import { Link } from 'react-router-dom';
import { DataTable } from '@/components/shared/data-table';

const mockMilestones = [
  { id: 'm1', user: 'alice', description: 'Built a REST API with pagination', status: 'published', date: '2026-02-14' },
  { id: 'm2', user: 'bob', description: 'Implemented real-time chat feature', status: 'published', date: '2026-02-13' },
  { id: 'm3', user: 'carol', description: 'Set up CI/CD pipeline', status: 'flagged', date: '2026-02-12' },
  { id: 'm4', user: 'dave', description: 'Created mobile-responsive dashboard', status: 'draft', date: '2026-02-11' },
];

const columns = [
  { key: 'user', header: 'User', sortable: true },
  { key: 'description', header: 'Description', sortable: false },
  {
    key: 'status',
    header: 'Status',
    sortable: true,
    render: (row: (typeof mockMilestones)[0]) => {
      const styles: Record<string, string> = {
        published: 'bg-green-100 text-green-700',
        flagged: 'bg-red-100 text-red-700',
        draft: 'bg-gray-100 text-gray-600',
      };
      return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[row.status]}`}>
          {row.status}
        </span>
      );
    },
  },
  { key: 'date', header: 'Date', sortable: true },
];

export function MilestonesPage() {
  const flaggedCount = mockMilestones.filter((m) => m.status === 'flagged').length;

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
      <DataTable columns={columns} data={mockMilestones} keyField="id" />
    </div>
  );
}
