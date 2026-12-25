import type { DeliveryType } from "../ball/model";
import { ServiceError } from "../errors";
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

export interface ManualBallInput {
  runs?: number;
  isWicket?: boolean;
  wicketType?: string;
  deliveryType?: DeliveryType;
  extraRuns?: number;
}

/** True when the admin supplied at least one outcome field instead of asking for a random ball. */
export function isManualBallInput(input: ManualBallInput | undefined): input is ManualBallInput {
  return Boolean(
    input &&
      [input.runs, input.isWicket, input.wicketType, input.deliveryType, input.extraRuns].some(
        (value) => value !== undefined,
      ),
  );
}

function boundedRuns(value: number | undefined, field: string): number {
  const runs = value ?? 0;
  if (!Number.isInteger(runs) || runs < 0 || runs > 36) {
    throw new ServiceError(`${field} must be an integer from 0 to 36`, 400, "INVALID_RUNS");
  }
  return runs;
}

/**
 * Turns an admin delivery request into the stored outcome. `runs` is runs off
 * the bat, or the total for byes; `extraRuns` is the extras component. A
 * no-ball with 4 off the bat and 1 extra adds 5 runs to the score. Wides and
 * no-balls stay illegal deliveries, so they do not count as legal balls.
 */
export function resolveBallOutcome(input: ManualBallInput): BallOutcome {
  const deliveryType = input.deliveryType ?? "legal";
  let batterRuns = 0;
  let extraRuns = 0;

  if (deliveryType === "legal") {
    batterRuns = boundedRuns(input.runs, "runs");
    if (input.extraRuns !== undefined && input.extraRuns !== 0) {
      throw new ServiceError(
        "Legal deliveries cannot have extra runs; use bye, leg_bye, wide or no_ball",
        400,
        "INVALID_RUNS",
      );
    }
  } else if (deliveryType === "no_ball") {
    batterRuns = boundedRuns(input.runs, "runs");
    extraRuns = input.extraRuns === undefined ? 1 : boundedRuns(input.extraRuns, "extraRuns");
    if (extraRuns < 1) {
      throw new ServiceError("A no-ball needs at least 1 extra run", 400, "INVALID_RUNS");
    }
  } else if (deliveryType === "wide") {
    const wideRuns = boundedRuns(input.runs, "runs");
    const penalty = input.extraRuns === undefined ? 1 : boundedRuns(input.extraRuns, "extraRuns");
    if (penalty < 1) {
      throw new ServiceError("A wide needs at least 1 extra run", 400, "INVALID_RUNS");
    }
    extraRuns = penalty + wideRuns;
  } else {
    const total = input.runs ?? input.extraRuns ?? 1;
    extraRuns = boundedRuns(total, "runs");
    if (extraRuns < 1) {
      throw new ServiceError(`A ${deliveryType} needs at least 1 run`, 400, "INVALID_RUNS");
    }
  }

  const isWicket = input.isWicket ?? false;
  let wicketType: string | undefined;
  if (isWicket) {
    wicketType = input.wicketType?.trim() || "bowled";
    if (wicketType.length > 40) {
      throw new ServiceError("wicketType must be 40 characters or fewer", 400, "INVALID_WICKET");
    }
  }

  return {
    deliveryType,
    runs: batterRuns + extraRuns,
    batterRuns,
    extraRuns,
    isWicket,
    ...(wicketType ? { wicketType } : {}),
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
  extraRuns: number;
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
