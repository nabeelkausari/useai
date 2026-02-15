"use client";

import { useState, useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { api } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageTransition } from "@/components/ui/page-transition";

export default function SettingsPage() {
  const { user, fetchUser } = useAuthStore();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (user) {
      setUsername(user.username || "");
      setDisplayName(user.display_name || "");
      setBio(user.bio || "");
      setAvatarUrl(user.avatar_url || "");
    }
  }, [user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const res = await api.patch("/api/users/me", {
      username: username.trim() || undefined,
      display_name: displayName.trim() || undefined,
      bio: bio.trim() || undefined,
      avatar_url: avatarUrl.trim() || undefined,
    });

    setSaving(false);

    if (res.success) {
      setMessage({ type: "success", text: "Profile updated" });
      await fetchUser();
    } else {
      setMessage({ type: "error", text: res.error || "Failed to save" });
    }
  }

  return (
    <PageTransition>
      <h1 className="mb-6 text-2xl font-bold font-[family-name:var(--font-display)]">
        Settings
      </h1>

      <form onSubmit={handleSave}>
        <Card className="space-y-5">
          <h2 className="text-sm font-semibold text-text-secondary uppercase tracking-wider">
            Profile
          </h2>

          <Input
            id="username"
            label="Username"
            placeholder="your-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <Input
            id="display-name"
            label="Display Name"
            placeholder="Your Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />

          <div className="space-y-1.5">
            <label htmlFor="bio" className="block text-sm font-medium text-text-secondary">
              Bio
            </label>
            <textarea
              id="bio"
              rows={3}
              placeholder="A few words about yourself..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg-surface-2 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 resize-none"
            />
          </div>

          <Input
            id="avatar-url"
            label="Avatar URL"
            placeholder="https://..."
            value={avatarUrl}
            onChange={(e) => setAvatarUrl(e.target.value)}
          />

          {message && (
            <p
              className={`text-sm ${message.type === "success" ? "text-success" : "text-error"}`}
            >
              {message.text}
            </p>
          )}

          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </Button>
        </Card>
      </form>
    </PageTransition>
  );
}
