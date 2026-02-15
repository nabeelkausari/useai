import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApi } from '@/lib/use-api';
import { StatsCard } from '@/components/shared/stats-card';
import { ChartWrapper } from '@/components/shared/chart-wrapper';

interface DailyEntry {
  date: string;
  activeUsers: number;
  totalSeconds: number;
}

interface AnalyticsResponse {
  daily_active: DailyEntry[];
  language_breakdown: Record<string, number>;
}

const subPages = [
  { to: '/analytics/tools', label: 'Tool Distribution' },
  { to: '/analytics/languages', label: 'Language Usage' },
  { to: '/analytics/growth', label: 'Growth & Retention' },
];

export function AnalyticsPage() {
  const { data, loading, error } = useApi<AnalyticsResponse>('/analytics');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const daily = data?.daily_active ?? [];
  const totalUsers = daily.reduce((sum, d) => sum + d.activeUsers, 0);
  const totalSeconds = daily.reduce((sum, d) => sum + d.totalSeconds, 0);
  const avgSessionMinutes =
    totalUsers > 0 ? Math.round(totalSeconds / totalUsers / 60) : 0;

  const chartData = daily.map((d) => ({
    date: d.date,
    activeUsers: d.activeUsers,
    totalHours: Math.round((d.totalSeconds / 3600) * 10) / 10,
  }));

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">Analytics</h1>

      <div className="mb-6 flex gap-2">
        {subPages.map((p) => (
          <Link
            key={p.to}
            to={p.to}
            className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            {p.label}
          </Link>
        ))}
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatsCard
          label="Avg Session Duration"
          value={totalUsers > 0 ? `${avgSessionMinutes} min` : '-'}
        />
        <StatsCard
          label="Total Active Users (period)"
          value={totalUsers}
        />
        <StatsCard
          label="Total Hours (period)"
          value={totalSeconds > 0 ? `${Math.round(totalSeconds / 3600)}h` : '-'}
        />
      </div>

      {daily.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
          No analytics data yet
        </div>
      ) : (
        <ChartWrapper title="Daily Active Users & Total Hours">
          <AreaChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="date" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Area type="monotone" dataKey="activeUsers" stroke="#3b82f6" fill="#93c5fd" fillOpacity={0.3} />
            <Area type="monotone" dataKey="totalHours" stroke="#10b981" fill="#6ee7b7" fillOpacity={0.3} />
          </AreaChart>
        </ChartWrapper>
      )}
    </div>
  );
}
