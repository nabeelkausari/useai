import { Card } from "@/components/ui/card";

export default function ExplorePage() {
  return (
    <div className="mx-auto max-w-4xl px-6 py-16">
      <h1 className="mb-2 text-3xl font-bold">Explore</h1>
      <p className="mb-8 text-gray-600">
        Discover trending tools and popular stacks in the AI development
        community.
      </p>

      <section className="mb-12">
        <h2 className="mb-4 text-xl font-semibold">Trending Tools</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {["Claude", "Cursor", "Copilot"].map((tool) => (
            <Card key={tool}>
              <h3 className="font-semibold">{tool}</h3>
              <p className="mt-1 text-sm text-gray-500">
                Usage data coming soon
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-xl font-semibold">Popular Stacks</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {["TypeScript + React", "Python + FastAPI", "Rust + Actix", "Go + Fiber"].map(
            (stack) => (
              <Card key={stack}>
                <h3 className="font-semibold">{stack}</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Stack analytics coming soon
                </p>
              </Card>
            )
          )}
        </div>
      </section>
    </div>
  );
}
