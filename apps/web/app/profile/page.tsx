import type { Metadata } from "next";

import { ProfilePage } from "~/feature/profile";

export const metadata: Metadata = {
  title: "Your profile — Krikbuzz Live",
  description: "Manage your Krikbuzz display name and leaderboard privacy.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <ProfilePage />;
}
