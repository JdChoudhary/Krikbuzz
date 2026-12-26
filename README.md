# Krikbuzz

Krikbuzz is a live cricket match product. It includes an Express/tRPC API, a
WebSocket gateway, background workers, and a Next.js PWA. Fans can follow
ball-by-ball updates, predict overs, chat, and ask grounded questions about a
match.

- [Architecture and internals](ARCHITECTURE.md)
- [Database release checklist](packages/database/README.md)
- [CI workflow](.github/workflows/ci.yml)

## Quick start

Requirements:

- Node.js 22 or later. The integration tests use the global `WebSocket` API.
- `pnpm` 12.30.1, as declared by `packageManager` in `package.json`.
- PostgreSQL 15 and Redis 7. `docker-compose.yml` provides both for local use.
- A disposable PostgreSQL database for tests. The tests create and drop schemas.

```sh
pnpm install --frozen-lockfile
bash setup.sh
# Edit the root .env: DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, REDIS_URL
docker compose up -d postgresdb redis
pnpm --filter @repo/database db:generate
pnpm --filter @repo/database db:migrate
pnpm --filter @repo/database db:seed   # optional demo fixture
```

`setup.sh` copies `.env.example` to `.env` when no root file exists. It then
writes filtered `.env` files for each workspace. Use one `KEY=value` assignment
per line and rerun the script after changing the root file.

Run the processes in separate terminals:

```sh
pnpm --filter @repo/api dev        # API      http://localhost:8000
pnpm --filter @repo/gateway dev    # Gateway  ws://localhost:8001
pnpm --filter @repo/worker dev     # Worker roles; dev defaults to all
pnpm --filter web dev              # Web      http://localhost:3000
```

The API publishes OpenAPI at `/openapi.json` and API docs at `/docs`.
The web app opens the demo match at `http://localhost:3000/matches/demo`.

The development worker defaults to `all`. The built worker defaults to
`publisher`. Set `WORKER_ROLE` to `simulator`, `publisher`, `commentary`,
`push`, `sportmonks`, `criclive`, `cricsheet`, or `all` to choose roles.
Only the reserved `demo` match is advanced automatically by the simulator.

## API contract

All REST endpoints are mounted under `/api` through the tRPC OpenAPI adapter.
The native tRPC endpoint is `/trpc`. Unless noted, endpoints are public.

| Endpoint | Auth | Request / response |
| --- | --- | --- |
| `GET /api/health` | Public | Returns `{"status":"ok"}`. |
| `POST /api/auth/signup` | Public | `{email,password,name}` → `201 {token,user}`. Default role is `fan`. |
| `POST /api/auth/login` | Public | `{email,password}` → `200 {token,user}`. |
| `GET /api/matches` | Public | Returns recent matches. |
| `GET /api/matches/{matchId}/scoreboard` | Public | Returns the latest cycle snapshot with `currentSeq`, innings and score. |
| `GET /api/matches/{matchId}/balls?since=N` | Public | Returns `{balls:[...]}` with every delivery whose `seq > N`, in order. Optional `limit` is 1–5000; the default is 5000. |
| `WS /ws?matchId={matchId}&since=N` | Public | Streams JSON deliveries with `type:"ball"`, `matchId`, and an increasing integer `seq`. Replays missed deliveries first. |
| `POST /api/matches/{matchId}/predictions` | Bearer | `{innings,over,bucket}`. Innings are 1-based, overs are 0-based, buckets are `0-5`, `6-10`, or `11+`. Optional `cycleStart` and `inningsId` pin the pick to a window. |
| `GET /api/matches/{matchId}/leaderboard` | Public | Ranked entries for the current cycle. Optional `limit` is 1–200; the default is 50. |
| `GET /api/matches/{matchId}/chat` | Public | Recent approved messages in order. Default limit is 50; maximum is 200. |
| `POST /api/matches/{matchId}/chat` | Bearer | `{text}` with 1–500 characters after trimming. |
| `POST /api/matches/{matchId}/ask` | Public | `{question}` → `{answer}`. Answers use stored match facts only. |
| `POST /api/matches/{matchId}/simulate` | Admin | Admin only. Accepts only match ID `demo`; other IDs return 403. An empty body or `{}` adds a random delivery. |
| `GET /api/matches/{matchId}/commentary` | Public | Latest commentary lines. Supports `since`, `limit` (1–200), and `lang`. |
| `GET /api/matches/{matchId}/summaries` | Public | Completed innings summaries for the current cycle, each with three highlights. |
| `GET /api/matches/{matchId}/crowd` | Public | Crowd pulse counts and mood percentages. |
| `POST /api/matches/{matchId}/crowd` | Bearer | `{reaction:"excited"|"nervous"|"frustrated"|"disappointed"}`. |
| `GET /api/matches/{matchId}/performance` | Bearer | The signed-in fan's rank, points, accuracy, streaks and badges. |
| `POST /api/matches/sportmonks/sync` | Admin | `{fixtureId}` imports one SportMonks fixture. |
| `GET /api/series`, `GET /api/players/stats` | Public | Series and player statistics from imported data. |

Additional admin sync routes are available under `/api/admin/sync/*` and are
documented in the generated OpenAPI schema.

### Authentication and roles

Better Auth handles sessions and password hashing. Email verification is
disabled so new accounts can sign in immediately. REST and tRPC clients send
`Authorization: Bearer <token>`. The web app uses Better Auth's cookie session
at `/api/auth/*`.

Roles are `fan` (the default) and `admin`. Admin access is checked on the
server with `adminProcedure`, including for simulation and import routes.

```sql
UPDATE "user" SET role = 'admin' WHERE id = '<user-id>';
```

### Simulation body

`POST /api/matches/demo/simulate` accepts optional JSON:

- `runs` is runs off the bat for `legal` and `no_ball`, and total runs for
  `bye` and `leg_bye`.
- `deliveryType` is `legal`, `wide`, `no_ball`, `bye`, or `leg_bye`.
- `extraRuns` defaults to 1 for `wide` and `no_ball`. For a `wide`, `runs`
  are added beyond `extraRuns`.
- `isWicket` and `wicketType` record a wicket. `wicketType` defaults to
  `bowled`.

Examples: `{"runs":6}`, `{"isWicket":true,"wicketType":"bowled"}`,
`{"deliveryType":"wide","extraRuns":1}`, and
`{"deliveryType":"no_ball","runs":4,"extraRuns":1}` (five runs, no legal ball).

### Match IDs and URL encoding

Encode the raw match ID once in the HTTP path and WebSocket query. URL parsers
normalize path segments such as `.` and `..`, even when percent-encoded. For
dot-only IDs, use the native tRPC `matches.getBalls` or
`matches.getScoreboard` query with the literal `matchId` in the input. Both
dot-only IDs work in the WebSocket query.

For example, match ID `cup%20final` must be sent as `cup%2520final` in an HTTP
path. Malformed escapes return HTTP 400.

## Realtime client behavior

- Apply a delivery before persisting its `seq`. On reconnect, pass the last
  applied `seq` as `since`.
- The gateway sends missed deliveries in order before live deliveries. Duplicate
  or stale sequence numbers are ignored.
- Keep the last delivery's `seq` and UUID together. HTTP replay uses both to
  detect a local fixture reset.
- Retry with backoff and jitter after HTTP 429 on an upgrade, a close code
  1013, or a browser handshake failure before the socket opens (for example,
  error followed by close code 1006). Use the last applied `seq` as `since` on
  each retry.
- Unknown matches and cursors ahead of the match close with code 1008.
- Use HTTP replay to bootstrap large histories or recover after a local reset.
  See [Resuming HTTP replay](ARCHITECTURE.md#resuming-http-replay).
- The chat stream uses `/ws?matchId={matchId}&stream=chat`. It is separate from
  the ball cursor. Clients refresh history after `chat.ready`, merge messages by
  UUID, and refresh every 15 seconds while visible.

The browser WebSocket URL is `NEXT_PUBLIC_WS_URL` when set. Otherwise the web app
uses same-origin `/ws`. Set `NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws` when the
web app runs on port 3000 without a proxy.

## Predictions and leaderboard

Anyone can view standings. Signed-in fans choose a bucket for the next over
before that over starts. The first delivery of the over, including a wide or
no-ball, locks the window. Each fan has one pick per match cycle, innings and
over. A duplicate or late pick returns HTTP 409.

An over is scored after the sixth legal ball or an innings-ending delivery. All
runs count, including extras. The exact bucket earns 10 points, an adjacent
bucket earns 3, and the other bucket earns 0. Standings update in the delivery
transaction. Ties use correct picks, then total scored picks, then earlier
update time, then user ID. A new demo cycle starts with empty standings.

The `predictions.window` tRPC query returns the open over and the fan's saved
pick in one snapshot. Submit the returned `cycleStart` and `inningsId` when
using it. Seed-owned fixtures reject cycle-only requests because a reset can
reuse sequence numbers.

## Fan chat and moderation

Anyone can read the chat. Signed-in fans can post. Messages must contain 1–500
characters after trimming. Each fan gets five attempts per match in a rolling
ten seconds. Blocked and failed attempts count toward the limit.

- HTTP 422 for abuse.
- HTTP 429 for excess attempts.
- HTTP 503 when moderation cannot return a valid decision.
- Pending, blocked and failed messages stay hidden in PostgreSQL.

The local abuse filter always runs. Chat uses `CHAT_LLM_KEY` or the shared
Google key. It does not inherit `MATCH_LLM_KEY` or `MATCH_LLM_MODEL`. Without
a key or model override, development uses only the local filter and production
rejects publication. Set `CHAT_LLM_KEY` to a separate project key for an independent quota.

Approved messages are broadcast over the chat WebSocket stream without account
IDs or moderation reasons.

## AI commentary, Ask, and summaries

AI calls use the Vercel AI SDK with Google Gemini in
`packages/services/ai/provider.ts`. Keys are server-only. Calls run with
`maxRetries: 0` and a 7-second abort timeout. The live feed never waits for AI.

- **Commentary**: the delivery transaction reserves a pending commentary row.
  The commentary worker generates one line from the delivery data only, plus
  translations for supported languages. Validation checks the exact outcome,
  player names, allowed vocabulary and digits. Invalid or unavailable output
  falls back to deterministic template wording. While a line is pending, the
  read path derives a template line from the ball.
- **Ask the match**: reads one repeatable-read snapshot of the match, innings
  and current-cycle deliveries. Supported questions are calculated locally from
  stored rows. Missing or unsupported facts return a refusal without calling a
  provider. When a model is used, the server accepts only exact combinations of
  verified fact phrases. A restart during generation returns HTTP 409.
- **Innings summaries**: a completed innings reserves a pending summary row.
  The worker writes the summary and three highlights derived from the stored
  deliveries. The read endpoint generates a missing summary before returning.
- **Chat moderation**: the message is sent after local filtering. Provider
  errors and invalid verdicts fail closed and never approve a message.

Model settings:

| Setting | Purpose |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Shared Google AI Studio key (also accepts `GEMINI_API_KEY`) |
| `MATCH_LLM_KEY` / `MATCH_LLM_MODEL` | Optional overrides for commentary, Ask and summaries |
| `COMMENTARY_LLM_KEY` / `COMMENTARY_LLM_MODEL` | Optional commentary-only key and model override |
| `ASK_LLM_KEY` / `ASK_LLM_MODEL` | Optional Ask and summary key and model override |
| `CHAT_LLM_KEY` / `CHAT_LLM_MODEL` | Chat moderation key and model. Default model when configured: `gemini-3.1-flash-lite` |
| `COMMENTARY_MIN_INTERVAL_MS` | Minimum spacing between commentary model calls. Default: `600000` (10 minutes), minimum 3 minutes for refreshes |
| `AI_DEBUG` | Set to `true` to log AI requests and fallbacks. Keep off in production |

Commentary, Ask, summaries and moderation default to `gemini-3.1-flash-lite`. Legacy 2.5 Flash and Flash Lite pins resolve to the new default.

Run a worker with `WORKER_ROLE=commentary` or `all`. The worker fills pending rows in batches of 200 using reviewed, Gemini-written English calls keyed by the recorded outcome. It validates the final player names and score. The API marks reuse as `cached:<model>`. Other languages use localized templates until verified translations are available. Unsupported outcomes use an explicit template. A separate task requests fresh multilingual calls for recent deliveries, prioritizing uncovered outcomes. The default interval allows up to 144 refresh requests daily across workers. Ask, chat and innings summaries also consume quota. A provider failure leaves the existing line available.

### Optional Langfuse tracing

Set both `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` (plus
`LANGFUSE_BASE_URL` for the host and optional `LANGFUSE_TRACING_ENVIRONMENT`).
Tracing is off when either key is missing. Each AI call gets one trace with
model, usage and feature metadata. Quality scores are attached:

- `grounding_valid`: `1` for accepted commentary, Ask, or summary wording; `0`
  for fallback or provider failure.
- `moderation_valid`: `1` for a valid `BLOCK` or `ALLOW` verdict; `0` for a
  provider error or invalid verdict.

## Push notifications

Fans can follow matches from the match centre bell menu and receive browser
push alerts for wickets on HTTPS or localhost. Clicking a notification opens
the match.

Generate VAPID keys once:

```sh
pnpm --filter @repo/worker exec web-push generate-vapid-keys
```

Set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and a monitored
`VAPID_SUBJECT=mailto:...` in the root `.env`, run `bash setup.sh`, and restart.
Only the public key is needed by the API. The private key is worker-only. Start
a `WORKER_ROLE=push` worker, or use the development `all` worker.

Wickets enqueue one push job in the delivery transaction. Workers lease pages of
25 devices, retire 404/410 subscriptions, retry temporary failures for up to two
minutes, and share a notification tag across retries. A test provider supports
the worker test:

```sh
cd apps/worker
node --env-file=../../.env --import tsx --test test/wicket-push.test.ts
```

## PWA and offline scorecard

The web app includes `/manifest.webmanifest`, `/sw.js`, app icons and an offline
page. The home spotlight and visited match pages save up to 12 public
scorecards in IndexedDB on the same device and origin. Each snapshot includes
the match's current cycle and sequence, innings, and available delivery and
player figures. Chat, account data and authentication tokens are not saved.

To test, open a match on HTTPS or localhost and wait for **Saved offline** on the
Scorecard tab. Disconnect, close the tab, and reopen the match URL or the PWA.
The home screen lists saved matches. An open match resumes its WebSocket from
the in-memory cursor when connectivity returns. A cold start reloads the current
cycle over HTTP before resuming. **Check latest score** returns from a saved copy
to the live page. Clearing site data or browser storage eviction removes local
copies.

## Database and external data

This branch checks in only the auth baseline migration under
`packages/database/drizzle/`. Generate the full schema migration with:

```sh
pnpm --filter @repo/database db:generate
```

Review the generated SQL, then apply it with
`pnpm --filter @repo/database db:migrate`. Follow the
[database release checklist](packages/database/README.md) for deployment,
seeding and local demo resets. Never regenerate from the auth baseline against a
database that already has cricket tables.

### SportMonks, CricLive, and Cricsheet

These imports are optional and disabled by default. Configure their credentials
in the root `.env`, run `bash setup.sh`, and restart the API and worker.

- **SportMonks**: set `SPORTMONKS_API_TOKEN` and `SPORTMONKS_ENABLED=true`. The
  `sportmonks` worker reconciles the last 30 days and next seven days every ten
  minutes with a Redis lease across replicas. Admin users can import a date
  range from the dashboard or call `POST /api/matches/sportmonks/sync`. The
  importer uses IDs like `sm-<fixture id>`, stores metadata and innings totals,
  and enforces local quota safeguards. It does not import ball-by-ball
  deliveries, player scorecards or commentary. Imported score updates publish
  full `score` snapshots through Redis; only delivery-based matches support
  sequenced over predictions and ball replay.
- **CricLive**: set `CRICLIVE_ENABLED=true` and `CRICLIVE_API_KEY`. Requests are
  capped by the PostgreSQL `api_quota_usage` table (`CRICLIVE_DAILY_LIMIT`,
  default 100/day).
- **Cricsheet**: set `CRICSHEET_ENABLED=true`. The `cricsheet` worker imports
  historical archives for series and player statistics.

## Crowd pulse and prediction performance

Signed-in fans can pick one mood per match (excited, nervous, frustrated or
disappointed); a new pick replaces the old one. The public crowd pulse combines
current reactions with recent visible chat messages, classifies clear mood
words, and rounds mood percentages so they add to 100. Admins can add sample
data at `POST /api/matches/demo/crowd/seed` or from the admin dashboard.

The performance card shows rank, accuracy, current and best exact-pick streaks,
phase counts and five badges. Match Champion requires a completed match and rank
one. See `packages/services/prediction/gamification.ts` for thresholds.

## Configuration reference

| Setting | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | none | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | none | Better Auth secret, at least 16 characters |
| `BETTER_AUTH_URL` | `http://localhost:8000` | Public auth origin |
| `AUTH_TRUSTED_ORIGINS` | none | Comma-separated browser origins allowed for auth |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Redis URL for gateways and publishers |
| `REDIS_NAMESPACE` | `krikbuzz` | Shared Redis channel prefix |
| `PORT` | `8000` | API HTTP port |
| `BASE_URL` | `http://localhost:8000` | Public API origin used in docs and responses |
| `REALTIME_PORT` | `8001` | Gateway listener for `/ws`, `/health`, `/ready` |
| `REALTIME_ORIGIN` | `http://127.0.0.1:8001` | API upstream for WebSocket upgrades |
| `REALTIME_MAX_CONNECTIONS` | `10000` | Pending and active sockets per API or gateway process |
| `REALTIME_JOINS_PER_SECOND` | `250` | Upgrade tokens per second per process, with one-second burst |
| `REALTIME_READS_PER_SECOND` | `128` | Shared match/replay read rate per gateway process |
| `WORKER_ROLE` | `publisher` (built) / `all` (dev) | Worker role selection |
| `NODE_ENV` | `development` | Runtime mode (`development`, `test`, `prod`/`production` in auth/services) |
| `LOGGER_LEVEL` | package default | Log level |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API origin for the web app |
| `NEXT_PUBLIC_WS_URL` | same-origin `/ws` | Public WebSocket endpoint for the web app |
| `API_URL` | `http://localhost:8000` | Next.js server rewrite target for `/api/trpc/*` |
| `LANGFUSE_*` | off | Optional Langfuse tracing keys, host and environment |
| `SPORTMONKS_*`, `CRICLIVE_*`, `CRICSHEET_*` | off | Optional external data imports |
| `VAPID_*` | none | Web Push keys and subject |

## Testing and CI

From the repository root, with a development database role that can create
schemas:

```sh
pnpm check-types
pnpm lint
pnpm test
pnpm --filter @repo/database db:generate
pnpm --filter @repo/api exec tsc -p test/tsconfig.json
pnpm --filter @repo/api test:feed
pnpm test:realtime
```

- `pnpm test` runs the unit tests for services, web helpers, worker helpers and
  the gateway.
- `test:feed` applies migrations in a random schema, starts the API on loopback,
  and tests auth, roles, deliveries, scoreboards, replay, predictions, chat,
  moderation, commentary, Ask and admin restrictions.
- `test:realtime` builds the API, gateway and worker, tests gateway budgets, and
  runs 50 WebSocket clients across two gateways. It verifies latency, replay,
  match isolation, commentary leases, outbox recovery, chat delivery and
  publisher recovery. It needs generated migrations, PostgreSQL and Redis.

PostgreSQL advisory locks are database-wide. Use a separate test database when
another simulator is running. See [ARCHITECTURE.md](ARCHITECTURE.md) for limits,
reconnect behavior and scaling.

The GitHub Actions workflow in [`.github/workflows/ci.yml`](.github/workflows/ci.yml)
runs on pushes to `main` and pull requests. It uses `postgres:15` and
`redis:7-alpine` service containers, Node 22 and `pnpm install --frozen-lockfile`,
then runs `check-types`, `lint`, unit tests, `test:feed` and `test:realtime`.

## Project layout

| Path | Purpose |
| --- | --- |
| `apps/api` | Express API, Better Auth routes, tRPC/OpenAPI adapter, WebSocket upgrade forwarding |
| `apps/realtime` | `@repo/gateway` WebSocket fan-out and replay service |
| `apps/worker` | Simulator, publisher, commentary, push and import workers |
| `apps/web` | Next.js PWA for fans and admins |
| `packages/database` | Drizzle schema, migrations, seed and PostgreSQL client |
| `packages/services` | Domain logic for matches, balls, predictions, chat, AI, imports, crowd and push |
| `packages/realtime` | Shared event schemas and admission limits |
| `packages/redis` | Redis connection helper and namespace |
| `packages/queue` | Outbox broadcast claiming and dispatch |
| `packages/trpc` | Routers, procedures, auth middleware and OpenAPI schemas |
