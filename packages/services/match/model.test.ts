import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { calculateRunRate, createMatchInputSchema, formatOvers } from "./model";

describe("formatOvers", () => {
  for (const [balls, expected] of [
    [0, "0.0"],
    [5, "0.5"],
    [6, "1.0"],
    [22, "3.4"],
    [120, "20.0"],
    [-3, "0.0"],
    [7.9, "1.1"],
  ] as const) {
    it([balls, expected].join(" "), () => {
      assert.equal(formatOvers(balls), expected);
    });
  }
});

describe("calculateRunRate", () => {
  for (const [runs, balls, expected] of [
    [0, 0, 0],
    [10, 0, 0],
    [45, 30, 9],
    [1, 3, 2],
    [100, 119, 5.04],
    [1, 16, 0.38], // 0.375 rounds half-up
    [1, 200, 0.03],
  ] as const) {
    it([runs, balls, expected].join(" "), () => {
      assert.equal(calculateRunRate(runs, balls), expected);
    });
  }
});

describe("createMatchInputSchema", () => {
  const valid = { id: "m1", title: "A v B", homeTeam: "A", awayTeam: "B" };

  it("applies defaults and trims", () => {
    const out = createMatchInputSchema.parse({ ...valid, title: "  A v B  " });
    assert.partialDeepStrictEqual(out, {
      title: "A v B",
      oversPerInnings: 20,
      totalInnings: 2,
      status: "upcoming",
    });
  });

  for (const [_name, patch] of [
    ["blank id", { id: "  " }],
    ["bad id chars", { id: "a b/c" }],
    ["same teams", { awayTeam: "a" }],
    ["zero overs", { oversPerInnings: 0 }],
    ["fractional overs", { oversPerInnings: 2.5 }],
    ["unknown status", { status: "paused" }],
  ] as const) {
    it(_name, () => {
      assert.equal(createMatchInputSchema.safeParse({ ...valid, ...patch }).success, false);
    });
  }
});
