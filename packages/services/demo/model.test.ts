import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { isManualBallInput, resolveBallOutcome } from "./model";

describe("resolveBallOutcome", () => {
  it("adds six runs on a legal ball", () => {
    assert.deepEqual(resolveBallOutcome({ runs: 6 }), {
      deliveryType: "legal",
      runs: 6,
      batterRuns: 6,
      extraRuns: 0,
      isWicket: false,
    });
  });

  it("records a wicket with its type", () => {
    assert.deepEqual(resolveBallOutcome({ isWicket: true, wicketType: "bowled" }), {
      deliveryType: "legal",
      runs: 0,
      batterRuns: 0,
      extraRuns: 0,
      isWicket: true,
      wicketType: "bowled",
    });
  });

  it("adds one run on a wide without batter runs", () => {
    assert.deepEqual(resolveBallOutcome({ deliveryType: "wide", extraRuns: 1 }), {
      deliveryType: "wide",
      runs: 1,
      batterRuns: 0,
      extraRuns: 1,
      isWicket: false,
    });
  });

  it("adds five runs on a no-ball with a boundary", () => {
    assert.deepEqual(resolveBallOutcome({ deliveryType: "no_ball", runs: 4, extraRuns: 1 }), {
      deliveryType: "no_ball",
      runs: 5,
      batterRuns: 4,
      extraRuns: 1,
      isWicket: false,
    });
  });

  it("adds byes and leg byes as extras", () => {
    assert.deepEqual(resolveBallOutcome({ deliveryType: "bye", runs: 2 }), {
      deliveryType: "bye",
      runs: 2,
      batterRuns: 0,
      extraRuns: 2,
      isWicket: false,
    });
    assert.equal(resolveBallOutcome({ deliveryType: "leg_bye" }).runs, 1);
  });

  it("rejects extras on a legal ball and a wide with no penalty", () => {
    assert.throws(() => resolveBallOutcome({ extraRuns: 1 }), { statusCode: 400 });
    assert.throws(() => resolveBallOutcome({ deliveryType: "wide", extraRuns: 0 }), {
      statusCode: 400,
    });
    assert.throws(() => resolveBallOutcome({ runs: -1 }), { statusCode: 400 });
  });

  it("treats an empty body as a random ball", () => {
    assert.equal(isManualBallInput({}), false);
    assert.equal(isManualBallInput({ runs: 0 }), true);
  });
});
