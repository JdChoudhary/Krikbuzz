export const CROWD_MOODS = ["excited", "nervous", "frustrated", "disappointed"] as const;
export type CrowdMood = (typeof CROWD_MOODS)[number];

export function isCrowdMood(value: string): value is CrowdMood {
  return (CROWD_MOODS as readonly string[]).includes(value);
}

export interface CrowdMoodShare {
  mood: CrowdMood;
  count: number;
  /** Whole percent. All shares add up to 100 when total > 0. */
  percent: number;
}

export interface CrowdPulse {
  matchId: string;
  total: number;
  reactionTotal: number;
  messageTotal: number;
  moods: CrowdMoodShare[];
}

export interface SeedDemoCrowdResult {
  matchId: string;
  reactions: number;
  messages: number;
  blockedMessages: number;
  skippedMessages: number;
  pulse: CrowdPulse;
}

const MOOD_WORDS: Record<CrowdMood, RegExp> = {
  excited:
    /\b(?:six|sixes|four|fours|boundary|boundaries|great|amazing|huge|love|wow|brilliant|fire|excited|start|catch|awesome|superb|yes|cracking|mast)\b/iu,
  nervous:
    /\b(?:tense|close|nervous|need|hope|tight|pressure|risky|scared|hmm|nervously|praying)\b/iu,
  frustrated:
    /\b(?:bad|terrible|awful|poor|dropped|missed|miss|wrong|waste|slow|boring|why|terrible|rubbish|what was that)\b/iu,
  disappointed:
    /\b(?:sad|unlucky|oh no|so close|heartbreak|heartbroken|too bad|almost|gutted)\b/iu,
};

/** Maps a visible chat message to a crowd mood, or null when it has no clear mood. */
export function classifyChatMood(text: string): CrowdMood | null {
  const normalized = text.normalize("NFKC").toLowerCase();
  for (const mood of CROWD_MOODS) {
    if (MOOD_WORDS[mood].test(normalized)) return mood;
  }
  return null;
}

/** Rounds counts to whole percents that always add up to 100. */
export function moodPercentages(counts: number[]): number[] {
  const total = counts.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return counts.map(() => 0);
  const exact = counts.map((value) => (value * 100) / total);
  const floors = exact.map(Math.floor);
  let remainder = 100 - floors.reduce((sum, value) => sum + value, 0);
  const order = exact
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const item of order) {
    if (remainder <= 0) break;
    floors[item.index] = (floors[item.index] ?? 0) + 1;
    remainder -= 1;
  }
  return floors;
}

export function buildCrowdPulse(
  matchId: string,
  reactionCounts: Partial<Record<CrowdMood, number>>,
  visibleChatTexts: string[],
): CrowdPulse {
  const counts: Record<CrowdMood, number> = {
    excited: 0,
    nervous: 0,
    frustrated: 0,
    disappointed: 0,
  };
  let reactionTotal = 0;
  for (const mood of CROWD_MOODS) {
    const amount = Math.max(0, Math.trunc(reactionCounts[mood] ?? 0));
    counts[mood] = amount;
    reactionTotal += amount;
  }
  let messageTotal = 0;
  for (const text of visibleChatTexts) {
    const mood = classifyChatMood(text);
    if (!mood) continue;
    counts[mood] += 1;
    messageTotal += 1;
  }
  const percents = moodPercentages(CROWD_MOODS.map((mood) => counts[mood]));
  return {
    matchId,
    total: reactionTotal + messageTotal,
    reactionTotal,
    messageTotal,
    moods: CROWD_MOODS.map((mood, index) => ({
      mood,
      count: counts[mood],
      percent: percents[index] ?? 0,
    })),
  };
}
