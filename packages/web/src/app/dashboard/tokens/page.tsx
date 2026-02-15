"use client";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function TokensPage() {
  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">API Tokens</h1>
        <Button variant="primary">Create Token</Button>
      </div>

      <Card>
        <p className="text-gray-500">
          No API tokens yet. Create one to sync your local stats with useai.dev.
        </p>
      </Card>
    </div>
  );
}
