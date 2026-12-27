import type { Metadata } from "next";
import { cache } from "react";
import { MatchCentre } from "@/feature/match-centre";
import { api } from "@/trpc/server";

type Props = { params: Promise<{ matchId: string }> };

const matchDetails = cache(async (matchId: string) => {
  const matches = await api.matches.list
    .query(undefined, { signal: AbortSignal.timeout(2500) })
    .catch(() => []);
  const match = matches.find((row) => row.id === matchId);
  if (!match) return null;
  const origin =
    process.env.SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : undefined);
  const url = origin ? new URL("/matches/" + encodeURIComponent(matchId), origin).href : undefined;
  const demo = matchId === "demo";
  const label = demo
    ? "Live cricket simulation"
    : match.status === "completed"
      ? "Result and scorecard"
      : match.status === "live"
        ? "Live cricket score"
        : "Match preview";
  const title = match.title + " – " + label;
  const description = demo
    ? "Follow the simulated " +
      match.title +
      " match with live scores, ball-by-ball commentary and next-over predictions."
    : label +
      " for " +
      match.homeTeam +
      " vs " +
      match.awayTeam +
      (match.venue ? " at " + match.venue : "") +
      ". Explore the match details on Krikbuzz Live.";
  const team = (name: string) => ({ "@type": "SportsTeam", name, sport: "Cricket" });
  const schema = {
    "@context": "https://schema.org",
    "@type": demo ? "WebPage" : "SportsEvent",
    name: title,
    description,
    url,
    ...(demo
      ? { about: { "@type": "Thing", name: "Cricket simulation" } }
      : {
          sport: "Cricket",
          homeTeam: team(match.homeTeam),
          awayTeam: team(match.awayTeam),
          startDate: match.startedAt ? new Date(match.startedAt).toISOString() : undefined,
          location: match.venue ? { "@type": "Place", name: match.venue } : undefined,
        }),
  };
  return { title, description, url, schema };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const details = await matchDetails((await params).matchId);
  if (!details) return { title: "Match centre", robots: { index: false } };
  const { title, description, url } = details;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: "Krikbuzz Live", title, description, url },
    twitter: { card: "summary", title, description },
  };
}

export default async function MatchPage({ params }: Props) {
  const { matchId } = await params;
  const details = await matchDetails(matchId);
  return (
    <>
      {details && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(details.schema).replace(/</g, "\\u003c"),
          }}
        />
      )}
      <MatchCentre matchId={matchId} />
    </>
  );
}
