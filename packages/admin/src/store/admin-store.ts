import { create } from 'zustand';

interface AdminUser {
  id: string;
  email: string;
  role: string;
}

interface AdminState {
  token: string | null;
  user: AdminUser | null;
  sidebarOpen: boolean;
  filters: Record<string, string>;

  setAuth: (token: string, user: AdminUser) => void;
  clearAuth: () => void;
  toggleSidebar: () => void;
  setFilter: (key: string, value: string) => void;
  clearFilters: () => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  token: localStorage.getItem('admin_token'),
  user: null,
  sidebarOpen: true,
  filters: {},

  setAuth: (token, user) => {
    localStorage.setItem('admin_token', token);
    set({ token, user });
  },

  clearAuth: () => {
    localStorage.removeItem('admin_token');
    set({ token: null, user: null });
  },

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

  setFilter: (key, value) =>
    set((s) => ({ filters: { ...s.filters, [key]: value } })),

  clearFilters: () => set({ filters: {} }),
}));
