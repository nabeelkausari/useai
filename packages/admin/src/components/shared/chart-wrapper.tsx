import { ResponsiveContainer } from 'recharts';

interface ChartWrapperProps {
  title: string;
  children: React.ReactNode;
  height?: number;
}

export function ChartWrapper({
  title,
  children,
  height = 300,
}: ChartWrapperProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <h3 className="mb-4 text-sm font-medium text-gray-700">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  );
}
