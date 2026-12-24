/**
 * Demo preview data for matches that have not started yet. The API does not
 * store squads, form, weather or pitch reports, so these rows are sample
 * values shown behind a "Preview data" label.
 */

export type PlayerRole = "Batter" | "Wicketkeeper" | "All-rounder" | "Bowler";

export interface SquadPlayer {
  name: string;
  role: PlayerRole;
  captain?: boolean;
}

export interface TeamPreview {
  form: Array<"W" | "L" | "D">;
  squad: SquadPlayer[];
}

export interface MatchPreview {
  home: TeamPreview;
  away: TeamPreview;
  weather: {
    condition: string;
    temperatureC: number;
    humidityPercent: number;
    rainChancePercent: number;
  };
  pitch: {
    pacePercent: number;
    spinPercent: number;
    note: string;
  };
}

const INDIA_SQUAD: SquadPlayer[] = [
  { name: "Rohit Sharma", role: "Batter", captain: true },
  { name: "Shubman Gill", role: "Batter" },
  { name: "Virat Kohli", role: "Batter" },
  { name: "Suryakumar Yadav", role: "Batter" },
  { name: "Rishabh Pant", role: "Wicketkeeper" },
  { name: "Hardik Pandya", role: "All-rounder" },
  { name: "Ravindra Jadeja", role: "All-rounder" },
  { name: "Axar Patel", role: "All-rounder" },
  { name: "Kuldeep Yadav", role: "Bowler" },
  { name: "Jasprit Bumrah", role: "Bowler" },
  { name: "Mohammed Siraj", role: "Bowler" },
];

const AUSTRALIA_SQUAD: SquadPlayer[] = [
  { name: "Travis Head", role: "Batter" },
  { name: "David Warner", role: "Batter" },
  { name: "Mitchell Marsh", role: "Batter", captain: true },
  { name: "Glenn Maxwell", role: "All-rounder" },
  { name: "Marcus Stoinis", role: "All-rounder" },
  { name: "Tim David", role: "Batter" },
  { name: "Matthew Wade", role: "Wicketkeeper" },
  { name: "Pat Cummins", role: "Bowler" },
  { name: "Mitchell Starc", role: "Bowler" },
  { name: "Adam Zampa", role: "Bowler" },
  { name: "Josh Hazlewood", role: "Bowler" },
];

function fallbackSquad(team: string): SquadPlayer[] {
  const name = team.trim() || "Team";
  return [
    { name: `${name} Opener`, role: "Batter", captain: true },
    { name: `${name} Top Order`, role: "Batter" },
    { name: `${name} Middle Order`, role: "Batter" },
    { name: `${name} Finisher`, role: "Batter" },
    { name: `${name} Wicketkeeper`, role: "Wicketkeeper" },
    { name: `${name} All-rounder 1`, role: "All-rounder" },
    { name: `${name} All-rounder 2`, role: "All-rounder" },
    { name: `${name} Spinner`, role: "Bowler" },
    { name: `${name} Seamer 1`, role: "Bowler" },
    { name: `${name} Seamer 2`, role: "Bowler" },
    { name: `${name} Seamer 3`, role: "Bowler" },
  ];
}

function teamPreview(team: string, index: 0 | 1): TeamPreview {
  const normalised = team.trim().toLowerCase();
  let squad: SquadPlayer[];
  if (normalised.includes("india")) {
    squad = INDIA_SQUAD;
  } else if (normalised.includes("australia")) {
    squad = AUSTRALIA_SQUAD;
  } else {
    squad = fallbackSquad(team);
  }
  return {
    form: index === 0 ? ["W", "L", "W", "W", "L"] : ["L", "W", "L", "W", "W"],
    squad,
  };
}

/** Demo averages for the "Did not bat" list on completed demo matches. */
const DEMO_AVERAGES: Record<string, number> = {
  "Rohit Sharma": 32.1,
  "Shubman Gill": 41.5,
  "Virat Kohli": 48.7,
  "Suryakumar Yadav": 36.2,
  "Rishabh Pant": 29.4,
  "Hardik Pandya": 27.8,
  "Ravindra Jadeja": 24.6,
  "Axar Patel": 18.9,
  "Kuldeep Yadav": 9.4,
  "Jasprit Bumrah": 6.2,
  "Mohammed Siraj": 5.8,
  "Travis Head": 33.6,
  "David Warner": 39.2,
  "Mitchell Marsh": 35.1,
  "Glenn Maxwell": 30.7,
  "Marcus Stoinis": 26.3,
  "Tim David": 22.8,
  "Matthew Wade": 21.4,
  "Pat Cummins": 16.9,
  "Mitchell Starc": 14.5,
  "Adam Zampa": 8.7,
  "Josh Hazlewood": 6.5,
};

/** Returns a known demo squad, or null when the team has no named squad. */
export function squadForTeam(team: string): SquadPlayer[] | null {
  const normalised = team.trim().toLowerCase();
  if (normalised.includes("india")) return INDIA_SQUAD;
  if (normalised.includes("australia")) return AUSTRALIA_SQUAD;
  return null;
}

export function didNotBatPlayers(
  team: string,
  battedNames: Iterable<string>,
): { name: string; average: number }[] | null {
  const squad = squadForTeam(team);
  if (!squad) return null;
  const played = new Set(battedNames);
  const rows = squad
    .filter((player) => !played.has(player.name))
    .map((player) => ({
      name: player.name,
      average: DEMO_AVERAGES[player.name] ?? 0,
    }));
  return rows.length > 0 ? rows : null;
}

export function buildMatchPreview(homeTeam: string, awayTeam: string): MatchPreview {
  return {
    home: teamPreview(homeTeam, 0),
    away: teamPreview(awayTeam, 1),
    weather: {
      condition: "Clear evening",
      temperatureC: 26,
      humidityPercent: 68,
      rainChancePercent: 10,
    },
    pitch: {
      pacePercent: 60,
      spinPercent: 40,
      note: "Good batting surface with true bounce. New ball can move a little under lights.",
    },
  };
}
