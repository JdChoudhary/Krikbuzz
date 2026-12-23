export const DELIVERY_TYPES = ["legal", "wide", "no_ball", "bye", "leg_bye"] as const;
export type DeliveryType = (typeof DELIVERY_TYPES)[number];

/** Byes and leg byes are legal deliveries. Wides and no-balls are not. */
export const LEGAL_DELIVERY_TYPES: readonly DeliveryType[] = ["legal", "bye", "leg_bye"];

export function isLegalDelivery(type: DeliveryType): boolean {
  return LEGAL_DELIVERY_TYPES.includes(type);
}

export interface AppendBallInput {
  matchId: string;
  inningsNumber?: number;
  deliveryType?: DeliveryType;
  /** Runs added to the team total on this delivery. */
  runs: number;
  /** Runs credited to the batter. Defaults to team runs on ordinary deliveries, otherwise zero. */
  batterRuns?: number;
  /** Extras on this delivery. Defaults to runs - batterRuns. */
  extraRuns?: number;
  isWicket?: boolean;
  wicketType?: string;
  dismissedPlayer?: string;
  striker?: string;
  nonStriker?: string;
  bowler?: string;
}

export const MAX_REPLAY_BALLS = 5000;

export interface ReplayOptions {
  since?: number;
  limit?: number;
}
