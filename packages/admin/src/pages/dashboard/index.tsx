import { useApi } from '@/lib/use-api';
import { StatsCard } from '@/components/shared/stats-card';

interface DashboardData {
  users: number;
  sessions: number;
  milestones: number;
  syncs: number;
  total_hours: number;
  active_alerts: number;
}

export function DashboardPage() {
  const { data, loading, error } = useApi<DashboardData>('/dashboard');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const stats = data ?? { users: 0, sessions: 0, milestones: 0, syncs: 0, total_hours: 0, active_alerts: 0 };

  const metrics = [
    { label: 'Total Users', value: stats.users },
    { label: 'Sessions', value: stats.sessions },
    { label: 'Milestones', value: stats.milestones },
    { label: 'Syncs', value: stats.syncs },
    { label: 'Total Hours', value: stats.total_hours },
    { label: 'Active Alerts', value: stats.active_alerts },
  ];

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Dashboard</h1>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m) => (
          <StatsCard key={m.label} label={m.label} value={m.value} />
        ))}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Recent Activity</h2>
        </div>
        <div className="px-5 py-8 text-center text-sm text-gray-400">
          No recent activity
        </div>
      </div>
    </div>
  );
}
