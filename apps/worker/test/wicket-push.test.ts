import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import webpush from "web-push";

test("wicket pushes are opt-in, scoped, encrypted, leased and retried independently", async () => {
  if (["prod", "production"].includes(process.env.NODE_ENV ?? ""))
    throw Error("Requires development database");
  const schema = "wickets_" + randomUUID().replaceAll("-", "");
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("options", "-c search_path=" + schema);
  process.env.DATABASE_URL = url.href;
  const keys = webpush.generateVAPIDKeys();
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  webpush.setVapidDetails("mailto:test@example.com", keys.publicKey, keys.privateKey);
  const { db } = await import("@repo/database");
  const { managePush, pushInput, BallService } = await import("@repo/services");
  const { deliverPage } = await import("../src/push.js");
  const pool = db.$client;
  await pool.query("create schema " + schema);
  try {
    assert.equal((await pool.query("select current_schema() as name")).rows[0].name, schema);
    const dir = process.env.TEST_MIGRATIONS ?? "../../packages/database/drizzle";
    for (const d of readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .sort((a, b) => a.name.localeCompare(b.name))) {
      await pool.query(readFileSync(join(dir, d.name, "migration.sql"), "utf8"));
    }
    await pool.query(`insert into "user"(id,name,email) values ('fan','Fan','test@example.com');
 insert into matches(id,title,home_team,away_team,status) values ('a','A vs B','A','B','live'),('b','B vs C','B','C','live');
 insert into innings(match_id,innings_number,batting_team,bowling_team) values ('a',1,'A','B')`);
    const device = {
      endpoint: "https://fcm.googleapis.com/fcm/send/test",
      auth: randomBytes(16).toString("base64url"),
      p256dh: webpush.generateVAPIDKeys().publicKey,
    };
    const input = pushInput.parse({ device, matchId: "a", action: "enable" });
    assert.equal(
      pushInput.safeParse({ ...input, device: { ...device, endpoint: "https://localhost/test" } })
        .success,
      false,
    );
    const service = new BallService();
    const wicket = () =>
      service.appendBall({
        matchId: "a",
        runs: 0,
        isWicket: true,
        dismissedPlayer: "Batter",
        wicketType: "bowled",
      });
    await wicket();
    assert.equal(await deliverPage(async () => assert.fail()), false);
    const enable = (suffix: string, matchId = "a") =>
      managePush("fan", {
        ...input,
        matchId,
        device: { ...device, endpoint: device.endpoint + suffix },
      });
    await Promise.all([
      enable(""),
      enable(""),
      enable("-gone"),
      enable("-retry"),
      enable("-other", "b"),
    ]);
    assert.equal((await managePush("other", { ...input, action: "status" })).enabled, false);
    await service.appendBall({ matchId: "a", runs: 1 });
    assert.equal(await deliverPage(async () => assert.fail()), false);
    await wicket();
    const seen: string[] = [];
    const send = async (sub: webpush.PushSubscription, body: string) => {
      seen.push(sub.endpoint);
      assert.match(JSON.parse(body).body, /Batter out · A 1\/2/);
      const encrypted = webpush.generateRequestDetails(sub, body);
      assert.ok(encrypted.headers.Authorization);
      assert.ok(!encrypted.body?.includes("Batter out"));
      if (sub.endpoint.endsWith("-gone")) throw { statusCode: 410 };
      if (sub.endpoint.endsWith("-retry")) throw { statusCode: 503 };
    };
    await Promise.all([deliverPage(send), deliverPage(send)]);
    assert.equal(seen.length, 3);
    assert.equal(new Set(seen).size, 3);
    assert.ok(!seen.some((url) => url.endsWith("-other")));
    assert.equal((await pool.query("select * from push_subscriptions")).rowCount, 3);
    await pool.query("update outbox_events set available_at=now() where destination='job'");
    const retried: string[] = [];
    await deliverPage(async (sub) => retried.push(sub.endpoint));
    assert.deepEqual(retried, [device.endpoint + "-retry"]);
    assert.equal((await managePush("fan", { ...input, action: "disable" })).enabled, false);
    assert.equal((await managePush("fan", { ...input, action: "status" })).enabled, false);
  } finally {
    await pool.query("drop schema " + schema + " cascade");
    await pool.end();
  }
});
