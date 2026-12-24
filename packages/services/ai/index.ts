import db, { and, asc, askQueries, balls, eq, innings, matches, sql } from "@repo/database";
import { ServiceError } from "../errors";
import { formatOvers, calculateRunRate } from "../match/model";
import { compose, createModel } from "./provider";
import { deliveryPhrases, listCommentary } from "./commentary";

const refusal =
  "I can only answer questions supported by this match's recorded deliveries and scores.";
type Ball = typeof balls.$inferSelect;
type Innings = typeof innings.$inferSelect;

// Match the whole request. A reference to "score" inside a prediction, a
// player-specific question or an instruction is not a request for the total.
export function answerFacts(
  question: string,
  match: typeof matches.$inferSelect,
  scores: Innings[],
  rows: Ball[],
) {
  const q = question
    .toLowerCase()
    .trim()
    .replace(/[?!.]+$/, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .replace(/ (?:right now|so far|in (?:this|the) match)$/, "");
  const current = scores.find((i) => i.inningsNumber === match.currentInnings);
  if (!current) return;
  const team = current.battingTeam;
  const overs = formatOvers(current.legalBalls);
  if (
    /^(?:(?:who(?: is|s)?) (?:the )?(?:current )?(?:top|highest)(?: run)?[- ]scorer|who (?:has )?scored (?:the )?most(?: runs)?|who has (?:the )?most runs|(?:top|highest) scorer)$/.test(
      q,
    )
  ) {
    const totals = new Map<string, number>();
    for (const b of rows) {
      if (!b.striker?.trim()) return;
      totals.set(b.striker, (totals.get(b.striker) ?? 0) + b.batterRuns);
    }
    const best = Math.max(...totals.values());
    if (!totals.size) return;
    const leaders = [...totals].filter(([, n]) => n === best).map(([name]) => name);
    const subject = leaders.join(", ");
    const runs = best + (best === 1 ? " run" : " runs");
    if (leaders.length > 1) return [[subject + " share the lead with " + runs + " each."]];
    return [
      [subject + " is the top scorer with " + runs + ".", subject + " leads with " + runs + "."],
    ];
  }
  if (
    /^(?:who (?:has )?(?:taken|took) (?:the )?most wickets|who has (?:the )?most wickets|(?:who is the )?top bowler)$/.test(
      q,
    )
  ) {
    const tally = new Map<string, number>();
    for (const b of rows) {
      if (!b.isWicket) continue;
      if (!b.wicketType) return;
      if (
        /^(run[ _-]?out|retired hurt|retired out|obstructing the field|timed out)$/i.test(
          b.wicketType,
        )
      )
        continue;
      if (
        !b.bowler ||
        !/^(bowled|caught|lbw|stumped|hit wicket|caught and bowled)$/i.test(b.wicketType)
      )
        return;
      tally.set(b.bowler, (tally.get(b.bowler) ?? 0) + 1);
    }
    if (!tally.size) return;
    const best = Math.max(...tally.values());
    const names = [...tally]
      .filter(([, n]) => n === best)
      .map(([name]) => name)
      .join(", ");
    return [["Most wickets: " + names + " (" + best + ")."]];
  }
  if (
    /^(?:(?:what is|whats|show me) (?:the )?)?(?:current |live )?(?:score|scorecard|total|match score)$/.test(
      q,
    )
  ) {
    const total = current.totalRuns + "/" + current.totalWickets;
    return [
      [team + " are " + total, team + " " + total],
      ["after " + overs + " overs.", "in " + overs + " overs."],
    ];
  }
  if (/^(?:(?:what is|whats) (?:the )?)?(?:current )?run ?rate$/.test(q) && current.legalBalls) {
    const rate = calculateRunRate(current.totalRuns, current.legalBalls);
    return [
      [
        team + " have a run rate of " + rate + ".",
        team + " are scoring " + rate + " runs per over.",
      ],
    ];
  }
  if (
    /^(?:how many runs (?:are )?(?:needed|required)(?: to win)?|runs (?:needed|required)(?: to win)?)$/.test(
      q,
    ) &&
    current.targetRuns !== null &&
    match.status === "live"
  ) {
    const remaining = current.targetRuns - current.totalRuns;
    return [[team + " need " + remaining + (remaining === 1 ? " run" : " runs") + " to win."]];
  }
  if (/^(?:how many wickets(?: have fallen| are down)?|wickets fallen)$/.test(q)) {
    return [
      [
        team +
          " have lost " +
          current.totalWickets +
          (current.totalWickets === 1 ? " wicket." : " wickets."),
      ],
    ];
  }
  const last = rows.at(-1);
  if (last && /^(?:what happened (?:on|off) the last ball|last ball)$/.test(q))
    return deliveryPhrases(last);
  if (
    /^(?:who is bowling(?: (?:this|the current) over)?|who bowled the last ball)$/.test(q) &&
    last?.bowler
  ) {
    if (
      q !== "who bowled the last ball" &&
      (match.status !== "live" ||
        last.inningsNumber !== match.currentInnings ||
        last.ballInOver === 6)
    )
      return;
    return [[last.bowler + " bowled the latest delivery."]];
  }
  const over = q.match(
    /^(?:how many )?runs (?:were scored )?in (?:the )?(?:over (\d+)|(\d+)(?:st|nd|rd|th) over)$/,
  );
  if (over) {
    const n = Number(over[1] ?? over[2]);
    const deliveries = rows.filter((b) => b.inningsId === current.id && b.overNumber === n - 1);
    if (!deliveries.length) return;
    const runs = deliveries.reduce((sum, b) => sum + b.runs, 0);
    return [["Over " + n + " has " + runs + (runs === 1 ? " recorded run." : " recorded runs.")]];
  }
  if (
    /^(?:who won(?: the match)?|result|match result)$/.test(q) &&
    match.status === "completed" &&
    scores.length === 2 &&
    scores.every((i) => i.status === "completed")
  ) {
    const [first, second] = scores as [Innings, Innings];
    if (first.totalRuns === second.totalRuns) return [["The match ended in a tie."]];
    return [
      [(first.totalRuns > second.totalRuns ? first : second).battingTeam + " won the match."],
    ];
  }
}

export class AiService {
  constructor(private readonly model = createModel()) {}
  private async match(id: string) {
    const [row] = await db.select({ id: matches.id }).from(matches).where(eq(matches.id, id));
    if (!row) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
  }
  async commentary(matchId: string, since?: number, limit?: number) {
    await this.match(matchId);
    return listCommentary(matchId, since, limit);
  }
  async askMatch({ matchId, question }: { matchId: string; question: string }) {
    const snapshot = await db.transaction(
      async (tx) => {
        const [source] = await tx
          .select({
            match: matches,
            created: sql<string>`extract(epoch from ${matches.createdAt})::text`,
          })
          .from(matches)
          .where(eq(matches.id, matchId));
        const match = source?.match;
        if (!match) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
        const scores = await tx
          .select()
          .from(innings)
          .where(and(eq(innings.matchId, matchId), eq(innings.cycleStart, match.cycleStart)))
          .orderBy(asc(innings.inningsNumber));
        const rows = await tx
          .select()
          .from(balls)
          .where(and(eq(balls.matchId, matchId), eq(balls.cycleStart, match.cycleStart)))
          .orderBy(asc(balls.seq));
        return {
          cycle: match.cycleStart,
          created: source.created,
          facts: answerFacts(question, match, scores, rows),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
    const { cycle, created, facts } = snapshot;
    const answer = facts
      ? (
          await compose(
            this.model,
            "Answer the cricket question using these verified facts. Question: " +
              JSON.stringify(question),
            facts,
          )
        ).content
      : refusal;
    // The provider ran outside the snapshot. Do not attach an old answer
    // to a fresh demo cycle or a replacement fixture under the same ID.
    const saved = await db.execute<{ id: string }>(sql`
      INSERT INTO ${askQueries} (match_id,question,answer,grounded)
      SELECT id, ${question}, ${answer}, ${Boolean(facts)}
      FROM ${matches}
      WHERE id=${matchId} AND cycle_start=${cycle}
        AND extract(epoch from created_at)::text=${created}
      RETURNING id
    `);
    if (!saved.rows.length)
      throw new ServiceError("Match restarted. Ask again.", 409, "MATCH_RESTARTED");
    return { answer };
  }
}
