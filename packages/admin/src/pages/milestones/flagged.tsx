import { Link } from 'react-router-dom';
import { useApi } from '@/lib/use-api';

interface FlaggedMilestone {
  id: string;
  user: string;
  description: string;
  reason: string;
  date: string;
}

export function FlaggedMilestonesPage() {
  const { data, loading, error } = useApi<FlaggedMilestone[]>('/milestones?flagged=true');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const flagged = data ?? [];

  return (
    <div>
      <div className="mb-6">
        <Link to="/milestones" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Milestones
        </Link>
      </div>

      <h1 className="mb-6 text-xl font-semibold text-gray-900">
        Flagged Milestones
      </h1>

      {flagged.length === 0 ? (
        <div className="p-8 text-center text-gray-400">No flagged milestones</div>
      ) : (
        <div className="space-y-4">
          {flagged.map((m) => (
            <div
              key={m.id}
              className="rounded-lg border border-red-200 bg-white p-5"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-900">{m.user}</span>
                <span className="text-xs text-gray-400">{m.date}</span>
              </div>
              <p className="mb-2 text-sm text-gray-700">{m.description}</p>
              <p className="mb-4 text-xs text-red-600">Flag reason: {m.reason}</p>
              <div className="flex gap-2">
                <button className="rounded-md bg-green-600 px-3 py-1.5 text-sm text-white hover:bg-green-700">
                  Approve
                </button>
                <button className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">
                  Edit
                </button>
                <button className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
                  Unpublish
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
