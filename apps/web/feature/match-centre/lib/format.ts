import type { BallItem } from "./types";

export type BallTone = "dot" | "run" | "boundary" | "six" | "wicket" | "extra";

export function ballTone(ball: BallItem): BallTone {
  if (ball.isWicket) return "wicket";
  if (ball.deliveryType !== "legal") return "extra";
  if (ball.runs === 6) return "six";
  if (ball.runs === 4) return "boundary";
  if (ball.runs === 0) return "dot";
  return "run";
}

export function ballLabel(ball: BallItem): string {
  if (ball.isWicket) return "W";
  if (ball.deliveryType === "wide") return ball.runs > 1 ? `${ball.runs - 1}wd` : "wd";
  if (ball.deliveryType === "no_ball") return "nb";
  if (ball.deliveryType === "bye") return `${ball.runs}b`;
  if (ball.deliveryType === "leg_bye") return `${ball.runs}lb`;
  return String(ball.runs);
}

export function ballText(ball: BallItem): string {
  const bowler = ball.bowler ?? "Bowler";
  const striker = ball.striker ?? "Batter";
  if (ball.isWicket) {
    const how = ball.wicketType ? ` (${ball.wicketType})` : "";
    const who = ball.dismissedPlayer ? ` — ${ball.dismissedPlayer} out` : "";
    return `${bowler} to ${striker}${who}${how}.`;
  }
  if (ball.deliveryType === "wide") return `${bowler} to ${striker}, wide, ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
  if (ball.deliveryType === "no_ball") return `${bowler} to ${striker}, no-ball, ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
  if (ball.runs === 0) return `${bowler} to ${striker}, no run.`;
  if (ball.runs === 4) return `${bowler} to ${striker}, FOUR!`;
  if (ball.runs === 6) return `${bowler} to ${striker}, SIX!`;
  return `${bowler} to ${striker}, ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
}

export function nextOverNumber(legalBalls: number, ballsInCurrentOver: number): number {
  return ballsInCurrentOver > 0
    ? Math.floor(legalBalls / 6) + 1
    : Math.floor(legalBalls / 6);
}

/** Short format label for an innings length, for example "T20" instead of "20 overs". */
export function matchFormatLabel(oversPerInnings: number | null | undefined): string {
  if (!oversPerInnings) return "";
  if (oversPerInnings === 20) return "T20";
  return `${oversPerInnings} overs`;
}

export function formatTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
