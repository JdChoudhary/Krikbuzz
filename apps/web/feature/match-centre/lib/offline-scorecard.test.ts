import assert from "node:assert/strict";
import test from "node:test";
import { snapshotFor, shouldReplace } from "./offline-scorecard";
import type { BallItem, Scoreboard } from "./types";

const innings: Scoreboard["innings"][number] = {
  id: "one",
  inningsNumber: 1,
  battingTeam: "India",
  bowlingTeam: "Australia",
  status: "in_progress",
  totalRuns: 4,
  totalWickets: 0,
  legalBalls: 1,
  overs: "0.1",
  runRate: 24,
  extras: 0,
  targetRuns: null,
};
const board: Scoreboard = {
  matchId: "demo",
  title: "India vs Australia",
  status: "live",
  currentSeq: 5001,
  cycleStart: 5000,
  currentInnings: 1,
  totalInnings: 2,
  oversPerInnings: 20,
  innings: [innings],
  current: innings,
};
const delivery: BallItem = {
  matchId: "demo",
  id: "b",
  cycleStart: 5000,
  seq: 5001,
  inningsId: "one",
  inningsNumber: 1,
  overNumber: 0,
  ballInOver: 1,
  striker: "A",
  nonStriker: "B",
  bowler: "C",
  runs: 4,
  batterRuns: 4,
  extraRuns: 0,
  isWicket: false,
  isLegal: true,
  wicketType: null,
  dismissedPlayer: null,
  deliveryType: "legal",
  createdAt: "2026-12-25T00:00:00Z",
};

test("saves player figures using only the current cycle", () => {
  const snapshot = snapshotFor(board, [delivery]);
  assert.equal(snapshot?.innings[0]?.batting[0]?.runs, 4);
  assert.equal(snapshot?.innings[0]?.bowling[0]?.runsConceded, 4);
  assert.equal(snapshot?.board.currentSeq, 5001);
});

test("rejects incomplete, cross-match and out-of-order delivery snapshots", () => {
  assert.equal(snapshotFor(board, []), undefined);
  for (const change of [
    { matchId: "other" },
    { cycleStart: 0 },
    { seq: 5002 },
    { inningsId: "old" },
  ])
    assert.equal(snapshotFor(board, [{ ...delivery, ...change }]), undefined);
});

test("a stale tab cannot overwrite a newer delivery or an imported correction", () => {
  const live = snapshotFor(board, [delivery])!;
  assert.equal(shouldReplace(live, live), false);
  assert.equal(shouldReplace(live, { ...live, board: { ...board, currentSeq: 5000 } }), false);
  const imported = snapshotFor(
    { ...board, matchId: "sm-1", cycleStart: 0, currentSeq: 0, revision: 7 },
    [],
  )!;
  assert.equal(imported.innings[0]?.totalRuns, 4);
  assert.equal(
    shouldReplace(imported, { ...imported, board: { ...imported.board, revision: 6 } }),
    false,
  );
  assert.equal(
    shouldReplace(imported, { ...imported, board: { ...imported.board, revision: 8 } }),
    true,
  );
});
