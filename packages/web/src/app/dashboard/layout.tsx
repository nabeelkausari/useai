"use client";

import { useEffect, useState } from "react";
import { isAuthenticated } from "@/lib/auth";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    setAuthed(isAuthenticated());
  }, []);

  if (authed === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-gray-500">Loading...</p>
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <h2 className="mb-2 text-2xl font-bold">Sign in required</h2>
          <p className="text-gray-600">
            Please sign in to access your dashboard.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <nav className="mb-8 flex gap-6 border-b border-gray-200 pb-4">
        <a href="/dashboard" className="text-sm font-medium text-gray-900 hover:text-blue-600">
          Overview
        </a>
        <a href="/dashboard/settings" className="text-sm font-medium text-gray-500 hover:text-blue-600">
          Settings
        </a>
        <a href="/dashboard/tokens" className="text-sm font-medium text-gray-500 hover:text-blue-600">
          API Tokens
        </a>
      </nav>
      {children}
    </div>
  );
}
