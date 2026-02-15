import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DataTable } from '@/components/shared/data-table';

const mockUsers = [
  { id: 'u1', username: 'alice', email: 'alice@example.com', role: 'pro', totalHours: 142, streak: 23, verificationRate: 99.1, joined: '2025-09-12' },
  { id: 'u2', username: 'bob', email: 'bob@example.com', role: 'free', totalHours: 56, streak: 7, verificationRate: 97.4, joined: '2025-11-03' },
  { id: 'u3', username: 'carol', email: 'carol@example.com', role: 'pro', totalHours: 310, streak: 45, verificationRate: 100, joined: '2025-06-21' },
  { id: 'u4', username: 'dave', email: 'dave@example.com', role: 'free', totalHours: 18, streak: 3, verificationRate: 95.0, joined: '2026-01-15' },
];

const columns = [
  {
    key: 'username',
    header: 'Username',
    sortable: true,
    render: (row: (typeof mockUsers)[0]) => (
      <Link to={`/users/${row.id}`} className="font-medium text-blue-600 hover:underline">
        {row.username}
      </Link>
    ),
  },
  { key: 'email', header: 'Email', sortable: true },
  { key: 'role', header: 'Role', sortable: true },
  { key: 'totalHours', header: 'Total Hours', sortable: true },
  { key: 'streak', header: 'Streak', sortable: true },
  {
    key: 'verificationRate',
    header: 'Verification %',
    sortable: true,
    render: (row: (typeof mockUsers)[0]) => `${row.verificationRate}%`,
  },
  { key: 'joined', header: 'Joined', sortable: true },
];

export function UsersPage() {
  const [search, setSearch] = useState('');

  const filtered = mockUsers.filter(
    (u) =>
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()),
  );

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
