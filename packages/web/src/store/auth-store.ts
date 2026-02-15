import { create } from "zustand";
import { apiFetch } from "@/lib/api-client";

interface User {
  id: string;
  email: string;
  username?: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  role: string;
}

interface AuthState {
  token: string | null;
  user: User | null;
  loading: boolean;
  setAuth: (token: string, user: User) => void;
  clearAuth: () => void;
  fetchUser: () => Promise<void>;
  hydrate: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  loading: true,

  setAuth: (token, user) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("useai_token", token);
    }
    set({ token, user, loading: false });
  },

  clearAuth: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("useai_token");
    }
    set({ token: null, user: null, loading: false });
  },

  fetchUser: async () => {
    const res = await apiFetch<User>("/api/users/me");
    if (res.success && res.data) {
      set({ user: res.data });
    } else {
      get().clearAuth();
    }
  },

  hydrate: async () => {
    if (typeof window === "undefined") {
      set({ loading: false });
      return;
    }
    const token = localStorage.getItem("useai_token");
    if (!token) {
      set({ loading: false });
      return;
    }
    set({ token });
    try {
      await get().fetchUser();
    } catch {
      get().clearAuth();
    }
    set({ loading: false });
  },
}));
