import assert from "node:assert/strict";
import test from "node:test";

import { compose } from "./provider";
import {
  isAiTracingEnabled,
  recordAiScore,
  shutdownAiTelemetry,
  startAiTelemetry,
  withAiTrace,
} from "./telemetry";

test("Langfuse tracing is enabled only with both keys", () => {
  assert.equal(isAiTracingEnabled({}), false);
  assert.equal(isAiTracingEnabled({ LANGFUSE_PUBLIC_KEY: "pk" }), false);
  assert.equal(isAiTracingEnabled({ LANGFUSE_SECRET_KEY: "sk" }), false);
  assert.equal(isAiTracingEnabled({ LANGFUSE_PUBLIC_KEY: "pk", LANGFUSE_SECRET_KEY: "sk" }), true);
});

test("telemetry helpers are safe no-ops when tracing is not configured", async () => {
  await shutdownAiTelemetry();
  assert.equal(startAiTelemetry({}), false);
  assert.equal(
    startAiTelemetry({ LANGFUSE_PUBLIC_KEY: "pk-only" }),
    false,
  );
  assert.equal(
    await withAiTrace({ functionId: "match.ask", metadata: { matchId: "demo" } }, async () => 42),
    42,
  );
  recordAiScore({ name: "grounding_valid", value: 1 });
  await shutdownAiTelemetry();
});

test("compose works without an active Langfuse trace", async () => {
  const result = await compose(
    {
      name: "test-model",
      complete: async () => "A dot ball.",
    },
    "Write a line.",
    [["A dot ball."]],
    { functionId: "match.commentary" },
  );
  assert.deepEqual(result, { content: "A dot ball.", model: "test-model" });
});

test("compose falls back to the template when the model returns free text", async () => {
  const result = await compose(
    {
      name: "bad-model",
      complete: async () => "Invented 999 runs.",
    },
    "Write a line.",
    [["A dot ball.", "No run."]],
    { functionId: "match.commentary" },
  );
  assert.deepEqual(result, { content: "A dot ball.", model: "template" });
});
