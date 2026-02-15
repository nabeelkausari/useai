import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { StatsCard } from '@/components/shared/stats-card';
import { ChartWrapper } from '@/components/shared/chart-wrapper';

const dailyData = [
  { date: '02/09', sessions: 280, users: 190 },
  { date: '02/10', sessions: 310, users: 205 },
  { date: '02/11', sessions: 295, users: 198 },
  { date: '02/12', sessions: 340, users: 220 },
  { date: '02/13', sessions: 360, users: 235 },
  { date: '02/14', sessions: 380, users: 245 },
  { date: '02/15', sessions: 342, users: 230 },
];

const subPages = [
  { to: '/analytics/tools', label: 'Tool Distribution' },
  { to: '/analytics/languages', label: 'Language Usage' },
  { to: '/analytics/growth', label: 'Growth & Retention' },
];

export function AnalyticsPage() {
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
        <StatsCard label="Avg Session Duration" value="42 min" trend={{ value: 8, positive: true }} />
        <StatsCard label="Avg Tools/Session" value="14.2" trend={{ value: 3, positive: true }} />
        <StatsCard label="7-day Retention" value="72%" trend={{ value: 2, positive: true }} />
      </div>

      <ChartWrapper title="Daily Sessions & Active Users">
        <AreaChart data={dailyData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="date" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip />
          <Area type="monotone" dataKey="sessions" stroke="#3b82f6" fill="#93c5fd" fillOpacity={0.3} />
          <Area type="monotone" dataKey="users" stroke="#10b981" fill="#6ee7b7" fillOpacity={0.3} />
        </AreaChart>
      </ChartWrapper>
    </div>
  );
}
