import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/', label: 'Dashboard', icon: '◉' },
  { to: '/users', label: 'Users', icon: '◎' },
  { to: '/sessions', label: 'Sessions', icon: '▣' },
  { to: '/milestones', label: 'Milestones', icon: '◆' },
  { to: '/syncs', label: 'Syncs', icon: '⟳' },
  { to: '/leaderboard', label: 'Leaderboard', icon: '▲' },
  { to: '/analytics', label: 'Analytics', icon: '◧' },
  { to: '/alerts', label: 'Alerts', icon: '▽' },
  { to: '/system', label: 'System', icon: '⚙' },
];

export function Sidebar() {
  return (
    <aside className="flex h-screen w-60 flex-col bg-gray-900 text-gray-300">
      <div className="flex h-14 items-center px-5">
        <span className="text-lg font-bold text-white">useai</span>
        <span className="ml-1.5 rounded bg-blue-600 px-1.5 py-0.5 text-xs font-medium text-white">
          admin
        </span>
      </div>

      <nav className="mt-2 flex-1 space-y-0.5 px-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                isActive
                  ? 'bg-gray-800 text-white'
                  : 'hover:bg-gray-800/60 hover:text-white'
              }`
            }
          >
            <span className="text-base">{item.icon}</span>
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-gray-800 p-4 text-xs text-gray-500">
        v0.2.0
      </div>
    </aside>
  );
}
