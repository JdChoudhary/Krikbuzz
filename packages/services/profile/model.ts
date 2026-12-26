import { ServiceError } from "../errors";

export interface ProfilePreferencesInput {
  hideLeaderboardName?: boolean;
}

export interface ProfilePreferencesUpdate {
  hideLeaderboardName: boolean;
}

/** Validates the preference update sent by the profile page. */
export function cleanPreferencesUpdate(input: ProfilePreferencesInput): ProfilePreferencesUpdate {
  if (typeof input.hideLeaderboardName !== "boolean") {
    throw new ServiceError("Leaderboard privacy must be true or false", 400, "INVALID_PROFILE");
  }
  return { hideLeaderboardName: input.hideLeaderboardName };
}
