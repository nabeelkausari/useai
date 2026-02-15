import Link from "next/link";
import { Button } from "@/components/ui/button";

export function Header() {
  return (
    <header className="border-b border-gray-200">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
        <Link href="/" className="text-xl font-bold">
          useai<span className="text-blue-600">.dev</span>
        </Link>

        <nav className="flex items-center gap-6">
          <Link
            href="/leaderboard"
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Leaderboard
          </Link>
          <Link
            href="/explore"
            className="text-sm font-medium text-gray-600 hover:text-gray-900"
          >
            Explore
          </Link>
          <Button variant="outline">Sign in</Button>
        </nav>
      </div>
    </header>
  );
}
