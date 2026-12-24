import { MatchCommentary } from "~/feature/match-centre/commentary";

export const metadata = { title: "Commentary and Ask the match | Krikbuzz Live" };

export default async function Page({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <MatchCommentary key={matchId} matchId={matchId} />;
}
