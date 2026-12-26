import type { CrowdMood } from "./model";

export const DEMO_CROWD_FANS = [
  { id: "demo-fan-1", name: "Aarav", email: "aarav@demo.krikbuzz.local" },
  { id: "demo-fan-2", name: "Maya", email: "maya@demo.krikbuzz.local" },
  { id: "demo-fan-3", name: "Zoya", email: "zoya@demo.krikbuzz.local" },
] as const;

export interface SampleCrowdMessage {
  userId: string;
  text: string;
  minutesAgo: number;
  status: "visible" | "blocked";
}

export const DEMO_CROWD_MESSAGES: readonly SampleCrowdMessage[] = [
  { userId: "demo-fan-1", text: "What a start from India!", minutesAgo: 9, status: "visible" },
  { userId: "demo-fan-2", text: "That six from Shubman was huge!", minutesAgo: 8, status: "visible" },
  { userId: "demo-fan-3", text: "Australia need a wicket here.", minutesAgo: 7, status: "visible" },
  { userId: "demo-fan-1", text: "Great catch! Big wicket for Cummins.", minutesAgo: 6, status: "visible" },
  { userId: "demo-fan-2", text: "Poor fielding, we dropped an easy chance.", minutesAgo: 5, status: "visible" },
  { userId: "demo-fan-3", text: "This last over is so tense!", minutesAgo: 4, status: "visible" },
  { userId: "demo-fan-1", text: "Why play that shot? That was a waste.", minutesAgo: 3, status: "visible" },
  { userId: "demo-fan-2", text: "Oh no, that was so close.", minutesAgo: 2, status: "visible" },
  { userId: "demo-fan-3", text: "So sad, that was almost there.", minutesAgo: 1, status: "visible" },
  { userId: "demo-fan-1", text: "you are stupid", minutesAgo: 4, status: "blocked" },
];

export const DEMO_CROWD_REACTIONS: readonly { userId: string; reaction: CrowdMood }[] = [
  { userId: "demo-fan-1", reaction: "excited" },
  { userId: "demo-fan-2", reaction: "nervous" },
  { userId: "demo-fan-3", reaction: "frustrated" },
];
