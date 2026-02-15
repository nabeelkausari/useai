import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { useApi } from '@/lib/use-api';
import { ChartWrapper } from '@/components/shared/chart-wrapper';

interface AnalyticsResponse {
  daily_active: Array<{ date: string; activeUsers: number; totalSeconds: number }>;
  language_breakdown: Record<string, number>;
}

export function LanguagesAnalyticsPage() {
  const { data, loading, error } = useApi<AnalyticsResponse>('/analytics');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const breakdown = data?.language_breakdown ?? {};
  const langData = Object.entries(breakdown)
    .map(([language, sessions]) => ({ language, sessions }))
    .sort((a, b) => b.sessions - a.sessions);

  return (
    <div>
      <div className="mb-6">
        <Link to="/analytics" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Analytics
        </Link>
      </div>

      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        Language Usage
      </h1>

      {langData.length === 0 ? (
        <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
          No language data yet
        </div>
      ) : (
        <ChartWrapper title="Sessions by Language" height={400}>
          <BarChart data={langData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis type="number" tick={{ fontSize: 12 }} />
            <YAxis dataKey="language" type="category" tick={{ fontSize: 12 }} width={90} />
            <Tooltip />
            <Bar dataKey="sessions" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ChartWrapper>
      )}
    </div>
  );
}
