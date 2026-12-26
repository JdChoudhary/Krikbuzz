import type { balls, innings } from "@repo/database";
import { calculateRunRate, formatOvers } from "../match/model";
import { compose, type Model } from "./provider";

type InningsRow = typeof innings.$inferSelect;
type BallRow = typeof balls.$inferSelect;

function clean(value: string | null | undefined) {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function runsLabel(runs: number) {
  return runs + (runs === 1 ? " run" : " runs");
}

function plural(count: number, word: string) {
  return count === 1 ? word : word + "s";
}

const BOWLER_WICKET_TYPES = /^(bowled|caught|lbw|stumped|hit wicket|caught and bowled)$/i;

/**
 * Build the verified end-of-innings facts. The summary is composed only from
 * these phrases, and the three highlights come straight from the stored balls.
 */
export function buildInningsFacts(inningsRow: InningsRow, rows: BallRow[]) {
  const team = clean(inningsRow.battingTeam) || "The batting side";
  const score = `${inningsRow.totalRuns}/${inningsRow.totalWickets}`;
  const overs = formatOvers(inningsRow.legalBalls);
  const runRate = calculateRunRate(inningsRow.totalRuns, inningsRow.legalBalls).toFixed(2);
  const deliveries = rows.filter((row) => row.inningsId === inningsRow.id);

  const batters = new Map<string, { runs: number; balls: number }>();
  const bowlers = new Map<string, { balls: number; runs: number; wickets: number }>();
  const overRuns = new Map<number, number>();

  for (const row of deliveries) {
    overRuns.set(row.overNumber, (overRuns.get(row.overNumber) ?? 0) + row.runs);

    const striker = clean(row.striker);
    if (striker) {
      const entry = batters.get(striker) ?? { runs: 0, balls: 0 };
      entry.runs += row.batterRuns;
      if (row.isLegal || row.deliveryType === "no_ball") entry.balls += 1;
      batters.set(striker, entry);
    }

    const bowler = clean(row.bowler);
    if (bowler) {
      const entry = bowlers.get(bowler) ?? { balls: 0, runs: 0, wickets: 0 };
      if (row.isLegal) entry.balls += 1;
      if (row.deliveryType !== "bye" && row.deliveryType !== "leg_bye") entry.runs += row.runs;
      if (row.isWicket && row.wicketType && BOWLER_WICKET_TYPES.test(row.wicketType)) {
        entry.wickets += 1;
      }
      bowlers.set(bowler, entry);
    }
  }

  const top = [...batters]
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls || a.name.localeCompare(b.name))[0];
  const best = [...bowlers]
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs || b.balls - a.balls)[0];
  const economical = [...bowlers]
    .map(([name, stats]) => ({
      name,
      ...stats,
      rate: stats.balls ? calculateRunRate(stats.runs, stats.balls) : Number.POSITIVE_INFINITY,
    }))
    .filter((row) => row.balls > 0)
    .sort((a, b) => a.rate - b.rate || a.runs - b.runs || a.name.localeCompare(b.name))[0];
  const biggestOver = [...overRuns]
    .map(([over, runs]) => ({ over, runs }))
    .sort((a, b) => b.runs - a.runs || a.over - b.over)[0];

  const scoreLine = [
    `${team} ${score} in ${overs} overs.`,
    `${team} finished ${inningsRow.totalWickets >= 10 ? "all out for" : "on"} ${score} in ${overs} overs.`,
  ];
  const battingLine = top
    ? [
        `${top.name} top-scored with ${runsLabel(top.runs)} from ${top.balls} ${plural(top.balls, "ball")}.`,
        `${top.name} led the batting with ${top.runs} off ${top.balls} ${plural(top.balls, "ball")}.`,
      ]
    : ["No batter faced a delivery.", "There were no batter deliveries."];

  let closingLine: string[];
  if (best && best.wickets > 0) {
    closingLine = [
      `${best.name} took ${best.wickets}/${best.runs} with the best bowling figures.`,
      `${best.name} led the bowling with ${best.wickets} ${plural(best.wickets, "wicket")} for ${best.runs} ${plural(best.runs, "run")}.`,
    ];
  } else if (inningsRow.targetRuns !== null) {
    if (inningsRow.totalRuns >= inningsRow.targetRuns) {
      const wicketsLeft = Math.max(0, 10 - inningsRow.totalWickets);
      closingLine = [
        `${team} chased ${inningsRow.targetRuns} with ${wicketsLeft} ${plural(wicketsLeft, "wicket")} in hand.`,
        `${team} passed the target of ${inningsRow.targetRuns}.`,
      ];
    } else {
      const margin = inningsRow.targetRuns - inningsRow.totalRuns;
      closingLine = [
        `${team} fell short of ${inningsRow.targetRuns} by ${runsLabel(margin)}.`,
        `${team} finished ${runsLabel(margin)} short of the target.`,
      ];
    }
  } else if (inningsRow.totalWickets >= 10) {
    closingLine = [`${team} were bowled out.`, `The innings ended with ${team} all out.`];
  } else {
    closingLine = [
      `${team} scored at ${runRate} runs per over.`,
      `The innings ended after ${overs} overs.`,
    ];
  }

  const candidates: Array<string | null | undefined> = [
    top
      ? `Top score: ${top.name} ${top.runs} (${top.balls} ${plural(top.balls, "ball")}).`
      : "Top score: no runs off the bat.",
    best && best.wickets > 0
      ? `Best bowling: ${best.name} ${best.wickets}/${best.runs}.`
      : economical
        ? `Best economy: ${economical.name} ${economical.rate.toFixed(2)} runs per over.`
        : null,
    biggestOver
      ? `Biggest over: over ${biggestOver.over + 1} with ${runsLabel(biggestOver.runs)}.`
      : null,
    `Total: ${team} ${score} in ${overs} overs.`,
    `Run rate: ${runRate} runs per over.`,
    `Extras: ${runsLabel(inningsRow.extras)}.`,
    `Innings ended after ${overs} overs.`,
  ];
  const highlights: string[] = [];
  for (const candidate of candidates) {
    if (candidate && !highlights.includes(candidate)) highlights.push(candidate);
    if (highlights.length === 3) break;
  }
  while (highlights.length < 3) highlights.push(`Innings total: ${score} in ${overs} overs.`);

  return {
    summaryPhrases: [scoreLine, battingLine, closingLine],
    highlights: [highlights[0]!, highlights[1]!, highlights[2]!] as [string, string, string],
  };
}

export async function generateInningsSummary(
  model: Model,
  inningsRow: InningsRow,
  rows: BallRow[],
) {
  const facts = buildInningsFacts(inningsRow, rows);
  const result = await compose(
    model,
    "Write a concise end-of-innings cricket summary in three short sentences.",
    facts.summaryPhrases,
    {
      functionId: "match.innings-summary",
      traceName: "match.innings-summary",
      sessionId: "match:" + inningsRow.matchId,
      tags: ["match", "summary"],
      metadata: {
        matchId: inningsRow.matchId,
        inningsId: inningsRow.id,
        inningsNumber: String(inningsRow.inningsNumber),
      },
    },
  );
  return { summary: result.content, highlights: facts.highlights, model: result.model };
}
