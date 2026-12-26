import type { Metadata } from "next";
import { StatsDashboard } from "~/feature/stats";

export const metadata: Metadata = {
  title: "Series & Player Stats",
  description: "Historical Cricsheet player stats, series schedules, and live API sync freshness.",
};

export default function StatsPage() {
  return <StatsDashboard />;
}
