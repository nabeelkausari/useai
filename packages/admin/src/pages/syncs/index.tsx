import { DataTable } from '@/components/shared/data-table';

const mockSyncs = [
  { id: 'sync1', date: '2026-02-14', usersProcessed: 342, sessionsVerified: 1204, chainFailures: 0, duration: '12s', status: 'success' },
  { id: 'sync2', date: '2026-02-13', usersProcessed: 338, sessionsVerified: 1187, chainFailures: 1, duration: '14s', status: 'warning' },
  { id: 'sync3', date: '2026-02-12', usersProcessed: 335, sessionsVerified: 1150, chainFailures: 0, duration: '11s', status: 'success' },
  { id: 'sync4', date: '2026-02-11', usersProcessed: 330, sessionsVerified: 1098, chainFailures: 0, duration: '10s', status: 'success' },
];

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
    render: (row: (typeof mockSyncs)[0]) => {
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
  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Sync Log</h1>
      <DataTable columns={columns} data={mockSyncs} keyField="id" />
    </div>
  );
}
