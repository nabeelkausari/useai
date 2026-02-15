import { DataTable } from '@/components/shared/data-table';

const mockSessions = [
  { id: 's1', user: 'alice', client: 'claude-code', date: '2026-02-14', duration: 45, tools: 12, tier: 'verified', verified: true },
  { id: 's2', user: 'bob', client: 'cursor', date: '2026-02-14', duration: 30, tools: 8, tier: 'basic', verified: true },
  { id: 's3', user: 'carol', client: 'claude-code', date: '2026-02-13', duration: 90, tools: 34, tier: 'verified', verified: true },
  { id: 's4', user: 'dave', client: 'windsurf', date: '2026-02-13', duration: 15, tools: 4, tier: 'basic', verified: false },
];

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
    render: (row: (typeof mockSessions)[0]) => (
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
  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Sessions</h1>
      <DataTable columns={columns} data={mockSessions} keyField="id" />
    </div>
  );
}
