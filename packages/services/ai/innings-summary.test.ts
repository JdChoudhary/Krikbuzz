import assert from "node:assert/strict";
import test from "node:test";

import { buildInningsFacts, generateInningsSummary } from "./innings-summary-facts";

type InningsRow = Parameters<typeof buildInningsFacts>[0];
type BallRow = Parameters<typeof buildInningsFacts>[1][number];

function makeInnings(overrides: Partial<InningsRow> = {}): InningsRow {
  return {
    id: "innings-1",
    matchId: "demo",
    cycleStart: 0,
    inningsNumber: 1,
    battingTeam: "India",
    bowlingTeam: "Australia",
    totalRuns: 18,
    totalWickets: 1,
    legalBalls: 12,
    extras: 2,
    targetRuns: null,
    status: "completed",
    startedAt: new Date(),
    completedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as InningsRow;
}

function makeBall(overrides: Partial<BallRow> = {}): BallRow {
  return {
    id: crypto.randomUUID(),
    matchId: "demo",
    cycleStart: 0,
    inningsId: "innings-1",
    seq: 1,
    inningsNumber: 1,
    overNumber: 0,
    ballInOver: 1,
    deliveryType: "legal",
    isLegal: true,
    runs: 0,
    batterRuns: 0,
    extraRuns: 0,
    isWicket: false,
    wicketType: null,
    dismissedPlayer: null,
    striker: "Rohit Sharma",
    nonStriker: "Shubman Gill",
    bowler: "Mitchell Starc",
    createdAt: new Date(),
    ...overrides,
  } as BallRow;
}

test("builds a three-sentence summary with exactly three grounded highlights", () => {
  const balls = [
    makeBall({ seq: 1, overNumber: 0, runs: 4, batterRuns: 4, striker: "Rohit Sharma" }),
    makeBall({ seq: 2, overNumber: 0, runs: 6, batterRuns: 6, striker: "Rohit Sharma" }),
    makeBall({ seq: 3, overNumber: 0, runs: 1, batterRuns: 1, striker: "Shubman Gill" }),
    makeBall({
      seq: 4,
      overNumber: 1,
      runs: 0,
      isWicket: true,
      wicketType: "bowled",
      dismissedPlayer: "Shubman Gill",
      striker: "Shubman Gill",
      bowler: "Pat Cummins",
    }),
    makeBall({ seq: 5, overNumber: 1, runs: 4, batterRuns: 4, striker: "Virat Kohli", bowler: "Pat Cummins" }),
    makeBall({ seq: 6, overNumber: 1, runs: 3, batterRuns: 0, extraRuns: 3, deliveryType: "wide", isLegal: false, striker: "Virat Kohli", bowler: "Pat Cummins" }),
  ];
  const facts = buildInningsFacts(makeInnings(), balls);
  assert.equal(facts.summaryPhrases.length, 3);
  for (const part of facts.summaryPhrases) assert.ok(part.length >= 1);
  assert.equal(facts.highlights.length, 3);
  assert.equal(new Set(facts.highlights).size, 3);
  assert.match(facts.highlights[0]!, /Rohit Sharma 10/);
  assert.match(facts.highlights[1]!, /Pat Cummins 1\//);
  assert.match(facts.highlights[2]!, /over 1 with 11 runs/);
  const summary = facts.summaryPhrases.map((part) => part[0]).join(" ");
  assert.match(summary, /India 18\/1 in 2\.0 overs/);
  assert.match(summary, /Pat Cummins took 1\//);
});

test("handles an all-out innings and a chase", () => {
  const allOut = buildInningsFacts(
    makeInnings({ totalRuns: 50, totalWickets: 10, legalBalls: 30 }),
    [],
  );
  assert.equal(allOut.highlights.length, 3);
  assert.match(allOut.highlights.join(" "), /India 50\/10 in 5\.0 overs/);
  assert.match(allOut.summaryPhrases.flat().join(" "), /bowled out/);

  const chase = buildInningsFacts(
    makeInnings({
      inningsNumber: 2,
      totalRuns: 120,
      totalWickets: 4,
      legalBalls: 96,
      targetRuns: 119,
    }),
    [makeBall({ runs: 6, batterRuns: 6 })],
  );
  assert.equal(chase.highlights.length, 3);
  assert.match(chase.summaryPhrases.flat().join(" "), /chased 119 with 6 wickets in hand/);

  const failedChase = buildInningsFacts(
    makeInnings({
      inningsNumber: 2,
      totalRuns: 100,
      totalWickets: 8,
      legalBalls: 120,
      targetRuns: 115,
    }),
    [],
  );
  assert.equal(failedChase.highlights.length, 3);
  assert.match(failedChase.summaryPhrases.flat().join(" "), /fell short of 115 by 15 runs/);
});

test("accepts only verified model phrasing and falls back to the template", () => {
  const inningsRow = makeInnings();
  const rows = [makeBall({ runs: 4, batterRuns: 4 })];
  const facts = buildInningsFacts(inningsRow, rows);

  return (async () => {
    const model = {
      name: "test-model",
      complete: async () => facts.summaryPhrases.map((part) => part.at(-1)!).join(" "),
    };
    const generated = await generateInningsSummary(model, inningsRow, rows);
    assert.equal(generated.model, "test-model");
    assert.equal(generated.summary, facts.summaryPhrases.map((part) => part.at(-1)!).join(" "));
    assert.deepEqual(generated.highlights, facts.highlights);

    const badModel = {
      name: "bad-model",
      complete: async () => "Made up fact with 999 runs.",
    };
    const fallback = await generateInningsSummary(badModel, inningsRow, rows);
    assert.equal(fallback.model, "template");
    assert.equal(fallback.summary, facts.summaryPhrases.map((part) => part[0]).join(" "));
  })();
});
