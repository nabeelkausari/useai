import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

interface Alert {
  id: string;
  type: string;
  user: string;
  description: string;
  severity: string;
  date: string;
  resolved: boolean;
  [key: string]: unknown;
}

const severityStyles: Record<string, string> = {
  critical: 'bg-red-100 text-red-700',
  high: 'bg-orange-100 text-orange-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-blue-100 text-blue-700',
};

const columns = [
  {
    key: 'severity',
    header: 'Severity',
    sortable: true,
    render: (row: Alert) => (
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${severityStyles[row.severity] ?? ''}`}>
        {row.severity}
      </span>
    ),
  },
  { key: 'type', header: 'Type', sortable: true },
  { key: 'user', header: 'User', sortable: true },
  { key: 'description', header: 'Description', sortable: false },
  { key: 'date', header: 'Date', sortable: true },
  {
    key: 'resolved',
    header: 'Status',
    sortable: true,
    render: (row: Alert) => (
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
  const { data, loading, error } = useApi<Alert[]>('/alerts');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const alerts = data ?? [];

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Alerts</h1>
      {alerts.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
          No alerts — all clear
        </div>
      ) : (
        <DataTable columns={columns} data={alerts} keyField="id" />
      )}
    </div>
  );
}
