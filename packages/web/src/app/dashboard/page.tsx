"use client";

import { useAuthStore } from "@/store/auth-store";
import { useProfile } from "@/hooks/use-profile";
import { useMilestones } from "@/hooks/use-milestones";
import { StatCard } from "@/components/ui/stat-card";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageTransition } from "@/components/ui/page-transition";
import { TOOL_COLORS, TOOL_DISPLAY_NAMES, CATEGORY_COLORS } from "@/lib/constants";

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const { data: profile, loading: profileLoading } = useProfile(user?.username ?? null);
  const { data: milestones, loading: milestonesLoading } = useMilestones(10);

  const greeting = user?.display_name || user?.username || "there";

  return (
    <PageTransition>
      <h1 className="mb-6 text-2xl font-bold font-[family-name:var(--font-display)]">
        Hey, {greeting}
      </h1>

      {/* Stat cards */}
      {profileLoading ? (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : profile ? (
        <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            label="Total Hours"
            value={profile.total_hours}
            delay={0}
          />
          <StatCard
            label="Current Streak"
            value={profile.current_streak}
            suffix="d"
            delay={0.05}
          />
          <StatCard
            label="Verified"
            value={Math.round(profile.verification_rate * 100)}
            suffix="%"
            delay={0.1}
          />
          <StatCard
            label="Tools Used"
            value={profile.top_tools?.length ?? 0}
            delay={0.15}
          />
        </div>
      ) : (
        <Card className="mb-8">
          <p className="text-text-muted text-sm">
            Set a username in Settings to see your stats. Then start tracking with{" "}
            <code className="font-[family-name:var(--font-mono)] text-accent text-xs">
              npx @devness/useai init
            </code>
          </p>
        </Card>
      )}

      {/* Tools breakdown */}
      {profile && profile.top_tools && profile.top_tools.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
            Tools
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

      {/* Languages breakdown */}
      {profile && profile.top_languages && profile.top_languages.length > 0 && (
        <Card className="mb-6">
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
            Languages
          </h2>
          <div className="space-y-3">
            {profile.top_languages.map((l) => {
              const maxHours = profile.top_languages[0].hours;
              const pct = maxHours > 0 ? (l.hours / maxHours) * 100 : 0;
              return (
                <div key={l.language} className="flex items-center gap-3">
                  <span className="w-28 text-xs text-text-muted truncate">
                    {l.language}
                  </span>
                  <div className="flex-1 h-2 rounded-full bg-bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-xs font-[family-name:var(--font-mono)] text-text-muted w-14 text-right">
                    {l.hours.toFixed(1)}h
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Recent milestones */}
      <Card>
        <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider mb-4">
          Recent Milestones
        </h2>
        {milestonesLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : milestones && milestones.length > 0 ? (
          <div className="space-y-3">
            {milestones.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between rounded-lg bg-bg-surface-2 px-4 py-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: CATEGORY_COLORS[m.category] || "#9c9588" }}
                  />
                  <span className="text-sm text-text-primary truncate">
                    {m.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 ml-3">
                  <Badge>{m.category}</Badge>
                  {m.languages?.slice(0, 2).map((lang) => (
                    <Badge key={lang} variant="accent">
                      {lang}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-text-muted">
            No milestones yet. They appear after your AI coding sessions sync.
          </p>
        )}
      </Card>
    </PageTransition>
  );
}
