import { useParams, Link } from 'react-router-dom';
import { StatsCard } from '@/components/shared/stats-card';

const mockUser = {
  id: 'u1',
  username: 'alice',
  email: 'alice@example.com',
  role: 'pro',
  totalHours: 142,
  streak: 23,
  verificationRate: 99.1,
  joined: '2025-09-12',
  chainValid: true,
  sessions: [
    { id: 's1', date: '2026-02-14', duration: 45, tools: 12, verified: true },
    { id: 's2', date: '2026-02-13', duration: 62, tools: 18, verified: true },
    { id: 's3', date: '2026-02-12', duration: 30, tools: 8, verified: true },
  ],
  milestones: [
    { id: 'm1', description: 'Built a REST API with pagination', published: true },
    { id: 'm2', description: 'Implemented OAuth2 flow', published: true },
  ],
};

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div>
      <div className="mb-6">
        <Link to="/users" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Users
        </Link>
      </div>

      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">
            {mockUser.username}
          </h1>
          <p className="text-sm text-gray-500">
            {mockUser.email} &middot; ID: {id}
          </p>
        </div>
        <div className="flex gap-2">
          <button className="rounded-md bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700">
            Change Tier
          </button>
          <button className="rounded-md border border-red-300 px-3 py-1.5 text-sm text-red-600 hover:bg-red-50">
            Ban User
          </button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatsCard label="Total Hours" value={mockUser.totalHours} />
        <StatsCard label="Streak" value={`${mockUser.streak} days`} />
        <StatsCard label="Verification" value={`${mockUser.verificationRate}%`} />
        <StatsCard
          label="Chain Status"
          value={mockUser.chainValid ? 'Valid' : 'Broken'}
        />
      </div>

      <div className="mb-6 rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Recent Sessions</h2>
        </div>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Duration (min)</th>
              <th className="px-4 py-3">Tools</th>
              <th className="px-4 py-3">Verified</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {mockUser.sessions.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-gray-700">{s.date}</td>
                <td className="px-4 py-3 text-gray-700">{s.duration}</td>
                <td className="px-4 py-3 text-gray-700">{s.tools}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      s.verified
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {s.verified ? 'Yes' : 'No'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-medium text-gray-700">Milestones</h2>
        </div>
        <ul className="divide-y divide-gray-100">
          {mockUser.milestones.map((m) => (
            <li key={m.id} className="flex items-center justify-between px-5 py-3">
              <span className="text-sm text-gray-700">{m.description}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                  m.published
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {m.published ? 'Published' : 'Draft'}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
