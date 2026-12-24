# Match feed

Express mounts the tRPC OpenAPI adapter under `/api`. The matches router delegates
to services in `packages/services`. Public reads and the admin mutation use the same
procedures through both transports.

- `GET /api/matches` lists recent matches.
- `GET /api/matches/{matchId}/scoreboard` reads the match and its current cycle's
  innings in one SQL statement. The returned `currentSeq` belongs to that snapshot.
- `GET /api/matches/{matchId}/balls?since=N` returns an ordered page of
  deliveries with `seq > N`.
- `POST /api/matches/{matchId}/simulate` requires an admin session and accepts only
  the reserved ID `demo`. The first request can create the demo. Other targets return HTTP 403.

The simulator locks the match row before choosing batters. It appends the delivery,
advances the per-match sequence and updates innings totals in the same transaction
as any innings change. Wides and no-balls advance the sequence without advancing
the legal ball count. A new demo cycle starts after the last completed sequence.
Replay crosses cycle boundaries while the scoreboard shows only the latest cycle.

## Resuming HTTP replay

`GET /api/matches/{matchId}/balls?since=N` reads deliveries in sequence order.
Each request returns at most 5,000 deliveries. Set `limit` between 1 and 5,000
for smaller pages. When `nextSince` is present, continue with that value as
`since` and the last returned delivery's UUID as `sinceId`. Stop paging when
`nextSince` is absent. Keep the last delivery's sequence and UUID for reconnects.

A local seed reset can reuse sequence numbers. The server checks `sinceId`
against the delivery at `since` in the same snapshot as the replay page.
If the UUID differs or the cursor is ahead of the match, the response contains
`{"balls":[],"resetRequired":true}`. Discard cached deliveries, refresh the
scoreboard and fetch from `since=0` without an ID. A sequence alone cannot
distinguish two deliveries at the same position after a reset. Normal simulator
cycles retain the earlier deliveries and their UUIDs.

## Simulation boundaries

The simulator supports one innings or a two-innings chase. It rejects longer
formats before scoring. Only `DemoService` ingests live deliveries. Its transaction
calls the internal `BallService.appendBall` scoring step and handles transitions
at the over limit, all out or a successful chase. Calling that step alone does
not advance the match.

Before touching the demo row, simulators take a shared advisory transaction lock.
The fixture loader tries the same key exclusively. A conflicting admin simulation
returns HTTP 409. The lock starts after authentication. Before a [local reset](packages/database/README.md#local-demo-resets),
stop new submissions and drain all in-flight requests, including those still authenticating.

## Realtime delivery

1. The API and automatic simulator use the same transaction. A ball, its score,
   the new match sequence and a broadcast outbox row commit together. The
   simulator polls every 200 ms and checks a 2.5-second interval against the
   database clock under the match lock. Only the reserved `demo` advances
   automatically. An admin delivery restarts the interval.
2. The worker publisher uses `@repo/queue` to claim up to 50 due broadcasts with
   PostgreSQL row locks and `SKIP LOCKED`. It commits a 30-second lease before
   publishing through `@repo/redis`. A successful Redis command acknowledges
   the outbox row. Errors retry with backoff. A crash can cause a duplicate
   publication, so the gateway checks sequences. Redis does not store replay history.
3. Each gateway subscribes once per active match. A valid Redis message
   signals the gateway to read that sequence from PostgreSQL once for the room.
   Fans receive the stored delivery, including its UUID. If an old publisher
   resumes after a fixture reset, an absent sequence is ignored and a reused
   sequence resolves to the replacement ball.

### Reconnect and repair

The gateway checks the match and cursor before subscribing. It reads the head
again after registering the fan to catch commits during admission. Each fan
has an independent cursor and can reconnect to any gateway.

When a fan is behind, the gateway reads up to 256 deliveries per page from
PostgreSQL, ordered by `(match_id, seq)`. Live signals received during replay
raise the target sequence. The gateway completes that range before returning
to direct delivery. Old or duplicate sequences are ignored. Concurrent reads
of the same page share one query within the lifetime of a room.
Slow clients pause replay or disconnect and resume with the last sequence they applied.

Gateways check active match heads every 750 ms and after Redis reconnects.
This recovers a missed final event even without a subsequent ball. Invalid
cursors fail the handshake. Unknown matches and cursors ahead of the current
head close with code 1008. A local fixture replacement can reuse sequence
numbers. Disconnect readers before a reset and bootstrap again from HTTP.

### Capacity limits

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:5d845ab54f0667e204d2329a3e10c3814d63889b2ee89bdceef8e4d7ac6a8c10 -->

Each API and gateway process limits simultaneous connections and upgrade rate
before opening upstream tunnels or starting database work. Each gateway holds
up to 500 active match rooms. Match lookups, live checks and replay pages
share four concurrent reads, a 128-entry queue and a rolling one-second rate
limit. Head repair has one separate batched query in flight at most. Excess
upgrades receive HTTP 429. The gateway closes a socket with code 1013 if it
needs a new room when the room limit is reached, or if a match lookup or
replay read hits a full queue. If the queue is full during live verification,
the gateway logs `Live verification deferred` and leaves sockets open at that
point. Periodic head repair catches up on missed deliveries. Monitor this
warning as well as 1013 closes for signs of read overload.
Size the [per-process limits](README.md#live-websocket-feed) across all replicas
to leave database capacity for scoring and HTTP reads.

<!-- /coderabbit-ai-generated:v1 -->

The API forwards `/ws` upgrades for single-origin development. In production
a reverse proxy can route `/ws` directly to gateway replicas and the remaining
requests to the API. Workers default to `publisher`. Enable automatic scoring explicitly
with `WORKER_ROLE=simulator` or `WORKER_ROLE=all`. The gateway's `/ready` reports Redis connectivity.

### Rollback and outbox recovery

Pause simulators and drain in-flight scoring requests before rolling back
writers. An HTTP rollback leaves committed broadcasts pending. HTTP replay
and gateway head repair can succeed while the outbox still blocks a reset.

Restore Redis and keep a compatible `WORKER_ROLE=publisher` worker running
against the original database and Redis namespace. Check for pending work,
including leased and retrying rows.

```sql
SELECT match_id, destination, count(*) AS pending
FROM outbox_events
GROUP BY match_id, destination;
```

Wait until affected matches have no `broadcast` rows before retiring the
publisher. A [local reset](packages/database/README.md#local-demo-resets)
requires all pending work for the fixture to drain. Investigate retries
instead of deleting rows or bypassing the foreign key.

## Predictions and standings

The protected tRPC `predictions.window` query reads the last delivery and
the fan's saved pick in one snapshot. Submission uses the session user and
checks the current innings and over under a shared match lock. The first
delivery, including a wide or no-ball, closes the window. The database unique
index permits one pick per fan, match cycle, innings and over.

The sixth legal ball or an innings-ending delivery settles the over inside
the delivery transaction. All runs count, including extras. Only previously
unscored picks contribute to the totals upsert. The exact bucket earns 10,
an adjacent bucket earns 3 and the remaining bucket earns 0. An over that
never starts awards nothing. Standings become readable before the outbox
publisher sends the ball. Ties use exact picks, then scored picks, then
earlier update time and user ID. A new demo cycle starts with empty standings.

### Recovering missed settlements

Deploy the updated API before accepting picks and keep at least one updated
API process running while replacing simulators. Older writers can broadcast a
closing ball without awarding points. At startup and every 10 seconds, API
processes try a PostgreSQL transaction advisory lock. The winner checks for
unscored picks on closed overs across cycles and repairs up to 25 overs in
one repeatable-read transaction. It uses the same scoring logic as a live
delivery. Retries leave previously awarded totals unchanged.

A manually completed match also closes its last partial over. Recovery
requires a stored delivery, so picks on an unplayed over earn nothing.
Standings can lag during a mixed-version rollout. If all updated APIs are
stopped, recovery resumes when one returns. Draining broadcasts alone does
not settle picks.

## Match chat

The chat router uses the authenticated fan ID for writes. PostgreSQL serializes
rate checks and slot reservations per match and fan with an advisory lock.
A reservation is a hidden chat row. Moderation runs outside the transaction
with a 3.5-second timeout. Only an approved message becomes visible, in the
same transaction that adds its broadcast to the outbox. Rejected and failed
attempts stay hidden in PostgreSQL and retain their rate-limit slots.

Deploy the updated publisher and gateways before enabling chat writes.
Redis carries a `chat.message` signal with match and message IDs. Each
subscribed gateway looks up the visible message and author display name
once per room using a separate bounded read queue. It never sends account
IDs or moderation reasons. Chat clients use `/ws?matchId=demo&stream=chat`.
The default ball stream and its sequence cursor remain independent.

The client refreshes history after `chat.ready`, merges incoming messages
by UUID and refreshes every 15 seconds while visible to repair missed signals.
History covers the latest 50 messages by default.

## Commentary and grounded answers

The delivery transaction reserves a pending `ball_commentary` row alongside
the ball and broadcast. The unique ball ID prevents duplicate lines. A
commentary worker claims up to four pending rows using `SKIP LOCKED`, setting
`updated_at` to a lease deadline 15 seconds ahead. It commits before calling
the provider. Each completion must still own the same deadline. A paused
replica cannot overwrite another worker's result. Once per minute the worker
also fills up to 100 missing jobs for historical or older writers. Commentary
reads can immediately derive a line from each ball while work is pending.
The ball stream and its replay cursor stay independent of generation.

Ask reads one repeatable-read snapshot of the match, innings and current
cycle deliveries. It recognizes whole questions and calculates statistics
locally. Batter totals exclude extras. Bowler totals exclude run-outs.
Run rates use legal balls. Results require two completed innings. Missing
or unsupported facts produce a refusal without contacting a provider.

The model assembles a single line from verified phrases. The server accepts
only exact combinations and falls back to deterministic wording after
3.5 seconds or invalid output. Model calls run outside database transactions.
The audit insert checks the original match creation time and cycle so a late
answer cannot attach to a replacement demo.
