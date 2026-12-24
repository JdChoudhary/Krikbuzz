import { ballLabel } from "./format";
import type { BallItem, Scoreboard } from "./types";

export interface BattingFigure {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
}

export interface BowlingFigure {
  name: string;
  wickets: number;
  runsConceded: number;
  legalBalls: number;
  overs: string;
}

export interface WicketCard {
  player: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  wicketNumber: number;
  how: string;
}

export interface FeedEntry {
  ball: BallItem;
  overLabel: string;
  title: string;
  badge: string;
  wicket: WicketCard | null;
}

export interface OverSummary {
  key: string;
  inningsNumber: number;
  overNumber: number;
  teamName: string;
  runs: number;
  wickets: number;
  batters: BattingFigure[];
  bowler: BowlingFigure | null;
  lastBallId: string;
  entryIds: string[];
}

const figure = (): BattingFigure => ({ name: "", runs: 0, balls: 0, fours: 0, sixes: 0 });

function oversFromBalls(legalBalls: number): string {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

export function buildCommentaryFeed(
  allBalls: BallItem[],
  scoreboard: Scoreboard | undefined,
): { entries: FeedEntry[]; overs: OverSummary[] } {
  const sorted = [...allBalls].sort((a, b) => a.seq - b.seq);
  const batters = new Map<string, BattingFigure>();
  const bowlers = new Map<string, BowlingFigure>();
  const overs = new Map<string, OverSummary>();
  const entries: FeedEntry[] = [];

  const ensureBatter = (name: string): BattingFigure => {
    const existing = batters.get(name);
    if (existing) return existing;
    const row = { ...figure(), name };
    batters.set(name, row);
    return row;
  };

  const ensureBowler = (name: string): BowlingFigure => {
    const existing = bowlers.get(name);
    if (existing) return existing;
    const row: BowlingFigure = {
      name,
      wickets: 0,
      runsConceded: 0,
      legalBalls: 0,
      overs: "0.0",
    };
    bowlers.set(name, row);
    return row;
  };

  const overKey = (ball: BallItem) => `${ball.inningsNumber}-${ball.overNumber}`;
  const runsByOver = new Map<string, { runs: number; wickets: number }>();
  const wicketsByInnings = new Map<number, number>();

  for (const ball of sorted) {
    let striker: BattingFigure | null = null;
    if (ball.striker) {
      striker = ensureBatter(ball.striker);
      if (ball.deliveryType !== "wide") striker.balls += 1;
      striker.runs += ball.batterRuns;
      if (ball.batterRuns === 4) striker.fours += 1;
      if (ball.batterRuns === 6) striker.sixes += 1;
    }
    if (ball.nonStriker) ensureBatter(ball.nonStriker);

    let bowler: BowlingFigure | null = null;
    if (ball.bowler) {
      bowler = ensureBowler(ball.bowler);
      const isBye = ball.deliveryType === "bye" || ball.deliveryType === "leg_bye";
      bowler.runsConceded += isBye ? Math.max(0, ball.runs - ball.extraRuns) : ball.runs;
      if (ball.isLegal) bowler.legalBalls += 1;
      if (ball.isWicket && ball.wicketType !== "run out") bowler.wickets += 1;
      bowler.overs = oversFromBalls(bowler.legalBalls);
    }

    const key = overKey(ball);
    const overRuns = runsByOver.get(key) ?? { runs: 0, wickets: 0 };
    overRuns.runs += ball.runs;
    if (ball.isWicket) overRuns.wickets += 1;
    runsByOver.set(key, overRuns);

    let wicket: WicketCard | null = null;
    if (ball.isWicket) {
      const dismissedName = ball.dismissedPlayer ?? ball.striker ?? "Batter";
      const dismissed = ensureBatter(dismissedName);
      const how = ball.wicketType ? ball.wicketType : "Wicket";
      const wicketNumber = (wicketsByInnings.get(ball.inningsNumber) ?? 0) + 1;
      wicketsByInnings.set(ball.inningsNumber, wicketNumber);
      wicket = {
        player: dismissed.name,
        runs: dismissed.runs,
        balls: dismissed.balls,
        fours: dismissed.fours,
        sixes: dismissed.sixes,
        strikeRate: dismissed.balls > 0 ? (dismissed.runs / dismissed.balls) * 100 : 0,
        wicketNumber,
        how,
      };
    }

    const teamName =
      scoreboard?.current && ball.inningsNumber === scoreboard.currentInnings
        ? scoreboard.current.battingTeam
        : scoreboard?.innings.find((inning) => inning.inningsNumber === ball.inningsNumber)
            ?.battingTeam ?? "Team";

    const existingOver = overs.get(key);
    const summary: OverSummary = existingOver ?? {
      key,
      inningsNumber: ball.inningsNumber,
      overNumber: ball.overNumber,
      teamName,
      runs: 0,
      wickets: 0,
      batters: [],
      bowler: null,
      lastBallId: ball.id,
      entryIds: [],
    };
    summary.runs = overRuns.runs;
    summary.wickets = overRuns.wickets;
    summary.teamName = teamName;
    summary.lastBallId = ball.id;
    summary.entryIds.push(ball.id);
    const activeBatters = [ball.striker, ball.nonStriker]
      .filter((name): name is string => Boolean(name))
      .map((name) => ({ ...ensureBatter(name) }));
    summary.batters = activeBatters;
    summary.bowler = bowler ? { ...bowler } : summary.bowler;
    overs.set(key, summary);

    entries.push({
      ball,
      overLabel: `${ball.overNumber}.${ball.ballInOver}`,
      title: `${ball.bowler ?? "Bowler"} to ${ball.striker ?? "Batter"}`,
      badge: ballLabel(ball),
      wicket,
    });
  }

  return { entries, overs: [...overs.values()] };
}

export function decideFilterMatch(
  entry: FeedEntry,
  filter: string,
  lastBallIds: Set<string>,
): boolean {
  const { ball } = entry;
  switch (filter) {
    case "highlights":
      return (
        ball.isWicket ||
        ball.runs === 4 ||
        ball.runs === 6 ||
        ball.deliveryType !== "legal"
      );
    case "overs":
      return lastBallIds.has(ball.id);
    case "wickets":
      return ball.isWicket;
    case "sixes":
      return ball.runs === 6 && ball.deliveryType === "legal";
    case "fours":
      return ball.runs === 4 && ball.deliveryType === "legal";
    case "inn1":
      return ball.inningsNumber === 1;
    case "inn2":
      return ball.inningsNumber === 2;
    default:
      return true;
  }
}
