interface StatsCardProps {
  label: string;
  value: string | number;
  trend?: { value: number; positive: boolean };
}

export function StatsCard({ label, value, trend }: StatsCardProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900">{value}</p>
      {trend && (
        <p
          className={`mt-1 text-sm ${trend.positive ? 'text-green-600' : 'text-red-600'}`}
        >
          {trend.positive ? '+' : ''}
          {trend.value}% from last week
        </p>
      )}
    </div>
  );
}
