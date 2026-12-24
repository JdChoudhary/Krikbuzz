import { FanChat } from "~/feature/match-centre/chat";

export const metadata = { title: "Fan chat | Krikbuzz Live" };

export default async function Page({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  return <FanChat key={matchId} matchId={matchId} />;
}
