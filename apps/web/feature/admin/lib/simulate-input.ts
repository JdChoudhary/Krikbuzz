export type SimulateDeliveryType = "random" | "legal" | "wide" | "no_ball" | "bye" | "leg_bye";

export interface SimulateFormState {
  deliveryType: SimulateDeliveryType;
  runs: string;
  extraRuns: string;
  isWicket: boolean;
  wicketType: string;
}

export interface SimulateRequest {
  deliveryType?: Exclude<SimulateDeliveryType, "random">;
  runs?: number;
  extraRuns?: number;
  isWicket?: boolean;
  wicketType?: string;
}

export const SIMULATE_WICKET_TYPES = [
  "bowled",
  "caught",
  "lbw",
  "run out",
  "stumped",
  "hit wicket",
] as const;

export const DEFAULT_SIMULATE_FORM: SimulateFormState = {
  deliveryType: "random",
  runs: "",
  extraRuns: "",
  isWicket: false,
  wicketType: "bowled",
};

function parseOptionalCount(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === "") return undefined;
  const parsed = Number(trimmed);
  if (!Number.isInteger(parsed) || parsed < 0) return undefined;
  return parsed;
}

/**
 * Builds the simulate request body. "Random" with no wicket sends an empty
 * body so the server picks a random ball.
 */
export function buildSimulateRequest(state: SimulateFormState): SimulateRequest {
  const request: SimulateRequest = {};
  if (state.deliveryType !== "random") {
    request.deliveryType = state.deliveryType;
    const runs = parseOptionalCount(state.runs);
    if (runs !== undefined) request.runs = runs;
    if (state.deliveryType === "wide" || state.deliveryType === "no_ball") {
      const extraRuns = parseOptionalCount(state.extraRuns);
      if (extraRuns !== undefined) request.extraRuns = extraRuns;
    }
  }
  if (state.isWicket) {
    request.isWicket = true;
    if (state.wicketType) request.wicketType = state.wicketType;
  }
  return request;
}
