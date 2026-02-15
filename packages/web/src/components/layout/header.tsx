"use client";

import Link from "next/link";
import { useAuthStore } from "@/store/auth-store";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { useState, useRef, useEffect } from "react";

export function Header() {
  const { user, clearAuth } = useAuthStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="border-b border-border bg-bg-base/80 backdrop-blur-sm sticky top-0 z-40">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link
          href="/"
          className="text-xl font-bold font-[family-name:var(--font-display)]"
        >
          useai<span className="text-accent">.dev</span>
        </Link>

        <nav className="flex items-center gap-6">
          <Link
            href="/leaderboard"
            className="text-sm font-medium text-text-muted hover:text-text-primary transition-colors"
          >
            Leaderboard
          </Link>
          <Link
            href="/explore"
            className="text-sm font-medium text-text-muted hover:text-text-primary transition-colors"
          >
            Explore
          </Link>

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="cursor-pointer"
              >
                <Avatar
                  src={user.avatar_url}
                  name={user.display_name || user.username || user.email}
                  size="sm"
                />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 rounded-lg border border-border bg-bg-surface-1 py-1 shadow-xl">
                  <Link
                    href="/dashboard"
                    className="block px-4 py-2 text-sm text-text-secondary hover:bg-bg-surface-2 hover:text-text-primary"
                    onClick={() => setMenuOpen(false)}
                  >
                    Dashboard
                  </Link>
                  <Link
                    href="/dashboard/settings"
                    className="block px-4 py-2 text-sm text-text-secondary hover:bg-bg-surface-2 hover:text-text-primary"
                    onClick={() => setMenuOpen(false)}
                  >
                    Settings
                  </Link>
                  <hr className="my-1 border-border" />
                  <button
                    onClick={() => {
                      clearAuth();
                      setMenuOpen(false);
                    }}
                    className="block w-full px-4 py-2 text-left text-sm text-text-muted hover:bg-bg-surface-2 hover:text-error cursor-pointer"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link href="/login">
              <Button variant="outline" size="sm">
                Sign in
              </Button>
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
