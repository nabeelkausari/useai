"use client";

import { Card } from "@/components/ui/card";
import { PageTransition } from "@/components/ui/page-transition";

export default function TokensPage() {
  return (
    <PageTransition>
      <h1 className="mb-6 text-2xl font-bold font-[family-name:var(--font-display)]">
        Keys & Verification
      </h1>

      <div className="space-y-6">
        <Card>
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">
            How it works
          </h2>
          <p className="text-sm text-text-muted leading-relaxed mb-4">
            useai uses Ed25519 keypairs to cryptographically sign your session data.
            Every record is sealed with a hash chain, making stats tamper-proof. Your
            private key never leaves your machine.
          </p>
          <div className="space-y-2 text-sm text-text-muted">
            <p>
              <span className="text-accent font-medium">1.</span> The CLI generates a
              keypair locally during setup
            </p>
            <p>
              <span className="text-accent font-medium">2.</span> Sessions are signed
              with your private key
            </p>
            <p>
              <span className="text-accent font-medium">3.</span> The public key is
              registered with useai.dev for verification
            </p>
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">
            Setup
          </h2>
          <p className="text-sm text-text-muted mb-4">
            Run this command to set up the MCP server and register your key:
          </p>
          <div className="rounded-lg bg-bg-base border border-border px-4 py-3">
            <code className="text-sm font-[family-name:var(--font-mono)] text-accent">
              npx @devness/useai init
            </code>
          </div>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-3">
            Status
          </h2>
          <p className="text-sm text-text-muted">
            Key registration status will be shown here once your public key is registered.
          </p>
        </Card>
      </div>
    </PageTransition>
  );
}
