import assert from "node:assert/strict";
import test from "node:test";

import { buildCrowdPulse } from "./model";
import {
  DEMO_CROWD_MESSAGES,
  DEMO_CROWD_REACTIONS,
} from "./sample";

test("sample crowd data covers all four moods and hides the blocked message", () => {
  assert.equal(DEMO_CROWD_REACTIONS.length, 3);
  assert.equal(
    DEMO_CROWD_MESSAGES.some((message) => message.status === "blocked"),
    true,
  );

  const reactionCounts = Object.fromEntries(
    DEMO_CROWD_REACTIONS.map((reaction) => [
      reaction.reaction,
      (DEMO_CROWD_REACTIONS.filter((item) => item.reaction === reaction.reaction)).length,
    ]),
  );
  const pulse = buildCrowdPulse(
    "demo",
    reactionCounts,
    DEMO_CROWD_MESSAGES.filter((message) => message.status === "visible").map(
      (message) => message.text,
    ),
  );

  assert.equal(pulse.reactionTotal, 3);
  assert.equal(pulse.messageTotal, 9);
  assert.equal(pulse.total, 12);
  assert.equal(
    pulse.moods.every((mood) => mood.count > 0),
    true,
  );
  assert.equal(
    pulse.moods.reduce((sum, mood) => sum + mood.percent, 0),
    100,
  );
});
