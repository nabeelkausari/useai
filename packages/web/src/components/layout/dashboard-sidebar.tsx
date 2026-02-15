"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";

const navItems = [
  { label: "Overview", href: "/dashboard" },
  { label: "Settings", href: "/dashboard/settings" },
  { label: "Keys", href: "/dashboard/tokens" },
];

export function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-48 shrink-0">
      <nav className="space-y-1">
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-bg-surface-2 text-accent"
                  : "text-text-muted hover:bg-bg-surface-1 hover:text-text-secondary",
              )}
            >
              {active && (
                <span className="mr-2 h-4 w-0.5 rounded-full bg-accent" />
              )}
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
