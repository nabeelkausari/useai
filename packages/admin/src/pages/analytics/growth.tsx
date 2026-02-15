import { Link } from 'react-router-dom';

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

      <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
        Growth & retention analytics — data will populate over time as the platform gains users.
      </div>
    </div>
  );
}
