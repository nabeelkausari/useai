import { Link } from 'react-router-dom';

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

      <div className="rounded-lg border border-gray-200 bg-white px-4 py-12 text-center text-gray-400">
        Tool distribution analytics — data will populate as users sync sessions.
      </div>
    </div>
  );
}
