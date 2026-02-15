import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '@/lib/use-api';
import { DataTable } from '@/components/shared/data-table';

interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: string;
  createdAt: string;
  [key: string]: unknown;
}

const columns = [
  {
    key: 'username',
    header: 'Username',
    sortable: true,
    render: (row: User) => (
      <Link to={`/users/${row.id}`} className="font-medium text-blue-600 hover:underline">
        {row.username}
      </Link>
    ),
  },
  { key: 'email', header: 'Email', sortable: true },
  { key: 'displayName', header: 'Display Name', sortable: true },
  { key: 'role', header: 'Role', sortable: true },
  { key: 'createdAt', header: 'Joined', sortable: true },
];

export function UsersPage() {
  const { data, loading, error } = useApi<User[]>('/users');
  const [search, setSearch] = useState('');

  if (loading) return <div className="p-8 text-center text-gray-500">Loading...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Failed to load: {error}</div>;

  const users = data ?? [];

  const filtered = users.filter(
    (u) =>
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()),
  );

  if (users.length === 0) {
    return (
      <div>
        <h1 className="mb-6 text-xl font-semibold text-gray-900">Users</h1>
        <div className="p-8 text-center text-gray-400">No users registered yet</div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Users</h1>
        <input
          type="text"
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-blue-500"
        />
      </div>

      <DataTable columns={columns} data={filtered} keyField="id" />
    </div>
  );
}
