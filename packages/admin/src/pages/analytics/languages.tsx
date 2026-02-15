import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { ChartWrapper } from '@/components/shared/chart-wrapper';

const langData = [
  { language: 'TypeScript', sessions: 2840 },
  { language: 'Python', sessions: 1920 },
  { language: 'Rust', sessions: 680 },
  { language: 'Go', sessions: 540 },
  { language: 'JavaScript', sessions: 420 },
  { language: 'Java', sessions: 310 },
  { language: 'C++', sessions: 180 },
  { language: 'Other', sessions: 290 },
];

export function LanguagesAnalyticsPage() {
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

      <ChartWrapper title="Sessions by Language (Last 30 Days)" height={400}>
        <BarChart data={langData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis dataKey="language" type="category" tick={{ fontSize: 12 }} width={90} />
          <Tooltip />
          <Bar dataKey="sessions" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ChartWrapper>
    </div>
  );
}
