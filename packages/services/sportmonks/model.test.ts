import assert from "node:assert/strict";
import test from "node:test";

import { mapSportMonksFixture, mapSportMonksStatus, parseOversToBalls } from "./model";

test("maps SportMonks runs into a match and innings record", () => {
  const record = mapSportMonksFixture({
    id: 28295,
    type: "T20I",
    status: "2nd Innings",
    live: true,
    starting_at: "2026-12-25T12:00:00.000000Z",
    localteam_id: 37,
    visitorteam_id: 36,
    localteam: { data: { id: 37, name: "England" } },
    visitorteam: { data: { id: 36, name: "India" } },
    venue: { data: { id: 17, name: "Lord's" } },
    runs: [
      { team_id: 37, inning: 1, score: 155, wickets: 6, overs: 20 },
      { team_id: 36, inning: 2, score: 42, wickets: 1, overs: 4.3 },
    ],
  });

  assert.ok(record);
  assert.deepEqual(
    {
      id: record.id,
      title: record.title,
      venue: record.venue,
      homeTeam: record.homeTeam,
      awayTeam: record.awayTeam,
      status: record.status,
      currentInnings: record.currentInnings,
      totalInnings: record.totalInnings,
      oversPerInnings: record.oversPerInnings,
    },
    {
      id: "sm-28295",
      title: "England vs India",
      venue: "Lord's",
      homeTeam: "England",
      awayTeam: "India",
      status: "live",
      currentInnings: 2,
      totalInnings: 2,
      oversPerInnings: 20,
    },
  );
  assert.deepEqual(record.innings, [
    {
      inningsNumber: 1,
      battingTeam: "England",
      bowlingTeam: "India",
      totalRuns: 155,
      totalWickets: 6,
      legalBalls: 120,
      extras: 0,
      targetRuns: null,
      status: "completed",
    },
    {
      inningsNumber: 2,
      battingTeam: "India",
      bowlingTeam: "England",
      totalRuns: 42,
      totalWickets: 1,
      legalBalls: 27,
      extras: 0,
      targetRuns: 156,
      status: "in_progress",
    },
  ]);
});

test("maps status labels and formats", () => {
  assert.equal(mapSportMonksStatus({ status: "Finished", live: false }), "completed");
  assert.equal(mapSportMonksStatus({ status: "Aban.", live: false }), "completed");
  assert.equal(mapSportMonksStatus({ status: "1st Innings", live: true }), "live");
  assert.equal(mapSportMonksStatus({ status: "Not Started", live: false }), "upcoming");
  assert.equal(mapSportMonksStatus({ status: "NS", live: true }), "upcoming");
  assert.equal(parseOversToBalls(34.2), 206);
  assert.equal(parseOversToBalls(4.3), 27);
  assert.equal(parseOversToBalls(0), 0);

  const testMatch = mapSportMonksFixture({
    id: 9,
    type: "Test/5day",
    status: "Finished",
    localteam: { id: 1, name: "A" },
    visitorteam: { id: 2, name: "B" },
  });
  assert.ok(testMatch);
  assert.deepEqual([testMatch.oversPerInnings, testMatch.totalInnings], [90, 4]);
});

test("ignores fixtures without two distinct teams", () => {
  assert.equal(mapSportMonksFixture({ id: 1, localteam: { name: "A" } }), null);
  assert.equal(
    mapSportMonksFixture({
      id: 1,
      localteam: { name: "A" },
      visitorteam: { name: "a" },
    }),
    null,
  );
});

test("keeps official team codes, DLS outcome and extras for level scores", () => {
  const logo = "https://cdn.sportmonks.com/images/cricket/teams/22/54.png";
  const match = mapSportMonksFixture({
    id: 70802,
    status: "Finished",
    winner_team_id: 54,
    note: "Sydney Thunder won by 5 runs (DLS method)",
    localteam: { id: 54, name: "Sydney Thunder", code: "SYT", image_path: logo },
    visitorteam: {
      id: 53,
      name: "Sydney Sixers",
      code: "SS",
      image_path: "https://example.com/other.png",
    },
    runs: [
      { inning: 1, team_id: 54, score: 163 },
      { inning: 2, team_id: 53, score: 163 },
    ],
    scoreboards: [
      {
        type: "extra",
        team_id: 54,
        scoreboard: "S1",
        wide: 3,
        leg_bye: 1,
        noball_runs: 2,
        noball_balls: 2,
      },
    ],
  });
  assert.ok(match);
  assert.deepEqual(match.providerInfo.home, { code: "SYT", logo });
  assert.deepEqual(match.providerInfo.away, { code: "SS", logo: null });
  assert.equal(match.providerInfo.winner, "Sydney Thunder");
  assert.equal(match.innings[0]?.extras, 6);
  assert.equal(match.innings[1]?.targetRuns, null);
});
