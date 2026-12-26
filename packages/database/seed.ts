import db, {
  askQueries,
  ballCommentary,
  balls,
  chatMessages,
  innings,
  matchReactions,
  matchUserStats,
  matches,
  outbox,
  predictions,
  user,
} from "./index";
import { eq, inArray, sql } from "drizzle-orm";

const DEMO_MATCH_ID = "demo";
const NOW = Date.now();

const DEMO_USERS = [
  { id: "demo-fan-1", name: "Aarav", email: "aarav@demo.krikbuzz.local" },
  { id: "demo-fan-2", name: "Maya", email: "maya@demo.krikbuzz.local" },
  { id: "demo-fan-3", name: "Zoya", email: "zoya@demo.krikbuzz.local" },
] as const;

interface SeedBall {
  overNumber: number;
  ballInOver: number;
  runs: number;
  isWicket?: boolean;
  wicketType?: string;
  dismissedPlayer?: string;
  striker: string;
  nonStriker: string;
  bowler: string;
}

const SEED_BALLS: SeedBall[] = [
  // Over 0: 8 runs
  { overNumber: 0, ballInOver: 1, runs: 1, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  { overNumber: 0, ballInOver: 2, runs: 0, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  { overNumber: 0, ballInOver: 3, runs: 4, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  { overNumber: 0, ballInOver: 4, runs: 1, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  { overNumber: 0, ballInOver: 5, runs: 0, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  { overNumber: 0, ballInOver: 6, runs: 2, striker: "Rohit Sharma", nonStriker: "Shubman Gill", bowler: "Mitchell Starc" },
  // Over 1: 8 runs and 1 wicket
  { overNumber: 1, ballInOver: 1, runs: 0, striker: "Shubman Gill", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
  { overNumber: 1, ballInOver: 2, runs: 6, striker: "Shubman Gill", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
  { overNumber: 1, ballInOver: 3, runs: 1, striker: "Shubman Gill", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
  { overNumber: 1, ballInOver: 4, runs: 0, striker: "Shubman Gill", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
  { overNumber: 1, ballInOver: 5, runs: 0, isWicket: true, wicketType: "caught", dismissedPlayer: "Shubman Gill", striker: "Shubman Gill", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
  { overNumber: 1, ballInOver: 6, runs: 1, striker: "Virat Kohli", nonStriker: "Rohit Sharma", bowler: "Pat Cummins" },
];

const SEED_PREDICTIONS = [
  // Over 0 scored 8 runs (bucket 6-10)
  { userId: "demo-fan-1", overNumber: 0, bucket: "6-10" as const, points: 10, scored: true },
  { userId: "demo-fan-2", overNumber: 0, bucket: "0-5" as const, points: 3, scored: true },
  { userId: "demo-fan-3", overNumber: 0, bucket: "11+" as const, points: 3, scored: true },
  // Over 1 scored 8 runs (bucket 6-10)
  { userId: "demo-fan-1", overNumber: 1, bucket: "6-10" as const, points: 10, scored: true },
  { userId: "demo-fan-2", overNumber: 1, bucket: "6-10" as const, points: 10, scored: true },
  { userId: "demo-fan-3", overNumber: 1, bucket: "11+" as const, points: 3, scored: true },
  // Upcoming over 2, waiting to be scored
  { userId: "demo-fan-1", overNumber: 2, bucket: "6-10" as const, points: 0, scored: false },
];

const SEED_REACTIONS = [
  { userId: "demo-fan-1", reaction: "excited" as const },
  { userId: "demo-fan-2", reaction: "nervous" as const },
  { userId: "demo-fan-3", reaction: "frustrated" as const },
];

const SEED_CHAT = [
  { userId: "demo-fan-1", text: "What a start from India!", minutesAgo: 5, status: "visible" as const },
  { userId: "demo-fan-2", text: "That six from Shubman was huge!", minutesAgo: 4, status: "visible" as const },
  { userId: "demo-fan-3", text: "Australia need a wicket here.", minutesAgo: 3, status: "visible" as const },
  { userId: "demo-fan-1", text: "Great catch! Big wicket for Cummins.", minutesAgo: 1, status: "visible" as const },
  { userId: "demo-fan-2", text: "you are stupid", minutesAgo: 2, status: "blocked" as const },
];

function commentaryFor(ball: SeedBall): string {
  const overBall = `${ball.overNumber}.${ball.ballInOver}`;
  if (ball.isWicket) {
    const how = ball.wicketType ? ` (${ball.wicketType})` : "";
    return `Over ${overBall}: ${ball.bowler} to ${ball.striker}, OUT${how}!`;
  }
  if (ball.runs === 0) {
    return `Over ${overBall}: ${ball.bowler} to ${ball.striker}, no run.`;
  }
  if (ball.runs === 4) {
    return `Over ${overBall}: ${ball.bowler} to ${ball.striker}, FOUR runs!`;
  }
  if (ball.runs === 6) {
    return `Over ${overBall}: ${ball.bowler} to ${ball.striker}, SIX runs!`;
  }
  return `Over ${overBall}: ${ball.bowler} to ${ball.striker}, ${ball.runs} run${ball.runs === 1 ? "" : "s"}.`;
}

type SeedTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function seedDemo(tx: SeedTransaction) {
  // Same lock as the simulator, including when the demo row does not exist yet.
  const [lock] = await tx
    .select({ acquired: sql<boolean>`pg_try_advisory_xact_lock(71432, hashtext(${DEMO_MATCH_ID}))` })
    .from(sql`(values (1)) as one(n)`);
  if (!lock?.acquired) throw new Error("The demo is busy. Stop the simulator and retry.");

  const [previous] = await tx
    .select({ seedOwned: matches.seedOwned })
    .from(matches)
    .where(eq(matches.id, DEMO_MATCH_ID))
    .for("update");
  if (previous && !previous.seedOwned) {
    throw new Error("Refusing to replace a demo match that is not owned by this seed.");
  }
  const [pending] = await tx.select({ id: outbox.id }).from(outbox)
    .where(eq(outbox.matchId, DEMO_MATCH_ID)).limit(1);
  if (pending) throw new Error("Wait for pending demo events to be acknowledged before seeding.");

  await tx
    .insert(user)
    .values(
      DEMO_USERS.map((demoUser) => ({
        id: demoUser.id,
        name: demoUser.name,
        email: demoUser.email,
        emailVerified: true,
        role: "fan",
      })),
    )
    .onConflictDoNothing();

  const identities = await tx.select({ id: user.id, email: user.email }).from(user)
    .where(inArray(user.id, DEMO_USERS.map(fan => fan.id)))
    .for("share");
  for (const fan of DEMO_USERS) {
    if (!identities.some(row => row.id === fan.id && row.email === fan.email)) {
      throw new Error(`Demo user identity conflict for ${fan.id}. Existing accounts were left unchanged.`);
    }
  }

  if (previous) await tx.delete(matches).where(eq(matches.id, DEMO_MATCH_ID));

  const totalRuns = SEED_BALLS.reduce((sum, ball) => sum + ball.runs, 0);
  const totalWickets = SEED_BALLS.filter((ball) => ball.isWicket).length;
  const legalBalls = SEED_BALLS.length;

  await tx.insert(matches).values({
    id: DEMO_MATCH_ID,
    seedOwned: true,
    title: "India vs Australia — Live Demo",
    venue: "Demo Stadium",
    homeTeam: "India",
    awayTeam: "Australia",
    status: "live",
    currentInnings: 1,
    totalInnings: 2,
    oversPerInnings: 20,
    currentSeq: SEED_BALLS.length,
    startedAt: new Date(NOW - 15 * 60_000),
  });

  const [firstInnings] = await tx
    .insert(innings)
    .values({
      matchId: DEMO_MATCH_ID,
      inningsNumber: 1,
      battingTeam: "India",
      bowlingTeam: "Australia",
      totalRuns,
      totalWickets,
      legalBalls,
      extras: 0,
      targetRuns: null,
      status: "in_progress",
      startedAt: new Date(NOW - 15 * 60_000),
    })
    .returning();

  if (!firstInnings) {
    throw new Error("Could not create demo innings");
  }

  const insertedBalls = await tx
    .insert(balls)
    .values(
      SEED_BALLS.map((ball, index) => ({
        matchId: DEMO_MATCH_ID,
        inningsId: firstInnings.id,
        seq: index + 1,
        inningsNumber: 1,
        overNumber: ball.overNumber,
        ballInOver: ball.ballInOver,
        deliveryType: "legal" as const,
        isLegal: true,
        runs: ball.runs,
        batterRuns: ball.runs,
        extraRuns: 0,
        isWicket: ball.isWicket ?? false,
        wicketType: ball.wicketType ?? null,
        dismissedPlayer: ball.dismissedPlayer ?? null,
        striker: ball.striker,
        nonStriker: ball.nonStriker,
        bowler: ball.bowler,
      })),
    )
    .returning({ id: balls.id, seq: balls.seq });

  const ballIdBySeq = new Map(insertedBalls.map((ball) => [ball.seq, ball.id]));
  const commentaryRows = SEED_BALLS.map((ball, index) => ({
    ballId: ballIdBySeq.get(index + 1)!,
    matchId: DEMO_MATCH_ID,
    content: commentaryFor(ball),
    status: "ready" as const,
    model: "template",
  }));
  await tx.insert(ballCommentary).values(commentaryRows);

  const scoredAt = new Date(NOW - 2 * 60_000);
  await tx.insert(predictions).values(
    SEED_PREDICTIONS.map((prediction) => ({
      matchId: DEMO_MATCH_ID,
      userId: prediction.userId,
      innings: 1,
      overNumber: prediction.overNumber,
      bucket: prediction.bucket,
      points: prediction.points,
      scored: prediction.scored,
      scoredAt: prediction.scored ? scoredAt : null,
    })),
  );

  for (const demoUser of DEMO_USERS) {
    const scored = SEED_PREDICTIONS.filter(
      (prediction) => prediction.userId === demoUser.id && prediction.scored,
    );
    await tx.insert(matchUserStats).values({
      matchId: DEMO_MATCH_ID,
      userId: demoUser.id,
      totalPoints: scored.reduce((sum, prediction) => sum + prediction.points, 0),
      predictionsCount: scored.length,
      correctPredictions: scored.filter((prediction) => prediction.points === 10).length,
      updatedAt: new Date(NOW - 60_000),
    });
  }

  await tx.insert(chatMessages).values(
    SEED_CHAT.map((message) => ({
      matchId: DEMO_MATCH_ID,
      userId: message.userId,
      text: message.text,
      status: message.status,
      moderationReason:
        message.status === "blocked" ? "Abusive language is not allowed" : null,
      createdAt: new Date(NOW - message.minutesAgo * 60_000),
    })),
  );

  await tx.insert(matchReactions).values(
    SEED_REACTIONS.map((reaction) => ({
      matchId: DEMO_MATCH_ID,
      userId: reaction.userId,
      reaction: reaction.reaction,
      createdAt: new Date(NOW - 60_000),
    })),
  );

  const batterTotals = new Map<string, number>();
  for (const ball of SEED_BALLS) {
    batterTotals.set(ball.striker, (batterTotals.get(ball.striker) ?? 0) + ball.runs);
  }
  const topScorer = [...batterTotals.entries()].sort((a, b) => b[1] - a[1])[0]!;
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;

  await tx.insert(askQueries).values([
    {
      matchId: DEMO_MATCH_ID,
      userId: "demo-fan-1",
      question: "Who is the top scorer?",
      answer: `${topScorer[0]} is the top scorer with ${topScorer[1]} runs.`,
      grounded: true,
    },
    {
      matchId: DEMO_MATCH_ID,
      userId: null,
      question: "What is the run rate?",
      answer: `India run rate is ${(totalRuns / (legalBalls / 6)).toFixed(2)} after ${overs} overs.`,
      grounded: true,
    },
  ]);

  return `Seeded demo match "${DEMO_MATCH_ID}": ${SEED_BALLS.length} balls, ${SEED_PREDICTIONS.length} predictions, ${SEED_CHAT.length} chat messages, ${SEED_REACTIONS.length} reactions, ${commentaryRows.length} commentary rows, 2 ask queries.`;
}

db.transaction(seedDemo)
  .then(message => console.log(message))
  .catch((error) => {
    console.error("Demo seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$client.end();
  });
