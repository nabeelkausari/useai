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

const toolData = [
  { tool: 'Read', count: 4520 },
  { tool: 'Edit', count: 3890 },
  { tool: 'Bash', count: 3210 },
  { tool: 'Write', count: 2780 },
  { tool: 'Glob', count: 2150 },
  { tool: 'Grep', count: 1890 },
  { tool: 'WebFetch', count: 620 },
  { tool: 'WebSearch', count: 410 },
];

export function ToolsAnalyticsPage() {
  return (
    <div>
      <div className="mb-6">
        <Link to="/analytics" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Analytics
        </Link>
      </div>

      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        Tool Distribution
      </h1>

      <ChartWrapper title="Tool Usage (Last 7 Days)" height={400}>
        <BarChart data={toolData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis type="number" tick={{ fontSize: 12 }} />
          <YAxis dataKey="tool" type="category" tick={{ fontSize: 12 }} width={80} />
          <Tooltip />
          <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ChartWrapper>
    </div>
  );
}
