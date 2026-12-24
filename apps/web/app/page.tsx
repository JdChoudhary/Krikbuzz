import type { Metadata } from "next";

import { HomePage } from "@/feature/home";

export const metadata: Metadata = {
  title: "Krikbuzz Live — Every ball, live",
  description:
    "Follow live cricket scores, ball-by-ball commentary, fan predictions, leaderboards and AI answers for every match.",
};

export default function Home() {
  return <HomePage />;
}
