import type { DeliveryType } from "../ball/model";
import { DEMO_MATCH_ID } from "../match/model";

export { DEMO_MATCH_ID };

export const DEMO_SIMULATOR_INTERVAL_MS = 2500;
export const DEMO_MAX_WICKETS = 10;

export const DEMO_TEAMS = {
  India: {
    batters: [
      "Rohit Sharma",
      "Shubman Gill",
      "Virat Kohli",
      "Suryakumar Yadav",
      "Rishabh Pant",
      "Hardik Pandya",
      "Ravindra Jadeja",
      "Axar Patel",
      "Kuldeep Yadav",
      "Jasprit Bumrah",
      "Mohammed Siraj",
    ],
    bowlers: [
      "Jasprit Bumrah",
      "Mohammed Siraj",
      "Ravindra Jadeja",
      "Kuldeep Yadav",
      "Hardik Pandya",
      "Axar Patel",
    ],
  },
  Australia: {
    batters: [
      "Travis Head",
      "David Warner",
      "Mitchell Marsh",
      "Glenn Maxwell",
      "Marcus Stoinis",
      "Tim David",
      "Matthew Wade",
      "Pat Cummins",
      "Mitchell Starc",
      "Adam Zampa",
      "Josh Hazlewood",
    ],
    bowlers: [
      "Mitchell Starc",
      "Pat Cummins",
      "Josh Hazlewood",
      "Adam Zampa",
      "Glenn Maxwell",
      "Marcus Stoinis",
    ],
  },
} as const;

export interface TeamRoster {
  batters: readonly string[];
  bowlers: readonly string[];
}

export function rosterFor(teamName: string): TeamRoster {
  if (Object.hasOwn(DEMO_TEAMS, teamName)) {
    return DEMO_TEAMS[teamName as keyof typeof DEMO_TEAMS];
  }
  const safeName = teamName.trim() || "Team";
  return {
    batters: Array.from({ length: 11 }, (_, index) => `${safeName} Batter ${index + 1}`),
    bowlers: Array.from({ length: 6 }, (_, index) => `${safeName} Bowler ${index + 1}`),
  };
}

export interface PreviousBall {
  striker: string | null;
  nonStriker: string | null;
  deliveryType: DeliveryType;
  runs: number;
  batterRuns: number;
  isLegal: boolean;
  isWicket: boolean;
  dismissedPlayer: string | null;
}

/**
 * Works out the next striker and non-striker from the previous delivery.
 * Odd runs swap ends, the strike changes at the end of an over, and a new
 * batter replaces a dismissed player.
 */
export function nextBattingPair({
  roster,
  previousBall,
  totalWickets,
  legalBalls,
}: {
  roster: TeamRoster;
  previousBall: PreviousBall | null;
  totalWickets: number;
  legalBalls: number;
}): { striker: string; nonStriker: string } {
  if (!previousBall) {
    return {
      striker: roster.batters[0]!,
      nonStriker: roster.batters[1]!,
    };
  }

  let striker = previousBall.striker ?? roster.batters[0]!;
  let nonStriker = previousBall.nonStriker ?? roster.batters[1]!;
  let swap = false;

  if (previousBall.isWicket) {
    const incoming = roster.batters[(totalWickets + 1) % roster.batters.length]!;
    const dismissed = previousBall.dismissedPlayer ?? previousBall.striker;
    if (dismissed === previousBall.nonStriker) {
      nonStriker = incoming;
    } else {
      striker = incoming;
      if (previousBall.nonStriker) nonStriker = previousBall.nonStriker;
    }
  } else {
    const oddRunsOffBat = previousBall.batterRuns % 2 === 1;
    const oddByes =
      (previousBall.deliveryType === "bye" || previousBall.deliveryType === "leg_bye") &&
      previousBall.runs % 2 === 1;
    if (oddRunsOffBat || oddByes) swap = !swap;
  }

  const overEnd = previousBall.isLegal && legalBalls > 0 && legalBalls % 6 === 0;
  if (overEnd) swap = !swap;

  if (swap) {
    [striker, nonStriker] = [nonStriker, striker];
  }

  return { striker, nonStriker };
}

export interface BallOutcome {
  deliveryType: DeliveryType;
  runs: number;
  batterRuns: number;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: string;
}

interface WeightedOutcome extends BallOutcome {
  weight: number;
}

const OUTCOMES: WeightedOutcome[] = [
  { weight: 28, deliveryType: "legal", runs: 0, batterRuns: 0, extraRuns: 0, isWicket: false },
  { weight: 30, deliveryType: "legal", runs: 1, batterRuns: 1, extraRuns: 0, isWicket: false },
  { weight: 10, deliveryType: "legal", runs: 2, batterRuns: 2, extraRuns: 0, isWicket: false },
  { weight: 3, deliveryType: "legal", runs: 3, batterRuns: 3, extraRuns: 0, isWicket: false },
  { weight: 9, deliveryType: "legal", runs: 4, batterRuns: 4, extraRuns: 0, isWicket: false },
  { weight: 5, deliveryType: "legal", runs: 6, batterRuns: 6, extraRuns: 0, isWicket: false },
  { weight: 4, deliveryType: "wide", runs: 1, batterRuns: 0, extraRuns: 1, isWicket: false },
  { weight: 2, deliveryType: "no_ball", runs: 1, batterRuns: 0, extraRuns: 1, isWicket: false },
  { weight: 1, deliveryType: "bye", runs: 1, batterRuns: 0, extraRuns: 1, isWicket: false },
  { weight: 1, deliveryType: "leg_bye", runs: 1, batterRuns: 0, extraRuns: 1, isWicket: false },
  { weight: 4, deliveryType: "legal", runs: 0, batterRuns: 0, extraRuns: 0, isWicket: true },
];

const WICKET_TYPES = ["caught", "bowled", "lbw"] as const;

export function pickBallOutcome(random: () => number = Math.random): BallOutcome {
  const totalWeight = OUTCOMES.reduce((sum, outcome) => sum + outcome.weight, 0);
  let roll = random() * totalWeight;
  let picked = OUTCOMES[0]!;

  for (const outcome of OUTCOMES) {
    roll -= outcome.weight;
    if (roll < 0) {
      picked = outcome;
      break;
    }
  }

  if (!picked.isWicket) {
    return {
      deliveryType: picked.deliveryType,
      runs: picked.runs,
      batterRuns: picked.batterRuns,
      extraRuns: picked.extraRuns,
      isWicket: false,
    };
  }

  const wicketType =
    WICKET_TYPES[Math.floor(random() * WICKET_TYPES.length) % WICKET_TYPES.length]!;
  return {
    deliveryType: "legal",
    runs: 0,
    batterRuns: 0,
    extraRuns: 0,
    isWicket: true,
    wicketType,
  };
}

export interface SimulatedBall {
  matchId: string;
  ballId: string;
  seq: number;
  inningsNumber: number;
  overNumber: number;
  ballInOver: number;
  deliveryType: DeliveryType;
  runs: number;
  isWicket: boolean;
  wicketType: string | null;
  dismissedPlayer: string | null;
  striker: string | null;
  bowler: string | null;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  inningsCompleted: boolean;
  matchCompleted: boolean;
}
