import type { Metadata } from "next";
import { serverFetch } from "@/lib/api-client";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TOOL_COLORS, TOOL_DISPLAY_NAMES } from "@/lib/constants";
import { ProfileStats } from "./profile-stats";

interface PublicProfile {
  username: string;
  display_name?: string;
  avatar_url?: string;
  bio?: string;
  total_hours: number;
  current_streak: number;
  longest_streak: number;
  top_tools: { tool: string; hours: number }[];
  top_languages: { language: string; hours: number }[];
  verification_rate: number;
  member_since: string;
}

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;

  const res = await serverFetch<PublicProfile>(`/api/profile/${username}`);
  const profile = res.success ? res.data : null;

  const title = profile?.display_name
    ? `${profile.display_name} (@${username})`
    : `@${username}`;

  return {
    title: `${title} - useai.dev`,
    description: profile
      ? `${title} has tracked ${profile.total_hours.toFixed(0)} hours of AI-assisted development on useai.dev`
      : `View ${username}'s AI development profile on useai.dev`,
    openGraph: {
      title: `${title} - useai.dev`,
      description: profile
        ? `${profile.total_hours.toFixed(0)}h tracked | ${profile.current_streak}d streak | ${profile.top_tools?.length || 0} tools`
        : `View ${username}'s AI development profile`,
      type: "profile",
      url: `https://useai.dev/${username}`,
    },
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;

  const res = await serverFetch<PublicProfile>(`/api/profile/${username}`);
  const profile = res.success ? res.data : null;

  if (!profile) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-16">
        <div className="mb-8 flex items-center gap-4">
          <Avatar name={username} size="lg" />
          <div>
            <h1 className="text-2xl font-bold font-[family-name:var(--font-display)]">
              @{username}
            </h1>
            <p className="text-text-muted">useai.dev/{username}</p>
          </div>
        </div>
        <Card>
          <div className="py-8 text-center">
            <p className="text-lg text-text-secondary">Profile not found</p>
            <p className="mt-2 text-sm text-text-muted">
              This user hasn&apos;t synced any data yet or doesn&apos;t exist.
            </p>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <Avatar
          src={profile.avatar_url}
          name={profile.display_name || username}
          size="lg"
        />
        <div>
          <h1 className="text-2xl font-bold font-[family-name:var(--font-display)]">
            {profile.display_name || username}
          </h1>
          <p className="text-text-muted">@{username}</p>
          {profile.bio && (
            <p className="mt-1 text-sm text-text-secondary">{profile.bio}</p>
          )}
          <p className="mt-1 text-xs text-text-muted">
            Member since {new Date(profile.member_since).toLocaleDateString("en-US", { month: "long", year: "numeric" })}
          </p>
        </div>
      </div>

      {/* Stat cards */}
      <ProfileStats profile={profile} />

      {/* Tools */}
      {profile.top_tools && profile.top_tools.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
            Top Tools
          </h2>
          <div className="space-y-3">
            {profile.top_tools.map((t) => {
              const maxHours = profile.top_tools[0].hours;
              const pct = maxHours > 0 ? (t.hours / maxHours) * 100 : 0;
              const color = TOOL_COLORS[t.tool] || "#d4a04a";
              return (
                <div key={t.tool} className="flex items-center gap-3">
                  <span className="w-28 text-xs text-text-muted truncate">
                    {TOOL_DISPLAY_NAMES[t.tool] || t.tool}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${pct}%`, backgroundColor: color }}
                    />
                  </div>
                  <span className="text-xs font-[family-name:var(--font-mono)] text-text-muted w-14 text-right">
                    {t.hours.toFixed(1)}h
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Languages */}
      {profile.top_languages && profile.top_languages.length > 0 && (
        <Card>
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
            Top Languages
          </h2>
          <div className="flex flex-wrap gap-2">
            {profile.top_languages.map((l) => (
              <Badge key={l.language} variant="accent">
                {l.language} &middot; {l.hours.toFixed(1)}h
              </Badge>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
