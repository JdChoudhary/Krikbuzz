import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { leaderboardName } from "../prediction/model";
import { cleanPreferencesUpdate } from "./model";

describe("profile preferences", () => {
  it("accepts a boolean leaderboard privacy value", () => {
    assert.deepEqual(cleanPreferencesUpdate({ hideLeaderboardName: true }), {
      hideLeaderboardName: true,
    });
    assert.deepEqual(cleanPreferencesUpdate({ hideLeaderboardName: false }), {
      hideLeaderboardName: false,
    });
  });

  it("rejects a missing or non-boolean value", () => {
    assert.throws(() => cleanPreferencesUpdate({}), { statusCode: 400 });
    assert.throws(
      () => cleanPreferencesUpdate({ hideLeaderboardName: "yes" as unknown as boolean }),
      { statusCode: 400 },
    );
  });
});

describe("leaderboardName", () => {
  it("keeps a visible name and hides a private one", () => {
    assert.equal(leaderboardName("Asha", false), "Asha");
    assert.equal(leaderboardName("Asha", true), "Hidden fan");
  });
});
