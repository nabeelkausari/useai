import { List, BarChart3 } from 'lucide-react';
import type { ActiveTab } from '../store';

interface TabBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
}

const tabs: { id: ActiveTab; label: string; icon: typeof List }[] = [
  { id: 'sessions', label: 'Sessions', icon: List },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
];

export function TabBar({ activeTab, onTabChange }: TabBarProps) {
  return (
    <div className="sticky top-0 z-20 bg-bg-base/80 backdrop-blur-md pt-2 pb-1 -mx-1 px-1">
      <div className="flex gap-1 p-1 rounded-lg bg-bg-surface-1 border border-border/50">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              className={`
                flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200
                ${isActive
                  ? 'bg-accent text-white shadow-[0_0_12px_rgba(99,102,241,0.3)]'
                  : 'text-text-muted hover:text-text-primary hover:bg-bg-surface-2'
                }
              `}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
