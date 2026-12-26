import { enqueueWicket } from "../push";
import { settleOver } from "../prediction/settle";
import { and, asc, desc, eq, gt, sql } from "@repo/database";
import { ballEvent } from "@repo/realtime";
import db, { ballCommentary, balls, innings, matches, outbox } from "@repo/database";
import { ServiceError } from "../errors";
import { BALLS_PER_OVER } from "../match/model";
import {
  MAX_REPLAY_BALLS,
  DELIVERY_TYPES,
  isLegalDelivery,
  type AppendBallInput,
  type ReplayOptions,
} from "./model";

type Ball = typeof balls.$inferSelect;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export class BallService {
  /**
   * @internal Only DemoService may ingest live deliveries. It must supply its
   * transaction and finish any innings or match transition before committing.
   * Standalone calls are for non-terminal test fixtures only.
   * Stores one delivery and updates the innings totals and match cursor in one
   * transaction. The match row lock keeps `seq` gapless and ordered.
   */
  async appendBall(
    input: AppendBallInput,
    tx?: Tx,
  ): Promise<{
    ball: Ball;
    score: { seq: number; totalRuns: number; totalWickets: number; legalBalls: number };
  }> {
    const deliveryType = input.deliveryType ?? "legal";
    if (!DELIVERY_TYPES.includes(deliveryType)) {
      throw new ServiceError(`Invalid delivery type: ${deliveryType}`, 400, "INVALID_DELIVERY");
    }
    const legal = isLegalDelivery(deliveryType);
    const runs = input.runs;
    const batterRuns = input.batterRuns ?? (deliveryType === "legal" ? runs : 0);
    const extraRuns = input.extraRuns ?? runs - batterRuns;
    if (
      !Number.isInteger(runs) ||
      runs < 0 ||
      !Number.isInteger(batterRuns) ||
      !Number.isInteger(extraRuns) ||
      (deliveryType !== "legal" && extraRuns < 1) ||
      (deliveryType !== "legal" && deliveryType !== "no_ball" && batterRuns !== 0) ||
      batterRuns < 0 ||
      extraRuns < 0 ||
      batterRuns + extraRuns !== runs
    ) {
      throw new ServiceError("Invalid runs for delivery", 400, "INVALID_RUNS");
    }

    if (!tx) return db.transaction((t) => this.appendBall(input, t));
    const [match] = await tx
      .select()
      .from(matches)
      .where(eq(matches.id, input.matchId))
      .for("update")
      .limit(1);
    if (!match) {
      throw new ServiceError(`Match ${input.matchId} not found`, 404, "MATCH_NOT_FOUND");
    }
    if (match.status !== "live") {
      throw new ServiceError("Match is not live", 409, "MATCH_NOT_LIVE");
    }

    const inningsNumber = input.inningsNumber ?? match.currentInnings;
    if (inningsNumber !== match.currentInnings) {
      throw new ServiceError("Innings is not active", 409, "INNINGS_NOT_ACTIVE");
    }
    const [currentInnings] = await tx
      .select()
      .from(innings)
      .where(
        and(
          eq(innings.matchId, match.id),
          eq(innings.cycleStart, match.cycleStart),
          eq(innings.inningsNumber, inningsNumber),
        ),
      )
      .limit(1);
    if (!currentInnings) {
      throw new ServiceError(`Innings ${inningsNumber} not found`, 404, "INNINGS_NOT_FOUND");
    }
    if (
      currentInnings.status === "completed" ||
      currentInnings.legalBalls >= match.oversPerInnings * BALLS_PER_OVER ||
      currentInnings.totalWickets >= 10 ||
      (currentInnings.targetRuns !== null && currentInnings.totalRuns >= currentInnings.targetRuns)
    ) {
      throw new ServiceError("Innings is already completed", 409, "INNINGS_COMPLETED");
    }

    const seq = match.currentSeq + 1;
    const overNumber = Math.floor(currentInnings.legalBalls / BALLS_PER_OVER);
    const ballInOver = legal
      ? (currentInnings.legalBalls % BALLS_PER_OVER) + 1
      : currentInnings.legalBalls % BALLS_PER_OVER;

    await tx
      .update(matches)
      .set({ currentSeq: seq, updatedAt: sql`clock_timestamp()` })
      .where(eq(matches.id, match.id));

    const [ball] = await tx
      .insert(balls)
      .values({
        matchId: match.id,
        cycleStart: match.cycleStart,
        inningsId: currentInnings.id,
        seq,
        inningsNumber,
        overNumber,
        ballInOver,
        deliveryType,
        isLegal: legal,
        runs,
        batterRuns,
        extraRuns,
        isWicket: input.isWicket ?? false,
        wicketType: input.wicketType ?? null,
        dismissedPlayer: input.dismissedPlayer ?? null,
        striker: input.striker ?? null,
        nonStriker: input.nonStriker ?? null,
        bowler: input.bowler ?? null,
      })
      .returning();

    const totalRuns = currentInnings.totalRuns + runs;
    const totalWickets = currentInnings.totalWickets + (input.isWicket ? 1 : 0);
    const legalBalls = currentInnings.legalBalls + (legal ? 1 : 0);

    await tx
      .update(innings)
      .set({
        totalRuns,
        totalWickets,
        legalBalls,
        extras: currentInnings.extras + extraRuns,
        updatedAt: new Date(),
      })
      .where(eq(innings.id, currentInnings.id));

    const chased = currentInnings.targetRuns !== null && totalRuns >= currentInnings.targetRuns;
    if (ballInOver === BALLS_PER_OVER || totalWickets >= 10 || chased) {
      await settleOver(tx, ball!);
    }

    // Reserve a durable job. The worker calls the model only after commit.
    await tx.insert(ballCommentary).values({ matchId: match.id, ballId: ball!.id });

    if (ball!.isWicket) {
      const dismissed = ball!.dismissedPlayer;
      const overs = Math.floor(legalBalls / 6) + "." + (legalBalls % 6);
      await enqueueWicket(
        tx,
        match.id,
        "Wicket! " + match.title,
        (dismissed ? dismissed + " out · " : "") +
          currentInnings.battingTeam +
          " " +
          totalRuns +
          "/" +
          totalWickets +
          " (" +
          overs +
          " overs)",
      );
    }

    // Never publish before commit or let a failed Redis connection block scoring.
    await tx.insert(outbox).values({
      matchId: match.id,
      destination: "broadcast",
      payload: ballEvent(ball!),
    });

    return {
      ball: ball!,
      score: { seq, totalRuns, totalWickets, legalBalls },
    };
  }

  async listSince(matchId: string, options: ReplayOptions = {}) {
    return (await this.replayPage(matchId, options)).balls;
  }

  async replayPage(matchId: string, options: ReplayOptions & { sinceId?: string } = {}) {
    const { since = 0, sinceId, limit = MAX_REPLAY_BALLS } = options;
    if (!Number.isInteger(since) || since < 0 || since > 2147483647 || (sinceId && !since)) {
      throw new ServiceError("Invalid replay cursor", 400, "INVALID_CURSOR");
    }
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_REPLAY_BALLS) {
      throw new ServiceError("Invalid replay limit", 400, "INVALID_LIMIT");
    }

    // Check the cursor and read its page from one snapshot, even during a seed reset.
    return db.transaction(
      async (tx) => {
        const [head] = await tx
          .select({ seq: matches.currentSeq, anchor: balls.id })
          .from(matches)
          .leftJoin(balls, and(eq(balls.matchId, matches.id), eq(balls.seq, since)))
          .where(eq(matches.id, matchId));
        if (!head) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
        if (since > head.seq || (sinceId && head.anchor !== sinceId.toLowerCase())) {
          return { balls: [], resetRequired: true as const };
        }

        const page = await tx
          .select()
          .from(balls)
          .where(and(eq(balls.matchId, matchId), gt(balls.seq, since)))
          .orderBy(asc(balls.seq))
          .limit(limit);
        const last = page.at(-1);
        return last && last.seq < head.seq ? { balls: page, nextSince: last.seq } : { balls: page };
      },
      { isolationLevel: "repeatable read", accessMode: "read only" },
    );
  }

  async latestDelivery(
    inningsId: string,
    matchId: string,
    inningsNumber: number,
    cycleStart = 0,
    executor: Pick<typeof db, "select"> = db,
  ) {
    const [last] = await executor
      .select()
      .from(balls)
      .where(
        and(
          eq(balls.matchId, matchId),
          eq(balls.inningsNumber, inningsNumber),
          eq(balls.inningsId, inningsId),
          eq(balls.cycleStart, cycleStart),
        ),
      )
      .orderBy(desc(balls.seq))
      .limit(1);
    return last ?? null;
  }
}
