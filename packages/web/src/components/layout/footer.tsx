import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-gray-200 py-10">
      <div className="mx-auto max-w-5xl px-6">
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
          <p className="text-sm text-gray-500">
            useai.dev &mdash; Track your AI-assisted development.
          </p>
          <nav className="flex gap-6">
            <Link
              href="/leaderboard"
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Leaderboard
            </Link>
            <Link
              href="/explore"
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Explore
            </Link>
            <a
              href="https://github.com/devness/useai"
              className="text-sm text-gray-500 hover:text-gray-700"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
