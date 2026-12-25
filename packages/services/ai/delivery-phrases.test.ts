import assert from "node:assert/strict";
import test from "node:test";
import { deliveryPhrases } from "./delivery-phrases";

function call(overrides: Partial<Parameters<typeof deliveryPhrases>[0]>) {
  return deliveryPhrases({
    seq: 1,
    ballInOver: 1,
    bowler: "Starc",
    striker: "Kohli",
    runs: 0,
    batterRuns: 0,
    extraRuns: 0,
    isLegal: true,
    deliveryType: "legal",
    isWicket: false,
    wicketType: null,
    dismissedPlayer: null,
    ...overrides,
  })[0]!;
}

test("consecutive dots vary and the sixth legal ball ends the over", () => {
  assert.notEqual(call({ seq: 1 })[0], call({ seq: 2 })[0]);
  for (const line of call({ ballInOver: 6, runs: 6, batterRuns: 6 })) {
    assert.match(line, /six/i);
    assert.match(line, /End of the over\.$/);
  }
});

test("separates runs off the bat from extras", () => {
  assert.match(
    call({ deliveryType: "no_ball", runs: 5, batterRuns: 4, extraRuns: 1, isLegal: false })[0]!,
    /4 off the bat.*5 in all/,
  );
  assert.match(call({ deliveryType: "leg_bye", runs: 4, extraRuns: 4 })[0]!, /4 leg byes/);
  assert.match(call({ deliveryType: "wide", runs: 1, extraRuns: 1, isLegal: false })[0]!, /Wide!/);
});

test("uses the recorded dismissal and never invents a fielder or runs", () => {
  assert.match(call({ isWicket: true, wicketType: "caught" })[0]!, /Caught! Kohli has to go\.$/);
  assert.match(
    call({
      isWicket: true,
      wicketType: "run_out",
      dismissedPlayer: "Gill",
      runs: 1,
      batterRuns: 1,
    })[0]!,
    /Run out! Gill.*one run/,
  );
});
