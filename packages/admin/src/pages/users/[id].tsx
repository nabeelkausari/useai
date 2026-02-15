import { useParams, Link } from 'react-router-dom';

export function UserDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div>
      <div className="mb-6">
        <Link to="/users" className="text-sm text-blue-600 hover:underline">
          &larr; Back to Users
        </Link>
      </div>

      <h1 className="mb-4 text-xl font-semibold text-gray-900">User Detail</h1>

      <div className="rounded-lg border border-gray-200 bg-white px-5 py-8 text-center">
        <p className="text-sm text-gray-500">
          User detail view &mdash; requires <code className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-mono">GET /api/admin/users/:id</code> endpoint
        </p>
        <p className="mt-2 text-xs text-gray-400">
          User ID: {id}
        </p>
      </div>
    </div>
  );
}
