import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ALL_TOOLS, TOOL_COLORS } from "@/lib/constants";

const TRENDING_LANGUAGES = [
  "TypeScript",
  "Python",
  "JavaScript",
  "Rust",
  "Go",
  "Java",
  "C++",
  "Ruby",
];

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-2 text-3xl font-bold font-[family-name:var(--font-display)]">
        Explore
      </h1>
      <p className="mb-10 text-text-muted">
        Discover supported AI tools and the developer community.
      </p>

      {/* Supported tools */}
      <section className="mb-12">
        <h2 className="mb-4 text-sm font-semibold text-text-secondary uppercase tracking-wider">
          Supported AI Tools
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_TOOLS.map((tool) => (
            <Card key={tool.id} className="group hover:border-border-accent transition-colors">
              <div className="flex items-start gap-3">
                <div
                  className="h-3 w-3 rounded-full mt-1 shrink-0"
                  style={{ backgroundColor: TOOL_COLORS[tool.id] || "#d4a04a" }}
                />
                <div>
                  <h3 className="font-semibold text-text-primary group-hover:text-accent transition-colors">
                    {tool.name}
                  </h3>
                  <p className="mt-1 text-sm text-text-muted">
                    {tool.description}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Trending languages */}
      <section className="mb-12">
        <h2 className="mb-4 text-sm font-semibold text-text-secondary uppercase tracking-wider">
          Trending Languages
        </h2>
        <div className="flex flex-wrap gap-2">
          {TRENDING_LANGUAGES.map((lang) => (
            <Badge key={lang} variant="accent">
              {lang}
            </Badge>
          ))}
        </div>
      </section>

      {/* CTA */}
      <Card className="text-center" glow>
        <h2 className="text-lg font-semibold font-[family-name:var(--font-display)] mb-2">
          Start tracking your AI workflow
        </h2>
        <p className="text-sm text-text-muted mb-4">
          Install the MCP server to begin capturing your sessions.
        </p>
        <div className="inline-block rounded-lg bg-bg-base border border-border px-4 py-2">
          <code className="text-sm font-[family-name:var(--font-mono)] text-accent">
            npx @devness/useai init
          </code>
        </div>
      </Card>
    </div>
  );
}
