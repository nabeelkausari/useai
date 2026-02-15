import { useApi } from '@/lib/use-api';

interface HealthResponse {
  status: string;
  database: string;
  timestamp: string;
}

export function SystemPage() {
  const { data, loading, error } = useApi<HealthResponse>('/health');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const health = data ?? { status: 'unknown', database: 'unknown', timestamp: '' };
  const isHealthy = health.status === 'ok' || health.status === 'healthy';
  const isDbHealthy = health.database === 'connected' || health.database === 'ok' || health.database === 'healthy';

  const services = [
    {
      name: 'API Server',
      status: isHealthy ? 'healthy' : 'unhealthy',
    },
    {
      name: 'Database',
      status: isDbHealthy ? 'healthy' : 'unhealthy',
    },
  ];

  return (
    <div>
      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        System Health
      </h1>

      {health.timestamp && (
        <p className="mb-6 text-sm text-gray-500">
          Last checked: {new Date(health.timestamp).toLocaleString()}
        </p>
      )}

      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Services</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Service</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {services.map((s) => {
              const ok = s.status === 'healthy';
              return (
                <tr key={s.name} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{s.name}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
                        ok
                          ? 'bg-green-100 text-green-700'
                          : 'bg-red-100 text-red-700'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          ok ? 'bg-green-500' : 'bg-red-500'
                        }`}
                      />
                      {s.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
