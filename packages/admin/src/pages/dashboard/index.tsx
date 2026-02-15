import { StatsCard } from '@/components/shared/stats-card';

const metrics = [
  { label: 'Total Users', value: '1,247', trend: { value: 12, positive: true } },
  { label: 'Daily Active', value: '342', trend: { value: 5, positive: true } },
  { label: 'Sync Rate', value: '94.2%', trend: { value: 1.3, positive: true } },
  { label: 'Verification %', value: '98.7%', trend: { value: 0.2, positive: true } },
  { label: 'Queue Depth', value: '3', trend: { value: -15, positive: true } },
];

const recentActivity = [
  { id: '1', action: 'User registered', detail: 'alice@example.com', time: '2 min ago' },
  { id: '2', action: 'Milestone flagged', detail: 'Contains project name', time: '8 min ago' },
  { id: '3', action: 'Sync completed', detail: '47 sessions verified', time: '15 min ago' },
  { id: '4', action: 'Alert triggered', detail: 'Anomalous session duration', time: '23 min ago' },
  { id: '5', action: 'User upgraded', detail: 'bob@example.com → Pro', time: '1 hr ago' },
];

export function DashboardPage() {
  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Dashboard</h1>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {metrics.map((m) => (
          <StatsCard key={m.label} {...m} />
        ))}
      </div>

      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Recent Activity</h2>
        </div>
        <ul className="divide-y divide-gray-100">
          {recentActivity.map((a) => (
            <li key={a.id} className="flex items-center justify-between px-5 py-3">
              <div>
                <span className="text-sm font-medium text-gray-900">
                  {a.action}
                </span>
                <span className="ml-2 text-sm text-gray-500">{a.detail}</span>
              </div>
              <span className="text-xs text-gray-400">{a.time}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
