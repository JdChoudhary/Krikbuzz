import assert from "node:assert/strict";
import test from "node:test";

import { buildCrowdPulse, classifyChatMood, moodPercentages } from "./model";

test("classifies visible chat messages into crowd moods", () => {
  assert.equal(classifyChatMood("What a start from India!"), "excited");
  assert.equal(classifyChatMood("That six from Shubman was huge!"), "excited");
  assert.equal(classifyChatMood("Australia need a wicket here."), "nervous");
  assert.equal(classifyChatMood("Great catch! Big wicket for Cummins."), "excited");
  assert.equal(classifyChatMood("Just watching the game."), null);
});

test("percentages always add up to 100", () => {
  assert.deepEqual(moodPercentages([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(moodPercentages([0, 0, 0]), [0, 0, 0]);
  assert.deepEqual(moodPercentages([0, 0, 0, 1]), [0, 0, 0, 100]);
});

test("builds pulse from reactions and moderated chat", () => {
  const pulse = buildCrowdPulse(
    "demo",
    { excited: 1, nervous: 1, frustrated: 1 },
    [
      "What a start from India!",
      "That six from Shubman was huge!",
      "Australia need a wicket here.",
      "Great catch! Big wicket for Cummins.",
    ],
  );
  assert.equal(pulse.matchId, "demo");
  assert.equal(pulse.reactionTotal, 3);
  assert.equal(pulse.messageTotal, 4);
  assert.equal(pulse.total, 7);
  assert.deepEqual(pulse.moods, [
    { mood: "excited", count: 4, percent: 57 },
    { mood: "nervous", count: 2, percent: 29 },
    { mood: "frustrated", count: 1, percent: 14 },
    { mood: "disappointed", count: 0, percent: 0 },
  ]);
});
