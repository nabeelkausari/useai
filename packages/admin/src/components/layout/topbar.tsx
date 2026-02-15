import { useAdminStore } from '@/store/admin-store';

export function Topbar() {
  const { user, clearAuth } = useAdminStore();

  return (
    <header className="flex h-14 items-center justify-between border-b border-gray-200 bg-white px-6">
      <div className="relative">
        <input
          type="text"
          placeholder="Search..."
          className="w-72 rounded-md border border-gray-300 bg-gray-50 px-3 py-1.5 text-sm outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
        />
      </div>

      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-600">{user?.email ?? 'Admin'}</span>
        <button
          onClick={clearAuth}
          className="rounded-md px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100"
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
