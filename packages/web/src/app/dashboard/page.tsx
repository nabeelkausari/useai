"use client";

import { Card } from "@/components/ui/card";

const statCards = [
  { label: "Total Sessions", value: "--" },
  { label: "Hours This Week", value: "--" },
  { label: "Current Streak", value: "--" },
  { label: "Tools Used", value: "--" },
];

export default function DashboardPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold">Dashboard</h1>

      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => (
          <Card key={stat.label}>
            <p className="text-sm text-gray-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold">{stat.value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-2 text-lg font-semibold">Recent Activity</h2>
        <p className="text-gray-500">
          Your recent sessions will appear here once you start tracking.
        </p>
      </Card>
    </div>
  );
}
