import assert from "node:assert/strict";
import test from "node:test";
import { quotaDelay } from "./sportmonks";

test("backs off as Sportmonks quota drops and reserves the last 20 requests", () => {
  assert.deepEqual(
    [180, 91, 90, 46, 45, 21, 20, 0, undefined, NaN].map(quotaDelay),
    [3000, 3000, 15000, 15000, 60000, 60000, 3600000, 3600000, 60000, 60000],
  );
});
