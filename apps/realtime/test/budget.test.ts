import assert from "node:assert/strict";
import { once } from "node:events";
import { PassThrough } from "node:stream";
import { test } from "node:test";
import { createAdmission } from "@repo/realtime/admission";
import { Busy, ReadBudget } from "../src/budget";

test("reconnecting releases the socket slot but consumes a fresh join token", async () => {
  const admit = createAdmission({ REALTIME_MAX_CONNECTIONS: "1", REALTIME_JOINS_PER_SECOND: "2" });
  const first = new PassThrough();
  assert.ok(admit(first));
  const rejected = new PassThrough();
  assert.equal(admit(rejected), false);
  await once(rejected, "close");
  first.destroy();
  await once(first, "close");
  const second = new PassThrough();
  assert.ok(admit(second));
  second.destroy();
  await once(second, "close");
  assert.equal(admit(new PassThrough()), false);
});

test("distinct reads share a bounded queue and release slots on failure", async () => {
  const reads = new ReadBudget(100, 1, 1);
  let release!: () => void;
  const first = reads.run(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  const next = reads.run(async () => {
    throw new Error("read failed");
  });
  await assert.rejects(
    reads.run(async () => 1),
    Busy,
  );
  release();
  await first;
  await assert.rejects(next, /read failed/);
  assert.equal(await reads.run(async () => 42), 42);
});

test("independent cursors share the same read rate", async () => {
  const reads = new ReadBudget(2);
  const times = await Promise.all([1, 2, 3].map(() => reads.run(async () => performance.now())));
  assert.ok(times[2]! - times[0]! >= 990);
});
