import type { Metadata } from "next";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({
  params,
}: ProfilePageProps): Promise<Metadata> {
  const { username } = await params;

  return {
    title: `${username} - useai.dev`,
    description: `View ${username}'s AI development profile on useai.dev`,
    openGraph: {
      title: `${username} - useai.dev`,
      description: `View ${username}'s AI development profile on useai.dev`,
      type: "profile",
      url: `https://useai.dev/${username}`,
    },
  };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const { username } = await params;

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <div className="mb-8 flex items-center gap-4">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 text-2xl font-bold text-blue-600">
          {username.charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 className="text-2xl font-bold">{username}</h1>
          <p className="text-gray-500">useai.dev/{username}</p>
        </div>
      </div>

      <div className="rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
        <p className="text-lg text-gray-600">Profile coming soon</p>
        <p className="mt-2 text-sm text-gray-400">
          Stats, milestones, and activity will appear here once the profile is
          synced.
        </p>
      </div>
    </div>
  );
}
