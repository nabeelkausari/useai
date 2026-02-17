import { create } from 'zustand';
import type { SessionSeal, Milestone, LocalConfig, HealthInfo } from './lib/api';
import { fetchSessions, fetchMilestones, fetchConfig, fetchHealth } from './lib/api';

export type TimeScale = '15m' | '30m' | '1h' | '12h' | '24h' | '7d' | '30d';

export const SCALE_MS: Record<TimeScale, number> = {
  '15m': 15 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '12h': 12 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
  '30d': 30 * 24 * 60 * 60 * 1000,
};

export interface Filters {
  category: string;
  client: string;
  project: string;
  language: string;
}

export type ActiveTab = 'sessions' | 'insights';

export interface DashboardState {
  sessions: SessionSeal[];
  milestones: Milestone[];
  config: LocalConfig | null;
  health: HealthInfo | null;
  loading: boolean;
  timeTravelTime: number | null; // null = live
  timeScale: TimeScale;
  filters: Filters;
  activeTab: ActiveTab;

  loadAll: () => Promise<void>;
  loadHealth: () => Promise<void>;
  setTimeTravelTime: (t: number | null) => void;
  setTimeScale: (s: TimeScale) => void;
  setFilter: (key: keyof Filters, value: string) => void;
  setActiveTab: (tab: ActiveTab) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  sessions: [],
  milestones: [],
  config: null,
  health: null,
  loading: true,
  timeTravelTime: null,
  timeScale: (() => {
    try {
      const saved = localStorage.getItem('useai-time-scale');
      const valid: TimeScale[] = ['15m', '30m', '1h', '12h', '24h', '7d', '30d'];
      if (saved && valid.includes(saved as TimeScale)) return saved as TimeScale;
    } catch { /* ignore */ }
    return '1h' as TimeScale;
  })(),
  filters: { category: 'all', client: 'all', project: 'all', language: 'all' },
  activeTab: (() => {
    try {
      const saved = localStorage.getItem('useai-active-tab');
      if (saved === 'sessions' || saved === 'insights') return saved;
    } catch { /* ignore */ }
    return 'sessions' as ActiveTab;
  })(),

  loadAll: async () => {
    try {
      const [sessions, milestones, config] = await Promise.all([
        fetchSessions(),
        fetchMilestones(),
        fetchConfig(),
      ]);
      set({ sessions, milestones, config, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  loadHealth: async () => {
    try {
      const health = await fetchHealth();
      set({ health });
    } catch { /* ignore */ }
  },

  setTimeTravelTime: (t) => set({ timeTravelTime: t }),

  setTimeScale: (s) => {
    try { localStorage.setItem('useai-time-scale', s); } catch { /* ignore */ }
    set({ timeScale: s });
  },

  setFilter: (key, value) =>
    set((state) => ({ filters: { ...state.filters, [key]: value } })),

  setActiveTab: (tab) => {
    try { localStorage.setItem('useai-active-tab', tab); } catch { /* ignore */ }
    set({ activeTab: tab });
  },
}));
