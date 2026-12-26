export const WIN_VOTE_SIDES = ["home", "away"] as const;
export type WinVoteSide = (typeof WIN_VOTE_SIDES)[number];

export function isWinVoteSide(value: string): value is WinVoteSide {
  return (WIN_VOTE_SIDES as readonly string[]).includes(value);
}

export interface WinVoteTally {
  matchId: string;
  homeTeam: string;
  awayTeam: string;
  totalVotes: number;
  homeVotes: number;
  awayVotes: number;
  /** Whole percent, 0 when there are no votes. */
  homePercent: number;
  awayPercent: number;
  /** The requesting fan's current pick, or null when signed out or not voted. */
  choice: WinVoteSide | null;
}
