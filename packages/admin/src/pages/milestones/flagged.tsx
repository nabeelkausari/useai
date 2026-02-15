import { Link } from 'react-router-dom';

const flaggedMilestones = [
  { id: 'm3', user: 'carol', description: 'Set up CI/CD pipeline for AcmeCorp', reason: 'Contains company name', date: '2026-02-12' },
  { id: 'm5', user: 'eve', description: 'Fixed auth bug in secret-project repo', reason: 'Contains project reference', date: '2026-02-10' },
];

export function FlaggedMilestonesPage() {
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

      <div className="space-y-4">
        {flaggedMilestones.map((m) => (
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
    </div>
  );
}
