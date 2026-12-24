export type PitchRole = "striker" | "nonStriker" | "bowler" | "keeper" | "fielder";

export interface PitchSpot {
  id: string;
  role: PitchRole;
  position: string;
  short: string;
  x: number;
  y: number;
}

/**
 * Demo field placement geometry, shared by the live pitch view. Batter,
 * non-striker and bowler names come from live ball data. Fielder labels are
 * demo positions because player-level fielding data is not stored yet.
 */
export const PITCH_SPOTS: PitchSpot[] = [
  { id: "striker", role: "striker", position: "Striker", short: "ST", x: 200, y: 232 },
  { id: "non-striker", role: "nonStriker", position: "Non-striker", short: "NS", x: 200, y: 168 },
  { id: "bowler", role: "bowler", position: "Bowler", short: "BW", x: 200, y: 124 },
  { id: "keeper", role: "keeper", position: "Keeper", short: "KP", x: 200, y: 288 },
  { id: "slip", role: "fielder", position: "Slip", short: "SL", x: 238, y: 276 },
  { id: "third-man", role: "fielder", position: "Third man", short: "TM", x: 306, y: 308 },
  { id: "point", role: "fielder", position: "Point", short: "PT", x: 326, y: 232 },
  { id: "cover", role: "fielder", position: "Cover", short: "CV", x: 328, y: 172 },
  { id: "mid-off", role: "fielder", position: "Mid-off", short: "MO", x: 286, y: 118 },
  { id: "mid-on", role: "fielder", position: "Mid-on", short: "MN", x: 236, y: 80 },
  { id: "midwicket", role: "fielder", position: "Midwicket", short: "MW", x: 152, y: 94 },
  { id: "square-leg", role: "fielder", position: "Square leg", short: "SQ", x: 88, y: 168 },
  { id: "fine-leg", role: "fielder", position: "Fine leg", short: "FL", x: 108, y: 318 },
];
