import assert from "node:assert/strict";
import test from "node:test";
import { generateCommentary, reuseCommentary } from "./generate-commentary";

const ball = {
  bowler: "Starc",
  striker: "Kohli",
  seq: 17,
  ballInOver: 4,
  runs: 4,
  batterRuns: 4,
  extraRuns: 0,
  isWicket: false,
  deliveryType: "legal",
  isLegal: true,
  matchId: "private-id",
  commentary: "previous commentary",
} as unknown as Parameters<typeof generateCommentary>[1];
const trace = { functionId: "match.commentary" };

test("commentary uses the delivery alone and accepts original model prose", async () => {
  const content = "Kohli finds the rope off Starc! 4 runs.";
  const result = await generateCommentary(
    {
      name: "test",
      complete: async (prompt) => {
        assert.deepEqual(JSON.parse(prompt), {
          bowler: "Starc",
          batter: "Kohli",
          deliveryType: "legal",
          runs: 4,
          batterRuns: 4,
          extraRuns: 0,
          wicket: false,
          outcome: "4 runs",
          languages: ["en", "hi", "bn", "kn", "ta", "te"],
        });
        return content;
      },
    },
    ball,
    trace,
  );
  assert.equal(result?.content, content);
  assert.equal(result?.model, "test");
  assert.equal(result?.translations.en, content);
  assert.ok(result?.translations.hi);
});

test("accepts natural delivery verbs and multilingual JSON while rejecting fabricated details", async () => {
  const natural = "Kohli hits Starc straight! 4 runs.";
  const naturalResult = await generateCommentary(
    { name: "test", complete: async () => natural },
    ball,
    trace,
  );
  assert.equal(naturalResult?.model, "test");
  assert.equal(naturalResult?.content, natural);

  const jsonResult = await generateCommentary(
    {
      name: "test",
      complete: async () =>
        JSON.stringify({
          en: natural,
          hi: "Starc की गेंद पर Kohli ने जड़े 4 रन!",
          bn: "Starc-এর বলে Kohli-র 4 রান!",
          kn: "Starc ಎಸೆತಕ್ಕೆ Kohli 99 ರನ್!", // invalid extra digit -> falls back
          ta: "Starc பந்தில் Kohli 4 ரன்!",
          te: "Starc బంతికి Kohli 4 రన్లు!",
        }),
    },
    ball,
    trace,
  );
  assert.equal(jsonResult?.content, natural);
  assert.equal(jsonResult?.translations.hi, "Starc की गेंद पर Kohli ने जड़े 4 रन!");
  assert.equal(jsonResult?.translations.bn, "Starc-এর বলে Kohli-র 4 রান!");
  assert.doesNotMatch(jsonResult?.translations.kn ?? "", /99/);
  assert.equal(jsonResult?.translations.ta, "Starc பந்தில் Kohli 4 ரன்!");
  assert.equal(jsonResult?.translations.te, "Starc బంతికి Kohli 4 రన్లు!");
});

test("invented details, additional scores and multiple lines fall back", async () => {
  for (const text of [
    "Starc to Kohli, 6 runs!",
    "Starc to Kohli, 4 runs through cover.",
    "Starc to Kohli, 4 runs. 100 for Kohli!",
    "Starc to Kohli, 4 runs. A century for Kohli!",
    "Starc to Kohli, 4 runs.\nGreat work!",
    "Starc to Smith, 4 runs.",
    "Starc to Kohli, 14 runs.",
  ]) {
    const result = await generateCommentary(
      { name: "test", complete: async () => text },
      ball,
      trace,
    );
    assert.ok(result);
    assert.equal(result.model, "template", text);
    assert.doesNotMatch(result.content, /[\r\n]/);
  }
});

test("rate limits leave the delivery eligible for retry", async () => {
  const complete = async () => {
    throw Object.assign(new Error("Rate limited"), { statusCode: 429 });
  };
  assert.equal(await generateCommentary({ name: "test", complete }, ball, trace), null);
});

test("reviewed calls stay scoped to the actual players and outcome", () => {
  for (const runs of [0, 1, 2, 3, 4, 6]) {
    for (let seq = 1; seq <= 5; seq++) {
      const line = reuseCommentary({ ...ball, runs, batterRuns: runs, seq });
      assert.ok(line?.model.startsWith("cached:"));
      assert.match(line!.content, /Kohli/);
      assert.match(line!.content, /Starc/);
      assert.equal(line!.translations.en, line!.content);
    }
  }
  assert.equal(
    reuseCommentary({ ...ball, isWicket: true, dismissedPlayer: "Another player" }),
    null,
  );
  assert.equal(reuseCommentary({ ...ball, bowler: null }), null);
});
test("a valid translation cannot give an invented English score AI attribution", async () => {
  const result = await generateCommentary(
    { name: "test", complete: async () => JSON.stringify({ en: "99 runs", hi: "चार रन" }) },
    ball,
    trace,
  );
  assert.equal(result?.model, "template");
});
