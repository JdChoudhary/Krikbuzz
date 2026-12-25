# Krikbuzz architecture

This document describes the processes, data invariants, delivery path and
failure limits. The public setup and API reference is in [README.md](README.md).

## System overview

```text
Web/PWA ──HTTP──> API (Express + tRPC/OpenAPI) ──> PostgreSQL
   │                    │
   └──WS──> Gateway <──Redis pub/sub── Publisher worker
                 │                       ▲
                 └── replay reads ──> PostgreSQL
                                         ▲
Workers: simulator, commentary, push, SportMonks, CricLive, Cricsheet
```

- **API** (`apps/api`, port 8000): serves REST and tRPC, Better Auth signup and
  login, and forwards `/ws` upgrades to the gateway in development.
- **Gateway** (`apps/realtime`, package `@repo/gateway`, port 8001): serves
  `/ws`, `/health` and `/ready`. It holds per-process match rooms and reads
  PostgreSQL for replay and live verification.
- **Workers** (`apps/worker`): role-based loops. `simulator` scores the demo,
  `publisher` drains the outbox, `commentary` generates lines and summaries,
  `push` sends wicket alerts, and importer roles fetch external records.
- **PostgreSQL**: the durable source of truth for matches, deliveries, chat,
  predictions, outbox jobs, commentary jobs and summaries. Redis stores signals
  only; it is not a replay buffer.
- **Web** (`apps/web`, port 3000): Next.js fan and admin UI, PWA service worker,
  IndexedDB offline scorecard snapshots and WebSocket clients.

All durable writes commit in PostgreSQL transactions. Redis and AI calls happen
outside those transactions.

## Request surfaces

`apps/api` serves three surfaces:

- `/api/*`: REST endpoints generated from tRPC procedures with OpenAPI metadata.
  This includes `GET /api/health → {"status":"ok"}`.
- `/trpc/*`: native tRPC, used by the web app and available for special match IDs.
- `/api/auth/*`: Better Auth routes plus bearer-token signup and login helpers.

The root Express app also exposes `/health` for a simple process liveness check.
The gateway exposes `/health` and `/ready`; `/ready` returns 503 until its Redis
subscriber is ready.

Authentication uses Better Auth sessions. REST and tRPC accept
`Authorization: Bearer <token>`; the web app uses cookie sessions. Roles are
checked in `packages/trpc/server/trpc.ts`: `protectedProcedure` resolves the
session and `adminProcedure` requires `admin` in the user's comma-separated role
list. Simulation and import mutations use `adminProcedure`.

The WebSocket handshake validates `/ws?matchId=...&since=...` before opening a
socket. `since` must be a non-negative integer no greater than 2,147,483,647.
Invalid query values return HTTP 400. Unknown matches and cursors ahead of the
current head close with code 1008. The optional `stream=chat` opens a chat
stream instead of the ball stream.

## Data model and invariants

Main tables and the rules they enforce:

- `matches`: `id` text primary key, `status` (`upcoming`, `live`, `completed`),
  `current_seq`, `cycle_start`, `current_innings`, `total_innings`,
  `overs_per_innings`, and `seed_owned`. `current_seq` is the latest committed
  delivery sequence. A demo cycle starts after the previous cycle completes.
- `innings`: one row per match cycle and innings number, with cached `total_runs`,
  `total_wickets`, `legal_balls`, `extras`, `target_runs`, `status` and
  `completed_at`. Legal balls exclude wides and no-balls.
- `balls`: UUID `id`, `match_id`, `cycle_start`, `seq`, `innings_id`,
  `innings_number`, `over_number`, `ball_in_over`, delivery type, runs,
  batter runs, extras, wicket fields and player names. Unique indexes enforce
  `(match_id, id)` and `(match_id, seq)`. A composite foreign key ties a ball to
  its innings and cycle. Checks enforce valid run splits and positions.
- `predictions`: one row per `(match_id, cycle_start, user_id, innings, over)`.
  `points` is constrained to 0, 3 or 10; `scored` and `scored_at` move together.
- `match_user_stats`: materialized per-match, per-cycle leaderboard totals:
  points, scored prediction count and exact-pick count.
- `chat_messages`: visible or blocked/status rows. Hidden rows reserve rate-limit
  slots and never appear in history or broadcasts.
- `outbox_events`: durable broadcast jobs with `destination`, JSON `payload`,
  `attempts` and `available_at` lease time.
- `ball_commentary`, `innings_summaries`: durable AI jobs and results. Unique
  keys prevent duplicate jobs per ball or innings.
- `ask_queries`: audit log of questions, answers and whether stored facts backed
  the answer.
- `match_reactions`, `push_subscriptions`, `wicket_follows`, quota/import tables
  support crowd pulse, push alerts and external imports.

`cycle_start` separates demo resets from normal simulator continuations. Normal
cycles keep earlier deliveries and UUIDs; a seed reset can replace a fixture and
reuse sequence numbers. Clients must keep the last sequence and UUID together to
detect that case.

## Delivery and scoring transaction

Only `DemoService` ingests live deliveries. The write path is a single
PostgreSQL transaction:

1. Lock the match row `FOR UPDATE`. This serializes deliveries per match and
   keeps `seq` gapless and ordered.
2. Check the match is `live`, the innings is active and the innings is not
   complete or past its over limit.
3. Compute `seq = current_seq + 1`, over number and ball-in-over. Wides and
   no-balls advance sequence without advancing the legal ball count.
4. Update `matches.current_seq`, insert the ball and update cached innings totals
   and extras.
5. If this is the sixth legal ball, ten wickets, a completed innings or a
   successful chase, settle the over and handle innings or match completion in
   the same transaction.
6. Reserve a pending `ball_commentary` row and, when the innings completes, a
   pending `innings_summaries` row.
7. For a wicket, enqueue push jobs. Always insert the broadcast outbox row.

A rollback leaves no gap in sequence numbers and no stale totals. Concurrent
writers wait on the match row, so scoring and prediction locks share one order.

The simulator polls every 200 ms and checks a 2.5-second delivery interval
against the database clock under a shared advisory lock. A conflicting admin
simulation returns HTTP 409. Admin simulation for `demo` restarts the interval.
The simulator supports one innings or a two-innings chase and rejects longer
formats before scoring. An HTTP rollback or manual delivery can leave committed
broadcast rows pending; see [Rollback and outbox recovery](#rollback-and-outbox-recovery).

## Resuming HTTP replay

`GET /api/matches/{matchId}/balls?since=N` returns deliveries with `seq > N` in
sequence order. Each page is at most 5,000 deliveries; `limit` accepts 1–5,000.
When `nextSince` is present, continue with that value as `since` and the last
returned delivery's UUID as `sinceId`. Stop when `nextSince` is absent.

A seed reset can reuse sequence numbers. The server compares `sinceId` with the
delivery at `since` in the same snapshot as the page. If the UUID differs, or
the cursor is ahead of the match, the response is:

```json
{ "balls": [], "resetRequired": true }
```

The client discards cached deliveries, refreshes the scoreboard and fetches from
`since=0` without an ID. HTTP replay crosses normal cycle boundaries while the
scoreboard shows only the latest cycle.

## Realtime fan-out

The delivery commit includes an outbox row. The publisher worker only publishes
signals; the gateway always reads the committed row before fan-out:

1. `claimBroadcasts` claims up to 50 due rows with `FOR UPDATE SKIP LOCKED`,
   increments `attempts` and sets a 30-second lease in one transaction.
2. The publisher sends the JSON event to Redis channel
   `{REDIS_NAMESPACE}:match:{encodedMatchId}`.
3. A successful Redis publish deletes the outbox row only if the attempt count
   still matches. Failure schedules a retry after `min(60, 2^attempts)` seconds.
4. Each gateway subscribes once per active match room. A ball signal makes the
   room read that sequence from PostgreSQL once for the whole room, then every
   peer advances. A crash after publish but before delete can duplicate a
   signal, so the gateway validates the stored ball and ignores old sequences.
5. Chat signals carry a message ID. The gateway reads the visible message and
   author display name once per room through a separate bounded read queue and
   sends `{type:"chat.message", matchId, message}`. It never broadcasts account
   IDs or moderation reasons.
6. Imported score updates can publish a full `score` snapshot. The gateway sends
   it to ball-stream peers after checking the match ID.

Redis does not hold replay history. If a publisher is offline, committed balls
remain in PostgreSQL and gateways repair from the match head.

## Reconnect and repair

How a reconnecting fan gets missed balls:

1. The client reconnects to any gateway with its last applied `seq` as `since`.
2. The gateway validates the match and cursor, reads the current head, and
   registers the peer. If the cursor is already at the head, live delivery can
   continue immediately.
3. Otherwise the peer runs a paged PostgreSQL read of
   `(match_id, seq)` up to the moving high-water mark. Pages hold 256 deliveries,
   are shared by all peers waiting for the same range, and stay strictly
   contiguous.
4. Live Redis signals received during replay raise the target sequence. The peer
   finishes every missed sequence before delivering newer live balls. Duplicate
   or old signals are ignored.
5. If the client disconnects mid-replay, it reconnects with the last sequence it
   actually applied. Slow clients pause replay when buffered data exceeds 256 KB
   and are terminated above 1 MB; PostgreSQL remains the buffer.

After a peer joins a room, the gateway reads the head again to catch a commit
made during admission. Gateways also reconcile active match heads every 750 ms
and after a Redis reconnect. This repairs a missed final event even when no
later ball arrives. If a local fixture was replaced under the same ID and
sequence, the stored ball at that sequence resolves to the replacement; an
absent sequence is ignored. Disconnect readers before a local reset and
bootstrap from HTTP again.

## Chat

`ChatService.postMessage` uses the authenticated fan ID:

1. Trim and validate the text (1–500 characters, no NUL).
2. Take `pg_advisory_xact_lock(hashtext(matchId), hashtext(userId))` and count
   all of that fan's rows for the match in the last 10 seconds, including hidden
   rows. More than five attempts returns HTTP 429.
3. Insert a hidden row (`status=blocked`, reason `Unverified`) and commit. This
   reserves the rate slot before spending provider quota.
4. Run moderation outside the transaction. The local abuse filter runs first.
   If a chat model is configured, the trimmed message is sent to Gemini with a
   7-second request timeout and must return exactly `ALLOW` or `BLOCK`. Provider
   errors and invalid verdicts fail closed (HTTP 503). An unconfigured moderation
   service fails closed in production.
5. A blocked result marks the row with reason `Abuse` and returns HTTP 422. An
   approved result updates the row to `visible` and inserts the outbox chat
   signal in the same transaction.

History reads return visible messages only, default 50 and maximum 200. Chat uses
a separate WebSocket peer set and `chat.ready` signal from the ball cursor. The
client refreshes history after `chat.ready`, merges by UUID and refreshes every
15 seconds while visible to recover missed signals.

## Predictions and standings

`predictions.window` reads the current over, last delivery and the fan's saved
pick in one snapshot. Submission takes a shared match row lock and then:

- Rejects non-live matches, non-current innings, stale cycles or fixture IDs, and
  out-of-range overs with HTTP 409 or 400.
- Computes the next open over from the last committed delivery. The first
  delivery of an over, including a wide or no-ball, closes it. A later pick is
  rejected as locked.
- Inserts the pick with `ON CONFLICT DO NOTHING`; a duplicate returns HTTP 409.
  If innings one does not exist yet, the pre-match pick creates it.

Settlement runs inside the delivery transaction after the sixth legal ball or an
innings-ending delivery. It sums all runs in the over, maps the total to
`0-5`, `6-10`, or `11+`, and updates only previously unscored picks. Exact bucket
earns 10, adjacent bucket earns 3, and the other earns 0. The same statement
upserts leaderboard totals. Duplicate retries cannot double-award points.
Standings are readable before the outbox publisher sends the ball. Ties are
broken by correct picks, total scored picks, earlier update time, then user ID.
A new demo cycle starts with empty standings.

Older writers can close an over without settling picks. API processes try a
PostgreSQL transaction advisory lock at startup and every 10 seconds. The winner
scans up to 25 closed overs across cycles in a repeatable-read transaction and
reuses `settleOver`. Recovery requires a stored delivery, so picks on an unplayed
over earn nothing. If all updated APIs are stopped, recovery resumes when one
starts. A manually completed match also closes its last partial over during
recovery.

## AI grounding and summaries

### Provider boundary

All Gemini calls go through `packages/services/ai/provider.ts` using the Vercel
AI SDK and `@ai-sdk/google`. The model adapter exposes `{name, complete}` so
grounding rules and tests do not depend on the SDK. Requests use
`maxRetries: 0`, temperature 0 and a 7-second abort timeout. Provider calls run
outside database transactions.

Key resolution is server-only. Match features use the shared
`GOOGLE_GENERATIVE_AI_API_KEY`/`GEMINI_API_KEY` plus optional feature overrides.
Chat moderation only uses Gemini when `CHAT_LLM_KEY` or `CHAT_LLM_MODEL` is set,
defaults to `gemini-2.5-flash-lite`, and never borrows match keys. A missing
match key produces template output; a missing chat key in production rejects
publication.

### Commentary

The delivery transaction reserves a pending `ball_commentary` row with the ball
and broadcast. The unique ball ID prevents duplicate lines. The commentary worker
claims due rows with `SKIP LOCKED` and a 15-second lease. With a model it claims
one job at a time, paces calls (default 4,200 ms) and applies exponential
cooldown after HTTP 429; without a model it claims up to four rows for template
generation. The worker can reclaim expired leases; completion updates only while
it still owns the lease. Once per minute it also inserts missing jobs for older
writers, up to 100 rows.

Generation receives only the stored delivery fields: players, delivery type,
runs, batter runs, extras, wicket and outcome. Validation for English checks the
exact outcome phrase, required player names, allowed vocabulary, no extra digits
and a 180-character single-line limit. Localized lines must use the expected
script and contain no unrecorded digits. Accepted lines may include model prose
inside those rules; rejected or rate-limited output falls back to a
deterministic line. The ball stream never waits for generation. When a line is
not ready, the commentary read path derives a template line from the delivery.

### Ask the match

Ask opens one repeatable-read snapshot of the match, innings and current-cycle
deliveries. Whole-question regex intents are calculated locally from stored
rows. If a model exists, it may classify an unrecognized question into a
structured supported intent; the intent contains no answer numbers. Facts are
then computed locally from the snapshot: batter totals exclude extras, bowler
totals exclude byes/leg-byes, run rates use legal balls, and two-innings results
require completed innings. Missing or unsupported facts produce a refusal
without a provider call.

When facts exist, a model may choose one phrase from each fixed array. The server
accepts only an exact concatenation of those verified phrases; free-form output
with invented numbers is rejected. Provider failure or timeout falls back to the
template phrase. The audit insert rechecks the original match creation time and
cycle, so a late answer cannot attach to a replacement fixture; it returns HTTP
409 on restart.

### Innings summaries

Completing an innings reserves a pending `innings_summaries` row in the same
transaction as the final delivery. The commentary worker claims summaries with
the same lease pattern and backfills completed innings without rows. Summaries
use verified phrase combinations for wording and always build exactly three
highlights from stored deliveries. `GET /api/matches/{matchId}/summaries`
generates a missing ready summary before returning.

### Tracing and quality scores

When both Langfuse keys are set, the API and worker start an OpenTelemetry
`NodeSDK` with the Langfuse span processor and Vercel AI SDK integration
(`packages/services/ai/telemetry.ts`). AI spans record model and token usage.
Each feature call opens one observation with match/session metadata.
`recordAiScore` attaches `grounding_valid` for commentary, Ask and summaries,
and `moderation_valid` for chat moderation. Worker shutdown flushes telemetry.
The web app imports neither the AI SDK nor provider keys.

## Capacity, limits, and 100,000 fans

Per-process safeguards:

- Each API and gateway admits at most `REALTIME_MAX_CONNECTIONS` pending and
  active sockets (default 10,000) and `REALTIME_JOINS_PER_SECOND` upgrades
  (default 250, one-second burst). Excess upgrades receive HTTP 429.
- A gateway holds up to 500 active match rooms. A new room beyond that closes
  with code 1013.
- Ball-stream match lookups, live verification and replay pages share a rolling
  read budget (`REALTIME_READS_PER_SECOND`, default 128 per second), four
  concurrent reads and a 128-entry queue. Chat lookups use a separate
  `64 reads/s`, two-concurrent, 64-waiting queue.
- Replay pages are 256 rows and shared per room/range. Active match heads are
  reconciled every 750 ms with one batched query. Repair has one query in flight.
- Slow sockets pause replay above 256 KB buffered and terminate above 1 MB.
- The publisher claims 50 outbox rows per batch with a 30-second lease. A
  failed publish retries with exponential backoff up to 60 seconds.

What breaks first at 100,000 concurrent fans:

1. **Connection admission and per-process sockets.** At the default 10,000
   connection limit, 100,000 active sockets need at least 10 gateway processes
   (plus API processes if the API forwards upgrades). Each Node process also
   needs file descriptors, socket memory and event-loop time. A reconnect storm
   is additionally capped by the 250 joins/second token bucket per process:
   100,000 reconnects take at least 400 seconds on one process, or proportionally
   less across replicas. The first practical symptom is HTTP 429 upgrades and
   slow connection queues.
2. **Reconnect replay reads and PostgreSQL.** A live ball fan-out is cheap at the
   database: one commit per ball, one outbox row and one verification read per
   room/gateway, not per fan. A mass reconnect is different. Every room needs a
   head read, and peers behind the head need paged replay reads. The gateway read
   budget, its 4-query concurrency limit and PostgreSQL connection capacity will
   saturate before live fan-out does. The 128 reads/second limit per gateway and
   PostgreSQL pool/connection limits are the next bottleneck after sockets.
3. **Per-gateway fan-out CPU and bandwidth.** Each ball sends one JSON message to
   every connected peer in the room. At 10,000 sockets per gateway and a ball
   every 2.5 seconds, one gateway sends about 4,000 messages/second at peak, and
   bursts or many simultaneous rooms multiply that on one event loop. Slow
   consumers trigger buffering, replay pauses or disconnects. Horizontal gateway
   scaling is needed before a single process can carry 100,000 sockets.
4. **Writes and locks during fan actions.** Prediction submissions for one match
   take the shared match lock and serialize behind scoring on that match; chat
   takes a per-fan/match advisory lock and counts recent rows. With 100,000 fans
   picking the same over in the last seconds before it starts, match-lock
   contention and leaderboard upserts are hotter than ball writes. Per-match
   advisory locks and the unique index preserve correctness but bound burst
   throughput.
5. **AI background throughput.** Commentary pacing defaults to 4,200 ms per
   model-backed job and reuses template lines while pending. With many matches
   or a faster ball feed, the pending queue grows and more lines are templates.
   Ask and summaries also wait on model latency. Live delivery and reads remain
   usable because AI is outside the delivery transaction and has template
   fallbacks.

The system is horizontally scalable for gateways because each gateway subscribes
to every active match room independently and fans share no gateway state.
PostgreSQL remains the replay source of truth and Redis only carries signals.
For very large audiences, size gateway replicas, reverse-proxy WebSocket routing,
PostgreSQL connections and the reconnect backoff together; do not raise
per-process connection limits without also raising read-budget and database
capacity.

## Rollback and outbox recovery

Pause simulators and drain in-flight scoring requests before rolling back
writers. An HTTP rollback or crash can leave committed broadcast rows pending.
HTTP replay and gateway head repair can succeed while the outbox still blocks a
reset.

Restore Redis and keep a compatible `WORKER_ROLE=publisher` worker running
against the original database and Redis namespace. Check pending work, including
leased and retrying rows:

```sql
SELECT match_id, destination, count(*) AS pending
FROM outbox_events
GROUP BY match_id, destination;
```

Wait until affected matches have no `broadcast` rows before retiring the
publisher. A [local reset](packages/database/README.md#local-demo-resets)
requires all pending work for the fixture to drain. Investigate retries instead
of deleting rows or bypassing foreign keys.

## Simulation boundaries and local resets

- Only `DemoService` commits live deliveries. It calls internal
  `BallService.appendBall` inside its transaction and finishes innings or match
  transitions before commit.
- Simulators take a shared advisory transaction lock before touching the demo
  row; the fixture loader takes the same key exclusively. Conflicts return HTTP
  409. The lock starts after authentication.
- Before a [local reset](packages/database/README.md#local-demo-resets), stop new
  submissions and drain all in-flight requests, including requests still
  authenticating.
- Only a match marked `seed_owned = true` can be replaced by the fixture loader.
  Unmarked matches, legacy demos and simulator-created matches are protected.

## Tests and verification map

- `pnpm test`: unit tests for scoring helpers, AI grounding, imports, crowd,
  gamification, gateway budgets, PWA helpers and worker helpers.
- `pnpm --filter @repo/api test:feed`: isolated-schema integration suite for
  auth, roles, simulation rules, scorecards, replay pagination, predictions,
  chat limits/moderation, commentary, Ask, summaries and admin restrictions.
- `pnpm test:realtime`: builds API, gateway and worker, then tests 50 sockets
  across two gateways, connection and read budgets, latency, ordered replay,
  commentary leases, outbox recovery, chat delivery and publisher recovery.
  It uses random PostgreSQL schemas and Redis namespaces and requires generated
  migrations.
- CI in `.github/workflows/ci.yml` runs type checks, lint, unit tests, feed
  integration tests and realtime integration tests against Postgres and Redis
  service containers.
