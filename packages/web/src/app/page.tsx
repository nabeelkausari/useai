import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ALL_TOOLS, TOOL_COLORS } from "@/lib/constants";
import { HeroTerminal } from "./hero-terminal";
import { FeatureCards } from "./feature-cards";

const features = [
  {
    title: "Local-first",
    description:
      "All data stays on your machine. Your stats, your milestones, your control.",
  },
  {
    title: "Ed25519 Signed",
    description:
      "Every record is cryptographically signed with a hash chain. Tamper-proof by design.",
  },
  {
    title: "Auto-sync",
    description:
      "Optionally sync your stats to useai.dev for public profiles and leaderboards.",
  },
  {
    title: "Profiles & Leaderboard",
    description:
      "Share your AI development journey. Show your streaks, tools, and milestones.",
  },
];

const steps = [
  {
    number: "1",
    title: "Install",
    description: "Run npx @devness/useai init to set up the MCP server in your AI tool.",
  },
  {
    number: "2",
    title: "Code",
    description: "Work with your AI tools as usual. Sessions are tracked and signed automatically.",
  },
  {
    number: "3",
    title: "Share",
    description: "Sync your stats to useai.dev. Build your profile and join the leaderboard.",
  },
];

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="mx-auto max-w-5xl px-6 pt-20 pb-16 text-center">
        <h1 className="mb-6 text-5xl sm:text-6xl font-bold tracking-tight font-[family-name:var(--font-display)]">
          This is how I{" "}
          <span className="text-accent">UseAI</span>
          <span className="text-accent">.</span>
        </h1>
        <p className="mx-auto mb-10 max-w-2xl text-lg text-text-secondary">
          Track your AI-assisted development sessions. Measure your workflow.
          Build your developer profile. All local-first with cryptographic
          integrity.
        </p>

        {/* Terminal mockup */}
        <HeroTerminal />

        <div className="flex justify-center gap-4 mt-10">
          <Link href="/login">
            <Button size="lg">Get Started</Button>
          </Link>
          <a
            href="https://github.com/devness/useai"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="lg">
              View on GitHub
            </Button>
          </a>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="mb-10 text-center text-3xl font-bold font-[family-name:var(--font-display)]">
          Features
        </h2>
        <FeatureCards features={features} />
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h2 className="mb-10 text-center text-3xl font-bold font-[family-name:var(--font-display)]">
          How it works
        </h2>
        <div className="space-y-0">
          {steps.map((step, i) => (
            <div key={step.number} className="flex gap-6">
              <div className="flex flex-col items-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-accent bg-accent/10 text-accent font-bold font-[family-name:var(--font-mono)]">
                  {step.number}
                </div>
                {i < steps.length - 1 && (
                  <div className="w-px flex-1 bg-border my-1" />
                )}
              </div>
              <div className="pb-10">
                <h3 className="text-lg font-semibold text-text-primary mb-1">
                  {step.title}
                </h3>
                <p className="text-sm text-text-muted">{step.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Supported tools */}
      <section className="mx-auto max-w-5xl px-6 py-16">
        <h2 className="mb-8 text-center text-3xl font-bold font-[family-name:var(--font-display)]">
          Works with your tools
        </h2>
        <div className="flex flex-wrap justify-center gap-4">
          {ALL_TOOLS.map((tool) => (
            <div
              key={tool.id}
              className="flex items-center gap-2 rounded-lg border border-border bg-bg-surface-1 px-4 py-2.5"
            >
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: TOOL_COLORS[tool.id] || "#d4a04a" }}
              />
              <span className="text-sm font-medium text-text-secondary">
                {tool.name}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="mx-auto max-w-3xl px-6 py-20 text-center">
        <Card glow className="py-10">
          <h2 className="text-2xl font-bold font-[family-name:var(--font-display)] mb-3">
            Start tracking your AI workflow
          </h2>
          <p className="text-text-muted mb-6">
            Join developers who measure and share their AI-assisted coding.
          </p>
          <Link href="/login">
            <Button size="lg">Get Started</Button>
          </Link>
        </Card>
      </section>
    </div>
  );
}
