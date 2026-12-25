import type { Metadata } from "next";
import { ScheduleView } from "~/feature/schedule";

export const metadata: Metadata = {
  title: "Cricket Schedule & Fixtures",
  description: "Live, upcoming, and completed cricket fixtures filtered by team, format, and series.",
};

export default function SchedulePage() {
  return <ScheduleView />;
}
