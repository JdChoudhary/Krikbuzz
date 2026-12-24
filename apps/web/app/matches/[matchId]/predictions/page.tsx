import { Predictions } from "~/feature/match-centre/predictions";

export const metadata = { title: "Over predictions | Krikbuzz Live" };

export default async function Page({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <Predictions matchId={matchId} />;
}
