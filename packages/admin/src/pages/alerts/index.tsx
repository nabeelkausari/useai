import { DataTable } from '@/components/shared/data-table';

const mockAlerts = [
  { id: 'a1', type: 'anomaly', user: 'frank', description: 'Session duration 480 min (3x average)', severity: 'high', date: '2026-02-14', resolved: false },
  { id: 'a2', type: 'chain', user: 'grace', description: 'Hash chain verification failed on sync', severity: 'critical', date: '2026-02-13', resolved: false },
  { id: 'a3', type: 'anomaly', user: 'henry', description: 'Tool call count 200+ in 15 min session', severity: 'medium', date: '2026-02-12', resolved: true },
  { id: 'a4', type: 'privacy', user: 'carol', description: 'Milestone contains possible PII', severity: 'medium', date: '2026-02-11', resolved: true },
];

const columns = [
  {
    key: 'severity',
    header: 'Severity',
    sortable: true,
    render: (row: (typeof mockAlerts)[0]) => {
      const styles: Record<string, string> = {
        critical: 'bg-red-100 text-red-700',
        high: 'bg-orange-100 text-orange-700',
        medium: 'bg-yellow-100 text-yellow-700',
        low: 'bg-blue-100 text-blue-700',
      };
      return (
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${styles[row.severity]}`}>
          {row.severity}
        </span>
      );
    },
  },
  { key: 'type', header: 'Type', sortable: true },
  { key: 'user', header: 'User', sortable: true },
  { key: 'description', header: 'Description', sortable: false },
  { key: 'date', header: 'Date', sortable: true },
  {
    key: 'resolved',
    header: 'Status',
    sortable: true,
    render: (row: (typeof mockAlerts)[0]) => (
      <span
        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
          row.resolved
            ? 'bg-gray-100 text-gray-500'
            : 'bg-red-50 text-red-600'
        }`}
      >
        {row.resolved ? 'Resolved' : 'Open'}
      </span>
    ),
  },
];

export function AlertsPage() {
  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Alerts</h1>
      <DataTable columns={columns} data={mockAlerts} keyField="id" />
    </div>
  );
}
