import type { Metadata } from "next";

import { MatchCentre } from "@/feature/match-centre";

export const metadata: Metadata = {
  title: "Match centre — Krikbuzz Live",
  description:
    "Live scoreboard, ball-by-ball feed, prediction game, leaderboard, fan chat and grounded AI answers.",
};

export default async function MatchPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  return <MatchCentre matchId={matchId} />;
}
