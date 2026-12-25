import assert from "node:assert/strict";
import test from "node:test";
import { aggregateCricsheetMatches, cricsheetMatchSchema } from "./model";

test("aggregates Cricsheet match into series, players and batting/bowling stats", () => {
  const raw = cricsheetMatchSchema.parse({
    meta: { data_version: "1.3.0" },
    info: {
      dates: ["2026-11-10"],
      match_type: "T20",
      team_type: "international",
      season: "2026",
      venue: "Wankhede Stadium",
      overs: 20,
      teams: ["India", "Australia"],
      event: { name: "SL vs IND 2026", match_number: 1 },
      outcome: { winner: "India", by: { runs: 10 } },
      players: {
        India: ["Virat Kohli", "Jasprit Bumrah"],
        Australia: ["Travis Head", "Mitchell Starc"],
      },
      registry: {
        people: {
          "Virat Kohli": "vk18",
          "Jasprit Bumrah": "jb93",
          "Travis Head": "th62",
          "Mitchell Starc": "ms56",
        },
      },
    },
    innings: [
      {
        team: "India",
        overs: [
          {
            over: 0,
            deliveries: [
              {
                batter: "Virat Kohli",
                bowler: "Mitchell Starc",
                runs: { batter: 4, extras: 0, total: 4 },
              },
              {
                batter: "Virat Kohli",
                bowler: "Mitchell Starc",
                runs: { batter: 6, extras: 0, total: 6 },
              },
              {
                batter: "Virat Kohli",
                bowler: "Mitchell Starc",
                runs: { batter: 0, extras: 1, total: 1 },
                extras: { wides: 1 },
              },
              {
                batter: "Virat Kohli",
                bowler: "Mitchell Starc",
                runs: { batter: 0, extras: 0, total: 0 },
                wickets: [{ player_out: "Virat Kohli", kind: "bowled" }],
              },
            ],
          },
        ],
      },
      {
        team: "Australia",
        overs: [
          {
            over: 0,
            deliveries: [
              {
                batter: "Travis Head",
                bowler: "Jasprit Bumrah",
                runs: { batter: 1, extras: 0, total: 1 },
              },
            ],
          },
        ],
      },
    ],
  });

  const batch = aggregateCricsheetMatches([{ fileId: "999001", data: raw }]);
  assert.equal(batch.series.length, 1);
  assert.equal(batch.series[0]?.name, "SL vs IND 2026");
  assert.equal(batch.series[0]?.format, "t20i");
  assert.equal(batch.matches.length, 1);
  assert.equal(batch.matches[0]?.innings[0]?.totalRuns, 11);
  assert.equal(batch.matches[0]?.innings[0]?.legalBalls, 3);
  assert.equal(batch.matches[0]?.innings[1]?.targetRuns, 12);

  const t20i = batch.statsByFormat.get("t20i")!;
  const kohli = t20i.get("cr-vk18")!;
  assert.equal(kohli.runs, 10);
  assert.equal(kohli.ballsFaced, 3); // wide does not count as ball faced
  assert.equal(kohli.fours, 1);
  assert.equal(kohli.sixes, 1);
  assert.equal(kohli.notOuts, 0);

  const starc = t20i.get("cr-ms56")!;
  assert.equal(starc.wickets, 1);
  assert.equal(starc.ballsBowled, 3);
  assert.equal(starc.runsConceded, 11);
});
