import db, { and, eq, innings, inningsSummaries, matches, sql } from "@repo/database";
import { BallService } from "../ball";
import { ServiceError } from "../errors";
import { BALLS_PER_OVER } from "../match/model";
import {
  DEMO_MATCH_ID,
  DEMO_MAX_WICKETS,
  DEMO_SIMULATOR_INTERVAL_MS,
  isManualBallInput,
  nextBattingPair,
  pickBallOutcome,
  resolveBallOutcome,
  rosterFor,
  type ManualBallInput,
  type SimulatedBall,
} from "./model";

export class DemoService {
  private readonly ballService = new BallService();

  constructor(private readonly random: () => number = Math.random) {}

  // Serialize batter selection, scoring and innings transitions with the match row.
  async simulateMatchBall(
    matchId: string,
    input?: ManualBallInput,
  ): Promise<SimulatedBall> {
    const delivery = await this.deliver(matchId, false, input);
    if (!delivery) throw new ServiceError("Demo busy", 409, "DEMO_BUSY");
    return delivery;
  }

  tick() {
    return this.deliver(DEMO_MATCH_ID, true);
  }

  private async deliver(matchId: string, automatic: boolean, input?: ManualBallInput) {
    return db.transaction(async (tx) => {
      if (matchId === DEMO_MATCH_ID) {
        // The fixture loader takes the exclusive form of this lock before replacing history.
        // Simulators may share it because the match row serializes their actual writes.
        const [lock] = await tx
          .select({
            acquired: sql<boolean>`pg_try_advisory_xact_lock_shared(71432, hashtext(${matchId}))`,
          })
          .from(sql`(values (1)) as one(n)`);
        if (!lock?.acquired) {
          if (automatic) return null;
          throw new ServiceError("Demo reset in progress", 409, "DEMO_BUSY");
        }
        await tx
          .insert(matches)
          .values({
            id: matchId,
            title: "India vs Australia — Live Demo",
            venue: "Demo Stadium",
            homeTeam: "India",
            awayTeam: "Australia",
            status: "live",
            startedAt: new Date(),
          })
          .onConflictDoNothing();
      }
      // Every simulator checks the same database clock under the match row lock.
      const [row] = await tx
        .select({
          match: matches,
          due: sql<boolean>`${matches.updatedAt} <= clock_timestamp() - ${DEMO_SIMULATOR_INTERVAL_MS}::int * interval '1 ms'`,
        })
        .from(matches)
        .where(eq(matches.id, matchId))
        .for("update");
      const stored = row?.match;
      if (!stored) throw new ServiceError("Match not found", 404, "MATCH_NOT_FOUND");
      if (automatic && stored.currentSeq > 0 && !row?.due) return null;
      if (stored.totalInnings !== 1 && stored.totalInnings !== 2) {
        throw new ServiceError("Simulation supports one or two innings", 409, "UNSUPPORTED_FORMAT");
      }
      let match = stored;
      if (match.status !== "live") {
        if (matchId !== DEMO_MATCH_ID)
          throw new ServiceError("Match is not live", 409, "MATCH_NOT_LIVE");
        const [next] = await tx
          .update(matches)
          .set({
            status: "live",
            cycleStart: match.currentSeq,
            currentInnings: 1,
            startedAt: new Date(),
            completedAt: null,
          })
          .where(eq(matches.id, matchId))
          .returning();
        match = next!;
      }
      const { cycleStart } = match;
      async function createInnings(inningsNumber: number, targetRuns?: number) {
        const [row] = await tx
          .insert(innings)
          .values({
            matchId,
            cycleStart,
            inningsNumber,
            targetRuns,
            battingTeam: inningsNumber % 2 ? match.homeTeam : match.awayTeam,
            bowlingTeam: inningsNumber % 2 ? match.awayTeam : match.homeTeam,
          })
          .returning();
        return row!;
      }
      const [existing] = await tx
        .select()
        .from(innings)
        .where(
          and(
            eq(innings.matchId, matchId),
            eq(innings.cycleStart, cycleStart),
            eq(innings.inningsNumber, match.currentInnings),
          ),
        );
      const currentInnings = existing ?? (await createInnings(match.currentInnings));
      const battingRoster = rosterFor(currentInnings.battingTeam);
      const bowlingRoster = rosterFor(currentInnings.bowlingTeam);
      const previousBall = await this.ballService.latestDelivery(
        currentInnings.id,
        match.id,
        currentInnings.inningsNumber,
        cycleStart,
        tx,
      );
      const { striker, nonStriker } = nextBattingPair({
        roster: battingRoster,
        previousBall,
        totalWickets: currentInnings.totalWickets,
        legalBalls: currentInnings.legalBalls,
      });
      const bowler =
        bowlingRoster.bowlers[
          Math.floor(currentInnings.legalBalls / BALLS_PER_OVER) % bowlingRoster.bowlers.length
        ]!;
      const outcome = isManualBallInput(input)
        ? resolveBallOutcome(input)
        : pickBallOutcome(this.random);

      const { ball, score } = await this.ballService.appendBall(
        {
          matchId: match.id,
          inningsNumber: currentInnings.inningsNumber,
          deliveryType: outcome.deliveryType,
          runs: outcome.runs,
          batterRuns: outcome.batterRuns,
          extraRuns: outcome.extraRuns,
          isWicket: outcome.isWicket,
          wicketType: outcome.wicketType,
          dismissedPlayer: outcome.isWicket ? striker : undefined,
          striker,
          nonStriker,
          bowler,
        },
        tx,
      );

      const oversLimit = match.oversPerInnings * BALLS_PER_OVER;
      const wicketsAllOut = score.totalWickets >= DEMO_MAX_WICKETS;
      const oversDone = score.legalBalls >= oversLimit;
      const targetChased =
        currentInnings.inningsNumber > 1 &&
        currentInnings.targetRuns !== null &&
        score.totalRuns >= currentInnings.targetRuns;
      const inningsCompleted = wicketsAllOut || oversDone || targetChased;

      const matchCompleted = inningsCompleted && currentInnings.inningsNumber >= match.totalInnings;
      if (inningsCompleted) {
        await tx
          .update(innings)
          .set({ status: "completed", completedAt: new Date() })
          .where(eq(innings.id, currentInnings.id));
        // Reserve a durable summary job. The worker generates the wording after commit.
        await tx
          .insert(inningsSummaries)
          .values({ matchId, inningsId: currentInnings.id })
          .onConflictDoNothing({ target: inningsSummaries.inningsId });
        if (matchCompleted) {
          await tx
            .update(matches)
            .set({
              status: "completed",
              completedAt: new Date(),
              updatedAt: sql`clock_timestamp()`,
            })
            .where(eq(matches.id, matchId));
        } else {
          const next = match.currentInnings + 1;
          await tx
            .update(matches)
            .set({ currentInnings: next, updatedAt: sql`clock_timestamp()` })
            .where(eq(matches.id, matchId));
          await createInnings(next, score.totalRuns + 1);
        }
      }
      return {
        matchId: match.id,
        ballId: ball.id,
        seq: ball.seq,
        inningsNumber: ball.inningsNumber,
        overNumber: ball.overNumber,
        ballInOver: ball.ballInOver,
        deliveryType: ball.deliveryType,
        runs: ball.runs,
        extraRuns: ball.extraRuns,
        isWicket: ball.isWicket,
        wicketType: ball.wicketType,
        dismissedPlayer: ball.dismissedPlayer,
        striker: ball.striker,
        bowler: ball.bowler,
        totalRuns: score.totalRuns,
        totalWickets: score.totalWickets,
        legalBalls: score.legalBalls,
        inningsCompleted,
        matchCompleted,
      };
    });
  }
}
