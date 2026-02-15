import { StatsCard } from '@/components/shared/stats-card';

const services = [
  { name: 'PostgreSQL', status: 'healthy', latency: '2ms', uptime: '99.99%' },
  { name: 'Redis', status: 'healthy', latency: '< 1ms', uptime: '99.99%' },
  { name: 'BullMQ Workers', status: 'healthy', latency: 'N/A', uptime: '99.95%' },
  { name: 'API Server', status: 'healthy', latency: '12ms', uptime: '99.98%' },
];

export function SystemPage() {
  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        System Health
      </h1>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatsCard label="API Uptime" value="99.98%" />
        <StatsCard label="Avg Response Time" value="12ms" />
        <StatsCard label="Active Connections" value="47" />
        <StatsCard label="Queue Depth" value="3" />
      </div>

      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Services</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Latency</th>
              <th className="px-4 py-3">Uptime</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {services.map((s) => (
              <tr key={s.name} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{s.name}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-700">{s.latency}</td>
                <td className="px-4 py-3 text-gray-700">{s.uptime}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
