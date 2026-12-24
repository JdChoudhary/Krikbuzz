import type { Metadata } from "next";

import { AdminDashboard } from "@/feature/admin";

export const metadata: Metadata = {
  title: "Admin dashboard — Krikbuzz Live",
  description: "Manage Krikbuzz users, sessions, and the demo match simulator.",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return <AdminDashboard />;
}
