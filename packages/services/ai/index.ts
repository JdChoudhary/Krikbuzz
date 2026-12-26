import db, {
  and,
  asc,
  askQueries,
  balls,
  eq,
  innings,
  inningsSummaries,
  matches,
  sql,
} from "@repo/database";
import { z } from "zod";
import { ServiceError } from "../errors";
import { BALLS_PER_OVER, calculateRunRate, formatOvers } from "../match/model";
import { compose, createAskModel, type Model } from "./provider";
import { deliveryPhrases, listCommentary, type CommentaryLanguage } from "./commentary";
import { summarizeInnings } from "./innings-summary";
import { withAiTrace } from "./telemetry";

const refusal =
  "I can only answer questions supported by this match's recorded deliveries and scores.";
type Ball = typeof balls.$inferSelect;
type Innings = typeof innings.$inferSelect;

const BOWLER_WICKET = /^(bowled|caught|lbw|stumped|hit wicket|caught and bowled)$/i;
const NON_BOWLER_WICKET = /^(run[ _-]?out|retired hurt|retired out|obstructing the field|timed out)$/i;

const askIntentSchema = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("top_scorer") }),
  z.object({ intent: z.literal("top_scorers_list") }),
  z.object({ intent: z.literal("top_bowler") }),
  z.object({ intent: z.literal("score") }),
  z.object({ intent: z.literal("run_rate") }),
  z.object({ intent: z.literal("runs_needed") }),
  z.object({ intent: z.literal("target") }),
  z.object({ intent: z.literal("overs_remaining") }),
  z.object({ intent: z.literal("wickets_fallen") }),
  z.object({ intent: z.literal("wickets_list") }),
  z.object({ intent: z.literal("last_ball") }),
  z.object({ intent: z.literal("current_bowler") }),
  z.object({ intent: z.literal("current_batters") }),
  z.object({ intent: z.literal("boundaries"), kind: z.enum(["all", "four", "six"]).default("all") }),
  z.object({ intent: z.literal("extras") }),
  z.object({ intent: z.literal("teams") }),
  z.object({ intent: z.literal("result") }),
  z.object({ intent: z.literal("over_runs"), over: z.number().int().positive() }),
  z.object({ intent: z.literal("player_batting"), player: z.string().trim().min(1).max(80) }),
  z.object({ intent: z.literal("player_bowling"), player: z.string().trim().min(1).max(80) }),
  z.object({ intent: z.literal("unsupported") }),
]);

type AskIntent = z.infer<typeof askIntentSchema>;

function normalizeQuestion(question: string) {
  return question
    .toLowerCase()
    .trim()
    .replace(/[?!.]+$/, "")
    .replace(/[’']/g, "")
    .replace(/\s+/g, " ")
    .replace(/ (?:right now|so far|in (?:this|the) match)$/, "");
}

function plural(n: number, singular: string, pluralWord = singular + "s") {
  return n + " " + (n === 1 ? singular : pluralWord);
}

function resolvePlayerName(query: string, names: Iterable<string>): string | undefined {
  const target = query.toLowerCase().trim();
  if (!target) return undefined;
  const list = [...new Set([...names].map((n) => n.trim()).filter(Boolean))];
  const exact = list.find((n) => n.toLowerCase() === target);
  if (exact) return exact;
  const matchesList = list.filter((n) => {
    const lower = n.toLowerCase();
    return lower.includes(target) || lower.split(/\s+/).some((part) => part === target);
  });
  return matchesList.length === 1 ? matchesList[0] : undefined;
}

function computeIntentFacts(
  intent: AskIntent,
  match: typeof matches.$inferSelect,
  scores: Innings[],
  rows: Ball[],
): string[][] | undefined {
  const current = scores.find((i) => i.inningsNumber === match.currentInnings);
  if (!current) return;
  const team = current.battingTeam;
  const overs = formatOvers(current.legalBalls);
  const currentRows = rows.filter((b) => b.inningsId === current.id);
  const last = rows.at(-1);

  switch (intent.intent) {
    case "unsupported":
      return;

    case "top_scorer": {
      const totals = new Map<string, number>();
      for (const b of rows) {
        if (!b.striker?.trim()) return;
        totals.set(b.striker, (totals.get(b.striker) ?? 0) + b.batterRuns);
      }
      if (!totals.size) return;
      const best = Math.max(...totals.values());
      const leaders = [...totals].filter(([, n]) => n === best).map(([name]) => name);
      const runs = plural(best, "run");
      if (leaders.length > 1) return [[leaders.join(", ") + " share the lead with " + runs + " each."]];
      return [
        [leaders[0] + " is the top scorer with " + runs + ".", leaders[0] + " leads with " + runs + "."],
      ];
    }

    case "top_scorers_list": {
      const totals = new Map<string, { runs: number; balls: number }>();
      for (const b of rows) {
        if (!b.striker?.trim()) continue;
        const entry = totals.get(b.striker) ?? { runs: 0, balls: 0 };
        entry.runs += b.batterRuns;
        if (b.isLegal || b.deliveryType === "no_ball") entry.balls += 1;
        totals.set(b.striker, entry);
      }
      if (!totals.size) return;
      const top = [...totals]
        .sort((a, b) => b[1].runs - a[1].runs || a[1].balls - b[1].balls)
        .slice(0, 3)
        .map(([name, stat]) => `${name} ${stat.runs} (${stat.balls})`);
      return [["Top scorers: " + top.join(", ") + "."]];
    }

    case "top_bowler": {
      const tally = new Map<string, number>();
      for (const b of rows) {
        if (!b.isWicket) continue;
        if (!b.wicketType) return;
        if (NON_BOWLER_WICKET.test(b.wicketType)) continue;
        if (!b.bowler || !BOWLER_WICKET.test(b.wicketType)) return;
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

    case "score": {
      const total = current.totalRuns + "/" + current.totalWickets;
      return [
        [team + " are " + total, team + " " + total],
        ["after " + overs + " overs.", "in " + overs + " overs."],
      ];
    }

    case "run_rate": {
      if (!current.legalBalls) return;
      const rate = calculateRunRate(current.totalRuns, current.legalBalls);
      return [
        [
          team + " have a run rate of " + rate + ".",
          team + " are scoring " + rate + " runs per over.",
        ],
      ];
    }

    case "runs_needed": {
      if (current.targetRuns === null || match.status !== "live") return;
      const remaining = Math.max(0, current.targetRuns - current.totalRuns);
      return [[team + " need " + plural(remaining, "run") + " to win."]];
    }

    case "target": {
      if (current.targetRuns === null) return;
      return [[team + " have a target of " + current.targetRuns + " runs."]];
    }

    case "overs_remaining": {
      if (match.status !== "live") return;
      const totalBalls = match.oversPerInnings * BALLS_PER_OVER;
      const left = Math.max(0, totalBalls - current.legalBalls);
      return [
        [
          formatOvers(left) + " overs (" + plural(left, "legal ball") + ") remaining in this innings.",
        ],
      ];
    }

    case "wickets_fallen": {
      return [[team + " have lost " + plural(current.totalWickets, "wicket") + "."]];
    }

    case "wickets_list": {
      const wickets = currentRows.filter((b) => b.isWicket);
      if (!wickets.length) return [[team + " have not lost any wickets in this innings."]];
      const items = wickets.map((b) => {
        const who = b.dismissedPlayer || b.striker || "Batter";
        const how = b.wicketType ? " (" + b.wicketType.replace(/[_-]/g, " ") + ")" : "";
        return who + how;
      });
      return [["Wickets fallen: " + items.join(", ") + "."]];
    }

    case "last_ball": {
      if (!last) return;
      return deliveryPhrases(last);
    }

    case "current_bowler": {
      if (!last?.bowler) return;
      if (
        match.status !== "live" ||
        last.inningsNumber !== match.currentInnings ||
        last.ballInOver === 6
      )
        return;
      return [[last.bowler + " bowled the latest delivery."]];
    }

    case "current_batters": {
      const currentLast = currentRows.at(-1);
      if (!currentLast || match.status !== "live") return;
      const active = [currentLast.striker, currentLast.nonStriker].filter(
        (n): n is string => Boolean(n?.trim()),
      );
      if (!active.length) return;
      const lines = active.map((name) => {
        const faced = currentRows.filter((b) => b.striker === name);
        const runs = faced.reduce((s, b) => s + b.batterRuns, 0);
        const ballsFaced = faced.filter((b) => b.isLegal || b.deliveryType === "no_ball").length;
        return name + " " + runs + " (" + ballsFaced + ")";
      });
      return [["At the crease: " + lines.join(" and ") + "."]];
    }

    case "boundaries": {
      const fours = currentRows.filter((b) => b.batterRuns === 4).length;
      const sixes = currentRows.filter((b) => b.batterRuns === 6).length;
      if (intent.kind === "four") return [[team + " have hit " + plural(fours, "four") + " in this innings."]];
      if (intent.kind === "six") return [[team + " have hit " + plural(sixes, "six", "sixes") + " in this innings."]];
      return [
        [
          team +
            " have hit " +
            plural(fours, "four") +
            " and " +
            plural(sixes, "six", "sixes") +
            " in this innings.",
        ],
      ];
    }

    case "extras": {
      let wides = 0;
      let noBalls = 0;
      let byes = 0;
      let legByes = 0;
      for (const b of currentRows) {
        if (b.deliveryType === "wide") wides += b.extraRuns;
        else if (b.deliveryType === "no_ball") noBalls += b.extraRuns;
        else if (b.deliveryType === "bye") byes += b.extraRuns;
        else if (b.deliveryType === "leg_bye") legByes += b.extraRuns;
      }
      return [
        [
          team +
            " extras: " +
            current.extras +
            " (wides " +
            wides +
            ", no-balls " +
            noBalls +
            ", byes " +
            byes +
            ", leg byes " +
            legByes +
            ").",
        ],
      ];
    }

    case "teams": {
      return [
        [
          current.battingTeam + " are batting against " + current.bowlingTeam + ".",
        ],
      ];
    }

    case "over_runs": {
      const deliveries = currentRows.filter((b) => b.overNumber === intent.over - 1);
      if (!deliveries.length) return;
      const runs = deliveries.reduce((sum, b) => sum + b.runs, 0);
      return [["Over " + intent.over + " has " + plural(runs, "recorded run") + "."]];
    }

    case "player_batting": {
      const player = resolvePlayerName(
        intent.player,
        rows.map((b) => b.striker ?? ""),
      );
      if (!player) return;
      const faced = rows.filter((b) => b.striker === player);
      if (!faced.length) return;
      const runs = faced.reduce((s, b) => s + b.batterRuns, 0);
      const ballsFaced = faced.filter((b) => b.isLegal || b.deliveryType === "no_ball").length;
      const fours = faced.filter((b) => b.batterRuns === 4).length;
      const sixes = faced.filter((b) => b.batterRuns === 6).length;
      const sr = ballsFaced ? ((runs * 100) / ballsFaced).toFixed(1) : "0.0";
      return [
        [
          player +
            " has " +
            plural(runs, "run") +
            " off " +
            plural(ballsFaced, "ball") +
            " (" +
            fours +
            "x4, " +
            sixes +
            "x6, SR " +
            sr +
            ").",
        ],
      ];
    }

    case "player_bowling": {
      const player = resolvePlayerName(
        intent.player,
        rows.map((b) => b.bowler ?? ""),
      );
      if (!player) return;
      const bowled = rows.filter((b) => b.bowler === player);
      if (!bowled.length) return;
      const legal = bowled.filter((b) => b.isLegal).length;
      const runsConceded = bowled
        .filter((b) => b.deliveryType !== "bye" && b.deliveryType !== "leg_bye")
        .reduce((s, b) => s + b.runs, 0);
      const wickets = bowled.filter(
        (b) => b.isWicket && b.wicketType && BOWLER_WICKET.test(b.wicketType),
      ).length;
      const econ = legal ? calculateRunRate(runsConceded, legal).toFixed(2) : "0.00";
      return [
        [
          player +
            " bowling figures: " +
            wickets +
            "/" +
            runsConceded +
            " in " +
            formatOvers(legal) +
            " overs (Econ " +
            econ +
            ").",
        ],
      ];
    }

    case "result": {
      if (
        match.status !== "completed" ||
        scores.length !== 2 ||
        !scores.every((i) => i.status === "completed")
      )
        return;
      const [first, second] = scores as [Innings, Innings];
      if (first.totalRuns === second.totalRuns) return [["The match ended in a tie."]];
      return [
        [(first.totalRuns > second.totalRuns ? first : second).battingTeam + " won the match."],
      ];
    }
  }
}

export function matchRegexIntent(question: string): AskIntent | undefined {
  const q = normalizeQuestion(question);
  if (
    /^(?:(?:who(?: is|s)?) (?:the )?(?:current )?(?:top|highest)(?: run)?[- ]scorer|who (?:has )?scored (?:the )?most(?: runs)?|who has (?:the )?most runs|(?:top|highest) scorer)$/.test(
      q,
    )
  ) {
    return { intent: "top_scorer" };
  }
  if (/^(?:top (?:3|three) (?:scorers|batters)|leading scorers|top scorers)$/.test(q)) {
    return { intent: "top_scorers_list" };
  }
  if (
    /^(?:who (?:has )?(?:taken|took) (?:the )?most wickets|who has (?:the )?most wickets|(?:who is the )?top bowler)$/.test(
      q,
    )
  ) {
    return { intent: "top_bowler" };
  }
  if (
    /^(?:(?:what is|whats|show me) (?:the )?)?(?:current |live )?(?:score|scorecard|total|match score)$/.test(
      q,
    )
  ) {
    return { intent: "score" };
  }
  if (/^(?:(?:what is|whats) (?:the )?)?(?:current )?run ?rate$/.test(q)) {
    return { intent: "run_rate" };
  }
  if (
    /^(?:how many runs (?:are )?(?:needed|required)(?: to win)?|runs (?:needed|required)(?: to win)?)$/.test(
      q,
    )
  ) {
    return { intent: "runs_needed" };
  }
  if (/^(?:(?:what is|whats) (?:the )?)?target(?: score)?$/.test(q)) {
    return { intent: "target" };
  }
  if (/^(?:how many (?:overs|balls)(?: are)? (?:left|remaining)|overs remaining)$/.test(q)) {
    return { intent: "overs_remaining" };
  }
  if (/^(?:how many wickets(?: have fallen| are down)?|wickets fallen)$/.test(q)) {
    return { intent: "wickets_fallen" };
  }
  if (/^(?:who (?:has )?(?:got|is) out|list wickets|fall of wickets|wickets list)$/.test(q)) {
    return { intent: "wickets_list" };
  }
  if (/^(?:what happened (?:on|off) the last ball|last ball)$/.test(q)) {
    return { intent: "last_ball" };
  }
  if (/^(?:who is bowling(?: (?:this|the current) over)?|who bowled the last ball)$/.test(q)) {
    return { intent: "current_bowler" };
  }
  if (/^(?:who is batting|who are (?:the )?(?:current )?batters|current batters|at the crease)$/.test(q)) {
    return { intent: "current_batters" };
  }
  if (/^(?:how many )?sixes(?: have been hit)?$/.test(q)) {
    return { intent: "boundaries", kind: "six" };
  }
  if (/^(?:how many )?fours(?: have been hit)?$/.test(q)) {
    return { intent: "boundaries", kind: "four" };
  }
  if (/^(?:how many )?boundaries(?: have been hit)?$/.test(q)) {
    return { intent: "boundaries", kind: "all" };
  }
  if (/^(?:how many )?extras(?: conceded)?$/.test(q)) {
    return { intent: "extras" };
  }
  if (/^(?:who is playing|which teams are playing|who is batting against whom)$/.test(q)) {
    return { intent: "teams" };
  }
  const over = q.match(
    /^(?:how many )?runs (?:were scored )?in (?:the )?(?:over (\d+)|(\d+)(?:st|nd|rd|th) over)$/,
  );
  if (over) {
    return { intent: "over_runs", over: Number(over[1] ?? over[2]) };
  }
  const playerScore = q.match(
    /^(?:how many runs (?:has|did) (.+?) (?:score|scored)|(.+?)s? score|(.+?) batting stats)$/,
  );
  if (playerScore) {
    const player = (playerScore[1] ?? playerScore[2] ?? playerScore[3] ?? "").trim();
    if (player) return { intent: "player_batting", player };
  }
  const playerBowl = q.match(/^(?:(.+?) bowling (?:figures|stats)|how many wickets (?:has|did) (.+?) take)$/);
  if (playerBowl) {
    const player = (playerBowl[1] ?? playerBowl[2] ?? "").trim();
    if (player) return { intent: "player_bowling", player };
  }
  if (/^(?:who won(?: the match)?|result|match result)$/.test(q)) {
    return { intent: "result" };
  }
}

// Match the whole request. Preserved export for tests and direct callers.
export function answerFacts(
  question: string,
  match: typeof matches.$inferSelect,
  scores: Innings[],
  rows: Ball[],
) {
  const intent = matchRegexIntent(question);
  if (!intent) return;
  if (
    intent.intent === "current_bowler" &&
    normalizeQuestion(question) === "who bowled the last ball"
  ) {
    const last = rows.at(-1);
    return last?.bowler ? [[last.bowler + " bowled the latest delivery."]] : undefined;
  }
  return computeIntentFacts(intent, match, scores, rows);
}

async function classifyIntent(
  model: Model,
  matchId: string,
  question: string,
  playerNames: string[],
): Promise<AskIntent | undefined> {
  if (!model) return undefined;
  const trace = {
    functionId: "match.ask.intent",
    traceName: "match.ask.intent",
    sessionId: "match:" + matchId,
    tags: ["match", "ask", "intent"],
    metadata: { matchId },
  };
  return withAiTrace(trace, async () => {
    try {
      const raw = await model.complete(
        JSON.stringify({ question, knownPlayers: playerNames.slice(0, 30) }),
        trace,
      );
      const cleaned = raw
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const parsed = askIntentSchema.safeParse(JSON.parse(cleaned));
      return parsed.success ? parsed.data : undefined;
    } catch {
      return undefined;
    }
  });
}

export class AiService {
  constructor(private readonly model: Model = createAskModel()) {}
  private async match(id: string) {
    const [row] = await db.select({ id: matches.id }).from(matches).where(eq(matches.id, id));
    if (!row) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
  }
  async commentary(
    matchId: string,
    since?: number,
    limit?: number,
    lang: CommentaryLanguage = "en",
  ) {
    await this.match(matchId);
    return listCommentary(matchId, since, limit, lang);
  }
  async summaries(matchId: string) {
    const [match] = await db
      .select({ id: matches.id, cycleStart: matches.cycleStart })
      .from(matches)
      .where(eq(matches.id, matchId));
    if (!match) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
    const rows = await db
      .select({ innings: innings, summary: inningsSummaries })
      .from(innings)
      .leftJoin(inningsSummaries, eq(inningsSummaries.inningsId, innings.id))
      .where(
        and(
          eq(innings.matchId, matchId),
          eq(innings.cycleStart, match.cycleStart),
          eq(innings.status, "completed"),
        ),
      )
      .orderBy(asc(innings.inningsNumber));
    const results = [];
    for (const row of rows) {
      const saved =
        row.summary && row.summary.status === "ready" && row.summary.summary
          ? row.summary
          : await summarizeInnings(matchId, row.innings.id, this.model);
      results.push({
        id: saved.id,
        inningsId: row.innings.id,
        inningsNumber: row.innings.inningsNumber,
        battingTeam: row.innings.battingTeam,
        bowlingTeam: row.innings.bowlingTeam,
        totalRuns: row.innings.totalRuns,
        totalWickets: row.innings.totalWickets,
        overs: formatOvers(row.innings.legalBalls),
        summary: saved.summary ?? "",
        highlights: saved.highlights,
        model: saved.model ?? "template",
      });
    }
    return results;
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
          match,
          scores,
          rows,
          cycle: match.cycleStart,
          created: source.created,
          directFacts: answerFacts(question, match, scores, rows),
        };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
    const { match, scores, rows, cycle, created, directFacts } = snapshot;
    let facts = directFacts;
    if (!facts && this.model) {
      const players = [
        ...new Set(
          rows.flatMap((b) => [b.striker, b.nonStriker, b.bowler]).filter((n): n is string => Boolean(n?.trim())),
        ),
      ];
      const intent = await classifyIntent(this.model, matchId, question, players);
      if (intent && intent.intent !== "unsupported") {
        facts = computeIntentFacts(intent, match, scores, rows);
      }
    }
    const answer = facts
      ? (
          await compose(
            this.model,
            "Answer the cricket question using these verified facts. Question: " +
              JSON.stringify(question),
            facts,
            {
              functionId: "match.ask",
              traceName: "match.ask",
              sessionId: "match:" + matchId,
              tags: ["match", "ask"],
              metadata: { matchId },
            },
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
