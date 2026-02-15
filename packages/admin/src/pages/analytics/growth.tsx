import { Link } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ChartWrapper } from '@/components/shared/chart-wrapper';

const growthData = [
  { month: 'Sep', users: 120, retention: 68, syncRate: 89 },
  { month: 'Oct', users: 280, retention: 71, syncRate: 91 },
  { month: 'Nov', users: 490, retention: 69, syncRate: 92 },
  { month: 'Dec', users: 720, retention: 73, syncRate: 93 },
  { month: 'Jan', users: 980, retention: 72, syncRate: 94 },
  { month: 'Feb', users: 1247, retention: 75, syncRate: 94 },
];

export function GrowthAnalyticsPage() {
  return (
    <div>
      <div className="mb-6">
        <Link to="/analytics" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Analytics
        </Link>
      </div>

      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        Growth & Retention
      </h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartWrapper title="Total Users">
          <LineChart data={growthData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} />
            <Tooltip />
            <Line type="monotone" dataKey="users" stroke="#3b82f6" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ChartWrapper>

        <ChartWrapper title="Retention Rate (%)">
          <LineChart data={growthData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} domain={[60, 80]} />
            <Tooltip />
            <Line type="monotone" dataKey="retention" stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ChartWrapper>

        <ChartWrapper title="Sync Rate (%)">
          <LineChart data={growthData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 12 }} />
            <YAxis tick={{ fontSize: 12 }} domain={[85, 100]} />
            <Tooltip />
            <Line type="monotone" dataKey="syncRate" stroke="#f59e0b" strokeWidth={2} dot={{ r: 4 }} />
          </LineChart>
        </ChartWrapper>
      </div>
    </div>
  );
}
