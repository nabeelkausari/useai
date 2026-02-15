import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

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
    title: "Profiles",
    description:
      "Share your AI development journey. Show your streaks, tools, and milestones.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-5xl px-6 py-20">
      <section className="mb-20 text-center">
        <h1 className="mb-6 text-5xl font-bold tracking-tight">
          This is how I{" "}
          <span className="text-blue-600">UseAI</span>
        </h1>
        <p className="mx-auto mb-8 max-w-2xl text-lg text-gray-600">
          Track your AI-assisted development sessions. Measure your workflow.
          Build your developer profile. All local-first with cryptographic
          integrity.
        </p>
        <div className="mb-8 rounded-lg bg-gray-950 px-6 py-4 text-left font-mono text-sm text-gray-100 inline-block">
          <p className="text-gray-400"># Install the MCP server</p>
          <p>npx @devness/useai init</p>
        </div>
        <div className="flex justify-center gap-4">
          <Button variant="primary">Get Started</Button>
          <Button variant="outline">View on GitHub</Button>
        </div>
      </section>

      <section>
        <h2 className="mb-8 text-center text-3xl font-bold">Features</h2>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          {features.map((feature) => (
            <Card key={feature.title}>
              <h3 className="mb-2 text-lg font-semibold">{feature.title}</h3>
              <p className="text-gray-600">{feature.description}</p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
