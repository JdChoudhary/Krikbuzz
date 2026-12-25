import { calculateWinProbability } from "./win-probability";
import type { BallItem, Scoreboard } from "./types";

export type BattingStatus = "batting" | "not_out" | "dismissed";

export interface BattingRow {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  status: BattingStatus;
  dismissal: string | null;
  onStrike: boolean;
  extra: {
    dots: number;
    ones: number;
    twos: number;
    threes: number;
    boundaryRuns: number;
  };
}

export interface BowlingRow {
  name: string;
  wickets: number;
  runsConceded: number;
  legalBalls: number;
  overs: string;
  economy: number;
  maidens: number;
  current: boolean;
  extra: {
    dots: number;
    wides: number;
    noBalls: number;
  };
}

export interface PartnershipInfo {
  runs: number;
  balls: number;
  durationMinutes: number;
  players: string[];
}

export interface PartnershipBatter {
  name: string;
  runs: number;
  balls: number;
}

export interface PartnershipBreak {
  key: string;
  batter1: PartnershipBatter | null;
  batter2: PartnershipBatter | null;
  runs: number;
  balls: number;
  unbroken: boolean;
  wicketNumber: number | null;
}

export interface ExtrasBreakdown {
  total: number;
  byes: number;
  legByes: number;
  wides: number;
  noBalls: number;
  penalties: number;
}

export interface FallOfWicket {
  player: string;
  wicketType: string;
  bowler: string;
  dismissal: string;
  score: number;
  wickets: number;
  overs: string;
  seq: number;
}

export interface OverGroup {
  number: number;
  runs: number;
  balls: BallItem[];
  legalBalls: number;
  completed: boolean;
  current: boolean;
}

export interface MatchInfoSummary {
  crr: number;
  rrr: number | null;
  target: number | null;
  runsRequired: number | null;
  ballsRemaining: number | null;
  extras: number;
}

export interface WinProbability {
  battingTeam: string;
  bowlingTeam: string;
  battingPercent: number;
  bowlingPercent: number;
}

export interface InningsTotals {
  inningsNumber: number;
  battingTeam: string;
  bowlingTeam: string;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  extras: number;
  targetRuns: number | null;
}

export interface ScorecardData {
  hasInnings: boolean;
  inningsMeta: InningsTotals | null;
  batting: BattingRow[];
  bowling: BowlingRow[];
  partnership: PartnershipInfo;
  partnerships: PartnershipBreak[];
  fallOfWickets: FallOfWicket[];
  extrasBreakdown: ExtrasBreakdown;
  lastWicket: FallOfWicket | null;
  overs: OverGroup[];
  currentOver: OverGroup | null;
  lastOver: OverGroup | null;
  matchInfo: MatchInfoSummary;
  winProbability: WinProbability | null;
  lastBall: BallItem | null;
}

export interface MatchResult {
  winnerTeam: string | null;
  text: string;
}

export function formatOversFromBalls(legalBalls: number): string {
  const safe = Math.max(0, Math.trunc(legalBalls));
  return `${Math.floor(safe / 6)}.${safe % 6}`;
}

export function formatPartnershipDuration(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes < 1) return "<1 min";
  return `${Math.round(minutes)} min`;
}

export function teamCode(name: string): string {
  const letters = name.replace(/[^A-Za-z]/g, "");
  if (!letters) return "TEAM";
  return letters.slice(0, 3).toUpperCase();
}

export function dismissalText(
  wicketType: string | null | undefined,
  bowler: string | null | undefined,
): string {
  const how = (wicketType ?? "").toLowerCase();
  const b = bowler ?? "bowler";
  if (how === "caught") return `caught b ${b}`;
  if (how === "bowled") return `b ${b}`;
  if (how === "lbw") return `lbw b ${b}`;
  if (how === "run out") return "run out";
  if (how) return `${how} b ${b}`;
  return "out";
}

export function getMatchResult(scoreboard: Scoreboard | undefined): MatchResult | null {
  if (!scoreboard || scoreboard.status !== "completed") return null;
  if(scoreboard.matchId.startsWith("sm-")){
    const text=scoreboard.providerInfo?.result ?? scoreboard.title.split(" — ")[1] ?? "Completed";
    const winnerTeam=scoreboard.providerInfo?.winner ?? scoreboard.innings.find(i=>text.startsWith(i.battingTeam+" won"))?.battingTeam??null;
    return {text,winnerTeam};
  }
  const current = scoreboard.current;
  if (!current || current.targetRuns === null) {
    // No chase data: compare totals if there are two innings.
    const ordered = [...scoreboard.innings].sort(
      (a, b) => a.inningsNumber - b.inningsNumber,
    );
    const first = ordered[0];
    const second = ordered[1];
    if (!first || !second) return null;
    if (second.totalRuns > first.totalRuns) {
      return { winnerTeam: second.battingTeam, text: `${second.battingTeam} won` };
    }
    if (first.totalRuns > second.totalRuns) {
      return { winnerTeam: first.battingTeam, text: `${first.battingTeam} won` };
    }
    return { winnerTeam: null, text: "Match tied" };
  }
  const runsRequired = current.targetRuns - current.totalRuns;
  if (runsRequired <= 0) {
    const wicketsLeft = Math.max(0, 10 - current.totalWickets);
    return {
      winnerTeam: current.battingTeam,
      text: `${current.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`,
    };
  }
  if (runsRequired === 1) {
    return { winnerTeam: null, text: "Match tied" };
  }
  const margin = runsRequired - 1;
  return {
    winnerTeam: current.bowlingTeam,
    text: `${current.bowlingTeam} won by ${margin} run${margin === 1 ? "" : "s"}`,
  };
}

function toTime(value: string | Date): number {
  const date = value instanceof Date ? value : new Date(value);
  const time = date.getTime();
  return Number.isFinite(time) ? time : Date.now();
}

interface BatterAccumulator {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  order: number;
  status: BattingStatus;
  dismissal: string | null;
  onStrike: boolean;
  extra: BattingRow["extra"];
}

interface BowlerAccumulator {
  name: string;
  wickets: number;
  runsConceded: number;
  legalBalls: number;
  order: number;
  current: boolean;
  extra: BowlingRow["extra"];
  overStats: Map<number, { legalBalls: number; conceded: number }>;
}

interface OpenPartnership {
  names: string[];
  startStats: Map<string, { runs: number; balls: number }>;
  runs: number;
  balls: number;
}

const emptyExtras = (): ExtrasBreakdown => ({
  total: 0,
  byes: 0,
  legByes: 0,
  wides: 0,
  noBalls: 0,
  penalties: 0,
});

export function buildScorecard(
  scoreboard: Scoreboard | undefined,
  allBalls: BallItem[],
  requestedInnings?: number,
): ScorecardData {
  const activeInnings = requestedInnings ?? scoreboard?.currentInnings;
  const meta = scoreboard?.innings.find(
    (innings) => innings.inningsNumber === activeInnings,
  );
  const current = scoreboard?.current;
  const view: InningsTotals | null = meta
    ? {
        inningsNumber: meta.inningsNumber,
        battingTeam: meta.battingTeam,
        bowlingTeam: meta.bowlingTeam,
        totalRuns: meta.totalRuns,
        totalWickets: meta.totalWickets,
        legalBalls: meta.legalBalls,
        overs: meta.overs,
        extras: meta.extras,
        targetRuns: meta.targetRuns,
      }
    : current && activeInnings === current.inningsNumber
      ? {
          inningsNumber: current.inningsNumber,
          battingTeam: current.battingTeam,
          bowlingTeam: current.bowlingTeam,
          totalRuns: current.totalRuns,
          totalWickets: current.totalWickets,
          legalBalls: current.legalBalls,
          overs: current.overs,
          extras: current.extras,
          targetRuns: current.targetRuns,
        }
      : null;

  const empty: ScorecardData = {
    hasInnings: Boolean(view),
    inningsMeta: view,
    batting: [],
    bowling: [],
    partnership: { runs: 0, balls: 0, durationMinutes: 0, players: [] },
    partnerships: [],
    fallOfWickets: [],
    extrasBreakdown: emptyExtras(),
    lastWicket: null,
    overs: [],
    currentOver: null,
    lastOver: null,
    matchInfo: {
      crr: 0,
      rrr: null,
      target: null,
      runsRequired: null,
      ballsRemaining: null,
      extras: view?.extras ?? 0,
    },
    winProbability: null,
    lastBall: null,
  };

  if (!scoreboard || !view) return empty;

  const liveCurrent = Boolean(
    scoreboard.status === "live" && scoreboard.currentInnings === view.inningsNumber,
  );
  const inningsBalls = allBalls
    .filter((ball) => ball.inningsNumber === view.inningsNumber)
    .sort((a, b) => a.seq - b.seq);

  const batters = new Map<string, BatterAccumulator>();
  const bowlers = new Map<string, BowlerAccumulator>();
  const partnerships: PartnershipBreak[] = [];
  const extras = emptyExtras();
  let openPartnership: OpenPartnership | null = null;
  let batterOrder = 0;
  let bowlerOrder = 0;
  let runningRuns = 0;
  let runningLegalBalls = 0;
  let runningWickets = 0;
  const fallOfWickets: FallOfWicket[] = [];

  const ensureBatter = (name: string): BatterAccumulator => {
    const existing = batters.get(name);
    if (existing) return existing;
    const row: BatterAccumulator = {
      name,
      runs: 0,
      balls: 0,
      fours: 0,
      sixes: 0,
      order: batterOrder++,
      status: "not_out",
      dismissal: null,
      onStrike: false,
      extra: { dots: 0, ones: 0, twos: 0, threes: 0, boundaryRuns: 0 },
    };
    batters.set(name, row);
    return row;
  };

  const ensureBowler = (name: string): BowlerAccumulator => {
    const existing = bowlers.get(name);
    if (existing) return existing;
    const row: BowlerAccumulator = {
      name,
      wickets: 0,
      runsConceded: 0,
      legalBalls: 0,
      order: bowlerOrder++,
      current: false,
      extra: { dots: 0, wides: 0, noBalls: 0 },
      overStats: new Map(),
    };
    bowlers.set(name, row);
    return row;
  };

  const partnerFigure = (
    name: string,
    start: OpenPartnership,
  ): PartnershipBatter => {
    const batter = batters.get(name);
    const before = start.startStats.get(name) ?? { runs: 0, balls: 0 };
    return {
      name,
      runs: Math.max(0, (batter?.runs ?? 0) - before.runs),
      balls: Math.max(0, (batter?.balls ?? 0) - before.balls),
    };
  };

  const closePartnership = (
    start: OpenPartnership,
    unbroken: boolean,
    wicketNumber: number | null,
  ) => {
    const [firstName, secondName] = start.names;
    const batter1 = firstName ? partnerFigure(firstName, start) : null;
    const batter2 = secondName ? partnerFigure(secondName, start) : null;
    partnerships.push({
      key: `${view.inningsNumber}-${partnerships.length}`,
      batter1,
      batter2,
      runs: start.runs,
      balls: start.balls,
      unbroken,
      wicketNumber,
    });
  };

  const oversMap = new Map<number, OverGroup>();

  for (const ball of inningsBalls) {
    if (!openPartnership) {
      const pair = [ball.striker, ball.nonStriker].filter(
        (name): name is string => Boolean(name),
      );
      const startStats = new Map<string, { runs: number; balls: number }>();
      for (const name of pair) {
        const batter = ensureBatter(name);
        startStats.set(name, { runs: batter.runs, balls: batter.balls });
      }
      openPartnership = { names: pair, startStats, runs: 0, balls: 0 };
    }
    openPartnership.runs += ball.runs;
    if (ball.isLegal) openPartnership.balls += 1;

    runningRuns += ball.runs;
    if (ball.isLegal) runningLegalBalls += 1;

    if (ball.deliveryType === "wide") extras.wides += ball.runs;
    else if (ball.deliveryType === "no_ball") extras.noBalls += ball.extraRuns;
    else if (ball.deliveryType === "bye") extras.byes += ball.runs;
    else if (ball.deliveryType === "leg_bye") extras.legByes += ball.runs;

    if (ball.striker) {
      const batter = ensureBatter(ball.striker);
      if (ball.deliveryType !== "wide") {
        batter.balls += 1;
        if (ball.deliveryType === "legal" && !ball.isWicket && ball.batterRuns === 0) {
          batter.extra.dots += 1;
        }
      }
      batter.runs += ball.batterRuns;
      if (ball.batterRuns === 4) {
        batter.fours += 1;
        batter.extra.boundaryRuns += 4;
      } else if (ball.batterRuns === 6) {
        batter.sixes += 1;
        batter.extra.boundaryRuns += 6;
      } else if (ball.batterRuns === 1) {
        batter.extra.ones += 1;
      } else if (ball.batterRuns === 2) {
        batter.extra.twos += 1;
      } else if (ball.batterRuns === 3) {
        batter.extra.threes += 1;
      }
    }
    if (ball.nonStriker) ensureBatter(ball.nonStriker);

    if (ball.isWicket) {
      runningWickets += 1;
      const dismissedName = ball.dismissedPlayer ?? ball.striker;
      if (dismissedName) {
        const dismissed = ensureBatter(dismissedName);
        const dismissal = dismissalText(ball.wicketType, ball.bowler);
        dismissed.status = "dismissed";
        dismissed.dismissal = dismissal;
        fallOfWickets.push({
          player: dismissedName,
          wicketType: ball.wicketType ?? "wicket",
          bowler: ball.bowler ?? "",
          dismissal,
          score: runningRuns,
          wickets: runningWickets,
          overs: formatOversFromBalls(runningLegalBalls),
          seq: ball.seq,
        });
      }
      if (openPartnership) {
        closePartnership(openPartnership, false, runningWickets);
        openPartnership = null;
      }
    }

    if (ball.bowler) {
      const bowler = ensureBowler(ball.bowler);
      const isBye = ball.deliveryType === "bye" || ball.deliveryType === "leg_bye";
      const conceded = isBye ? Math.max(0, ball.runs - ball.extraRuns) : ball.runs;
      bowler.runsConceded += conceded;
      if (ball.isLegal) bowler.legalBalls += 1;
      if (ball.isWicket && ball.wicketType !== "run out") bowler.wickets += 1;
      if (ball.isLegal && !ball.isWicket && ball.runs === 0) bowler.extra.dots += 1;
      if (ball.deliveryType === "wide") bowler.extra.wides += 1;
      if (ball.deliveryType === "no_ball") bowler.extra.noBalls += 1;

      const overStat = bowler.overStats.get(ball.overNumber) ?? {
        legalBalls: 0,
        conceded: 0,
      };
      overStat.legalBalls += ball.isLegal ? 1 : 0;
      overStat.conceded += conceded;
      bowler.overStats.set(ball.overNumber, overStat);
    }

    const over = oversMap.get(ball.overNumber) ?? {
      number: ball.overNumber,
      runs: 0,
      balls: [],
      legalBalls: 0,
      completed: false,
      current: false,
    };
    over.runs += ball.runs;
    over.balls.push(ball);
    if (ball.isLegal) over.legalBalls += 1;
    oversMap.set(ball.overNumber, over);
  }

  if (openPartnership) {
    const stillOpen: OpenPartnership = openPartnership;
    if (
      stillOpen.runs > 0 ||
      stillOpen.balls > 0 ||
      partnerships.length > 0 ||
      inningsBalls.length > 0
    ) {
      closePartnership(stillOpen, true, null);
    }
  }

  const lastBall = inningsBalls[inningsBalls.length - 1] ?? null;
  const strikerName = lastBall?.striker ?? null;
  const nonStrikerName = lastBall?.nonStriker ?? null;
  const activePair = [strikerName, nonStrikerName].filter(
    (name): name is string => Boolean(name),
  );

  for (const batter of batters.values()) {
    if (batter.status === "dismissed") continue;
    if (liveCurrent) {
      if (batter.name === strikerName) {
        batter.onStrike = true;
        batter.status = "batting";
      } else if (batter.name === nonStrikerName) {
        batter.status = "batting";
      } else if (activePair.includes(batter.name)) {
        batter.status = "batting";
      } else {
        batter.status = "not_out";
      }
    } else {
      batter.onStrike = false;
      batter.status = "not_out";
    }
  }

  const batting: BattingRow[] = [...batters.values()]
    .sort((a, b) => a.order - b.order)
    .map((batter) => ({
      name: batter.name,
      runs: batter.runs,
      balls: batter.balls,
      fours: batter.fours,
      sixes: batter.sixes,
      strikeRate: batter.balls > 0 ? (batter.runs / batter.balls) * 100 : 0,
      status: batter.status,
      dismissal: batter.dismissal,
      onStrike: batter.onStrike,
      extra: batter.extra,
    }));

  const bowling: BowlingRow[] = [...bowlers.values()]
    .sort((a, b) => a.order - b.order)
    .map((bowler) => {
      let maidens = 0;
      for (const stat of bowler.overStats.values()) {
        if (stat.legalBalls >= 6 && stat.conceded === 0) maidens += 1;
      }
      const overs = bowler.legalBalls / 6;
      return {
        name: bowler.name,
        wickets: bowler.wickets,
        runsConceded: bowler.runsConceded,
        legalBalls: bowler.legalBalls,
        overs: formatOversFromBalls(bowler.legalBalls),
        economy: overs > 0 ? bowler.runsConceded / overs : 0,
        maidens,
        current: liveCurrent && lastBall?.bowler === bowler.name,
        extra: bowler.extra,
      };
    });

  const overs: OverGroup[] = [...oversMap.values()].sort((a, b) => a.number - b.number);
  for (const over of overs) {
    over.completed = over.legalBalls >= 6;
  }
  const currentOverNumber = Math.floor(view.legalBalls / 6);
  let currentOver = overs.find((over) => over.number === currentOverNumber) ?? null;
  if (!currentOver && liveCurrent) {
    currentOver = {
      number: currentOverNumber,
      runs: 0,
      balls: [],
      legalBalls: 0,
      completed: false,
      current: true,
    };
    overs.push(currentOver);
  }
  for (const over of overs) {
    over.current = liveCurrent && over.number === currentOverNumber;
  }
  const lastOver = [...overs].reverse().find((over) => over.completed) ?? null;

  let partnershipStart = 0;
  for (let index = inningsBalls.length - 1; index >= 0; index -= 1) {
    if (inningsBalls[index]!.isWicket) {
      partnershipStart = index + 1;
      break;
    }
  }
  const partnershipBalls = inningsBalls.slice(partnershipStart);
  const partnershipRuns = partnershipBalls.reduce((sum, ball) => sum + ball.runs, 0);
  const partnershipLegalBalls = partnershipBalls.filter((ball) => ball.isLegal).length;
  let durationMinutes = 0;
  if (partnershipBalls.length > 0) {
    const firstBall = partnershipBalls[0]!;
    const lastPartnershipBall = partnershipBalls[partnershipBalls.length - 1]!;
    const start = toTime(firstBall.createdAt);
    const end = liveCurrent ? Date.now() : toTime(lastPartnershipBall.createdAt);
    durationMinutes = Math.max(0, Math.round((end - start) / 60_000));
  }
  const partnershipPlayers =
    partnershipBalls.length > 0
      ? activePair
      : activePair.filter((name) => batters.get(name)?.status !== "dismissed");

  const computedExtras = extras.byes + extras.legByes + extras.wides + extras.noBalls;
  extras.total = Math.max(view.extras, computedExtras);

  const target = view.targetRuns;
  const runsRequired = target !== null ? Math.max(0, target - view.totalRuns) : null;
  const ballsRemaining = Math.max(
    0,
    scoreboard.oversPerInnings * 6 - view.legalBalls,
  );
  const rrr =
    target !== null && runsRequired !== null && runsRequired > 0 && ballsRemaining > 0
      ? runsRequired / (ballsRemaining / 6)
      : null;

  return {
    hasInnings: true,
    inningsMeta: view,
    batting,
    bowling,
    partnership: {
      runs: partnershipRuns,
      balls: partnershipLegalBalls,
      durationMinutes,
      players: partnershipPlayers,
    },
    partnerships,
    fallOfWickets,
    extrasBreakdown: extras,
    lastWicket: fallOfWickets[fallOfWickets.length - 1] ?? null,
    overs,
    currentOver,
    lastOver,
    matchInfo: {
      crr: view.legalBalls > 0 ? view.totalRuns / (view.legalBalls / 6) : 0,
      rrr,
      target,
      runsRequired,
      ballsRemaining: target !== null ? ballsRemaining : null,
      extras: extras.total,
    },
    winProbability:
      view.inningsNumber === scoreboard.currentInnings
        ? calculateWinProbability(scoreboard)
        : null,
    lastBall,
  };
}

export interface OverSlot {
  key: string;
  ball: BallItem | null;
  label: string;
  tone: "dot" | "run" | "boundary" | "six" | "wicket" | "extra" | "empty";
  spoken: string;
}
