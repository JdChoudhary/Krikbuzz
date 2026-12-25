import assert from "node:assert/strict";
import test from "node:test";

import { ServiceError } from "../errors";
import { SportMonksClient } from "./client";

test("requests fixtures with token and date filter", async () => {
  let requestUrl = "";
  const client = new SportMonksClient({
    token: "secret-token",
    baseUrl: "https://cricket.example/api/v2.0",
    fetch: async (url) => {
      requestUrl = String(url);
      return new Response(JSON.stringify({ data: [{ id: 10 }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  const fixtures = await client.fixtures({
    include: "localteam,runs",
    from: "2026-12-24",
    to: "2027-01-01",
  });
  assert.deepEqual(fixtures, [{ id: 10 }]);
  const url = new URL(requestUrl);
  assert.equal(url.pathname, "/api/v2.0/fixtures");
  assert.equal(url.searchParams.get("api_token"), "secret-token");
  assert.equal(url.searchParams.get("include"), "localteam,runs");
  assert.equal(url.searchParams.get("filter[starts_between]"), "2026-12-24,2027-01-01");
});

test("explains a missing token and maps auth errors without leaking the URL", async () => {
  const missing = new SportMonksClient({
    token: "",
    fetch: async () => {
      throw new Error("should not fetch");
    },
  });
  await assert.rejects(
    () => missing.fixtures({}),
    (error: unknown) => error instanceof ServiceError && error.code === "SPORTMONKS_NOT_CONFIGURED",
  );

  const denied = new SportMonksClient({
    token: "secret-token",
    fetch: async () => new Response("denied", { status: 401 }),
  });
  await assert.rejects(
    () => denied.fixtures({}),
    (error: unknown) =>
      error instanceof ServiceError &&
      error.code === "SPORTMONKS_AUTH" &&
      !error.message.includes("secret-token"),
  );
});

test("one live request covers all fixtures and records provider quota", async () => {
  const client = new SportMonksClient({
    token: "test",
    fetch: async (url, options) => {
      assert.equal(new URL(String(url)).pathname, "/api/v2.0/livescores");
      assert.equal(options?.redirect, "error");
      return Response.json(
        { data: [{ id: 1 }, { id: 2 }] },
        { headers: { "x-ratelimit-remaining": "45" } },
      );
    },
  });
  assert.equal((await client.live("runs")).length, 2);
  assert.equal(client.remaining, 45);
});

test("reads archive pages without following external pagination links", async () => {
  const client = new SportMonksClient({
    token: "test",
    fetch: async (url) => {
      const page = Number(new URL(String(url)).searchParams.get("page"));
      return Response.json(
        { data: [{ id: page }], meta: { pagination: { total_pages: 2 } } },
        { headers: { "x-ratelimit-remaining": "170" } },
      );
    },
  });
  assert.deepEqual(await client.fixtures({}), [{ id: 1 }, { id: 2 }]);
});
