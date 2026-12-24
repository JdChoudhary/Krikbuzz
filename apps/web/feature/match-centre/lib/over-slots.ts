import { ballLabel, ballTone } from "./format";
import type { BallItem } from "./types";
import type { OverGroup, OverSlot } from "./scorecard";

function slotTone(ball: BallItem): OverSlot["tone"] {
  if (ball.deliveryType === "wide" || ball.deliveryType === "no_ball") return "extra";
  return ballTone(ball);
}

function spokenLabel(ball: BallItem): string {
  if (ball.isWicket) return "wicket";
  if (ball.deliveryType === "wide") return "wide, extra ball";
  if (ball.deliveryType === "no_ball") return "no-ball, extra ball";
  if (ball.deliveryType === "bye") return `bye, ${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
  if (ball.deliveryType === "leg_bye") {
    return `leg bye, ${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
  }
  if (ball.runs === 0) return "dot ball";
  if (ball.runs === 4) return "four";
  if (ball.runs === 6) return "six";
  return `${ball.runs} run${ball.runs === 1 ? "" : "s"}`;
}

/**
 * Builds the six legal-ball slots for an over. Wide and no-ball deliveries
 * add an extra slot so the over can show more than six deliveries, while the
 * remaining legal slots stay aligned. The extra slot has an empty placeholder
 * marker underneath so the current over stays easy to read.
 */
export function buildOverSlots(over: OverGroup | null): OverSlot[] {
  if (!over) return [];
  const slots: OverSlot[] = over.balls.map((ball) => ({
    key: ball.id,
    ball,
    label: ballLabel(ball),
    tone: slotTone(ball),
    spoken: spokenLabel(ball),
  }));

  const emptyCount = Math.max(0, 6 - over.legalBalls);
  const firstSeq = over.balls[0]?.seq ?? over.number * 100 + 1;
  for (let index = 0; index < emptyCount; index += 1) {
    slots.push({
      key: `empty-${over.number}-${firstSeq}-${index}`,
      ball: null,
      label: "",
      tone: "empty",
      spoken: "Yet to bowl",
    });
  }
  return slots;
}
