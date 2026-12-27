# Krikbuzz Live

**What I built** — [Krikbuzz Live](https://krikbuzz.jdchoudhary.com/matches/demo) lets cricket fans follow every ball, predict the next over, compete on the leaderboard, chat and ask questions about the match.<br>
**How it works** — A Next.js PWA connects to Express and tRPC, PostgreSQL stores every delivery for replay, and Redis and WebSockets distribute updates while background workers run the demo and generate Gemini commentary.<br>
**What I’d do next** — I’d trace each ball from database commit to screen, bring delivery below one second for 50 concurrent fans and keep the demo bowling at least once every three seconds.

[Setup](#quick-start) · [Environment](#environment-setup) · [Test logins](#test-logins) · [Feature status](#feature-status) · [AI usage log](#ai-usage-log) · [Tests](#testing-and-ci)

- [Architecture and internals](ARCHITECTURE.md)
- [Database release checklist](packages/database/README.md)
- [CI workflow](.github/workflows/ci.yml)

## Quick start

### Requirements

- Node.js 22 or later. The integration tests use the global `WebSocket` API.
- `pnpm` 12.30.1, as declared by `packageManager` in `package.json`.
- PostgreSQL 15 and Redis 7. `docker-compose.yml` provides both for local use.
- A disposable PostgreSQL database for tests. The tests create and drop schemas.

### Environment setup

Run these commands from the repository root in Bash (Git Bash or WSL on Windows).

```sh
pnpm install --frozen-lockfile
bash setup.sh
# Generate a local secret and copy the output into BETTER_AUTH_SECRET in .env
openssl rand -hex 32
```

The first run creates `.env` from [`.env.example`](.env.example) if needed.
Edit the root `.env`, then rerun `bash setup.sh` to sync the workspace files.
Keep secrets out of Git. Restart running services after changing their settings.

| Goal | Settings |
| --- | --- |
| Run the local demo | Replace `BETTER_AUTH_SECRET`. The sample database, Redis, auth and WebSocket URLs match Docker Compose and the local app ports. Keep `WORKER_ROLE=all`. |
| Enable Gemini | Set `GOOGLE_GENERATIVE_AI_API_KEY` for commentary, Ask, summaries and moderation. Leave model overrides blank to use the defaults. |
| Enable wicket alerts | Configure [VAPID keys](#push-notifications) and allow browser notifications. |
| Import real fixtures | Configure one of the [optional data sources](#sportmonks-and-cricsheet). The simulator works without a sports API key. |

### Database and services

For a **new local database**, start PostgreSQL and Redis, then generate and review
the missing cricket migration before applying it. For an existing database,
follow the [release checklist](packages/database/README.md) first.

```sh
bash setup.sh
docker compose up -d postgresdb redis
docker compose exec postgresdb pg_isready -U postgres -d dev
docker compose exec redis redis-cli ping
pnpm --filter @repo/database db:generate
# Review the generated SQL before continuing.
pnpm --filter @repo/database db:migrate
```

The simulator creates `demo` automatically. To start with sample scores and
predictions instead, run `pnpm --filter @repo/database db:seed` on an empty
local database before starting the worker.

Run each command in a separate terminal.

```sh
pnpm --filter @repo/api dev        # API      http://localhost:8000
pnpm --filter @repo/gateway dev    # Gateway  ws://localhost:8001
pnpm --filter @repo/worker dev     # Worker roles; dev defaults to all
pnpm --filter web dev              # Web      http://localhost:3000
```

Admins can open `/docs` with their Better Auth session or fetch `/openapi.json` with an admin bearer token. The combined reference includes Krikbuzz endpoints, `/api/auth/signup`, `/api/auth/login`, and native Better Auth and admin operations. The Better Auth aliases `/api/auth/reference` and `/api/auth/open-api/generate-schema` use the same gate. Anonymous requests receive 401 and fans receive 403. Access to the actual API endpoints is unchanged.


The development worker defaults to `all`. The built worker defaults to
`publisher`. Set `WORKER_ROLE` to `simulator`, `publisher`, `commentary`,
`push`, `sportmonks`, `cricsheet`, or `all` to choose roles.
Only the reserved `demo` match is advanced automatically by the simulator.

### Verify the demo

Open [India vs Australia](http://localhost:3000/matches/demo). Check the API
and repeat the scoreboard request after a few seconds. During play, `currentSeq`
should increase even when the score stays unchanged.

```sh
curl -fsS http://localhost:8000/api/health
curl -fsS http://localhost:8000/api/matches/demo/scoreboard
```

## Test logins

### Hosted demo

[Sign in](https://krikbuzz.jdchoudhary.com/login), then open the [live match](https://krikbuzz.jdchoudhary.com/matches/demo).

| Account | Email | Password |
| --- | --- | --- |
| Shared fan | `krikbuzz.fan@example.test` | `FanDemo@123` |
| Admin walkthrough | `krikbuzz.admin@example.test` | `AdminDemo@123` |

The shared fan may already have a prediction for the next over. Use a separate account to make your own picks.
The admin account has access to the [dashboard](https://krikbuzz.jdchoudhary.com/admin), simulation controls and data imports. Keep the shared fan account unprivileged.

### Local development

The local seed creates no passwords. Create these example accounts yourself.

| Role | Example email | Password | What to try |
| --- | --- | --- | --- |
| Fan | `fan1@example.test` | Choose at signup | Predict an over, vote and chat |
| Second fan | `fan2@example.test` | Choose at signup | Use a private window to compare live updates and rankings |
| Admin | `admin@example.test` | Choose at signup | Open the dashboard, simulate a ball and inspect API docs |

1. [Sign up](http://localhost:3000/signup) once for each account. All accounts start as fans.
2. To enable the example admin locally, run the command below against the development database. Check that it returns exactly the intended account.
3. [Sign in](http://localhost:3000/login) again as that admin. Open the [dashboard](http://localhost:3000/admin) and [API reference](http://localhost:8000/docs). A fan should receive HTTP 403 from the reference.

```sh
docker compose exec postgresdb psql -U postgres -d dev \
  -c "UPDATE \"user\" SET role = 'admin' WHERE email = 'admin@example.test' RETURNING email, role;"
```

## Feature status

These results describe local development checks. Public deployment performance still needs verification.

| Requirement | Status | Evidence or limitation |
| --- | --- | --- |
| M1 · Auth and roles | Verified locally | Signup, login, bearer and cookie sessions, admin-only simulation and docs |
| M2 · Live feed | Partial contract match | Legal balls, wickets and run rate tested. HTTP replay returns up to 5,000 balls per page. Continue with `nextSince`. |
| M3 · Realtime | Verified locally | 50 clients received six replayed balls and six live balls each. All 300 live messages arrived in sequence within 103 ms in the last run. |
| M4 · Predictions | Verified locally | Over locking, duplicate prevention, scoring and leaderboard tests |
| M5 · Chat | Verified locally | Moderation, abuse rejection and five attempts per ten seconds. Production needs a working moderation provider. |
| M6 · Commentary and Ask | Partial | Reviewed Gemini lines are reused for equivalent deliveries. Fresh generation is quota-limited. Ask uses recorded match facts. |
| M7 · Mobile experience | Implemented | Layout checked at 320, 375, 768 and 1280 px. A full accessibility audit is pending. |
| G1 · Two Redis gateways | Verification pending | The integration suite timed out waiting for an invalid cursor connection to close. |
| G2 · Innings summaries | Implemented | Three highlights per innings. Template fallback is possible. |
| Bonus · Offline scorecard | Verified locally | A saved match reopened in offline Chrome. |
| Bonus · Wicket push | Partially verified | Worker test passed. Device delivery still needs confirmation. |
| Bonus · Voice Ask | Planned | Text input only |

## AI usage log

| Use | Tool | How the output is checked |
| --- | --- | --- |
| Development | OpenAI Codex | Assisted with implementation, UI iterations, debugging, tests and documentation. Checks included API tests, browser walkthroughs and a 50-client WebSocket run. |
| Commentary | Gemini via Vercel AI SDK | Generated [reviewed example calls](packages/services/ai/gemini-calls.ts) from anonymous outcomes. The worker checks player names and delivery results before reuse. |
| Ask the match | Gemini and server-side calculations | The server computes statistics from stored deliveries and accepts only verified answer phrases. Unsupported questions receive a refusal. |
| Fan chat | Local filter and Gemini | Only an explicit approval passes model moderation. Failed provider calls keep messages hidden. |
| Innings summaries | Gemini and stored innings facts | The worker builds three highlights from recorded deliveries and can fall back to templates. |

For a runtime check, inspect the `model` field at
[demo commentary](http://localhost:8000/api/matches/demo/commentary).
`cached:<model>` means reused AI wording, a bare model name identifies a fresh
generation, and `template` means deterministic text. See [AI configuration](#ai-commentary-ask-and-summaries)
and [optional tracing](#optional-langfuse-tracing) for diagnostics.

## API contract

REST endpoints use `/api`. Express and Better Auth handle authentication, and the tRPC OpenAPI adapter serves match operations.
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

### SportMonks and Cricsheet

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
| `REALTIME_HOST` | All interfaces | Set to `127.0.0.1` when hosting the gateway alongside the API on Render. |
| `REALTIME_ORIGIN` | `http://127.0.0.1:8001` | API upstream for WebSocket upgrades |
| `REALTIME_MAX_CONNECTIONS` | `10000` | Pending and active sockets per API or gateway process |
| `REALTIME_JOINS_PER_SECOND` | `250` | Upgrade tokens per second per process, with one-second burst |
| `REALTIME_READS_PER_SECOND` | `128` | Shared match/replay read rate per gateway process |
| `WORKER_ROLE` | `publisher` (built) / `all` (dev) | Worker role selection |
| `NODE_ENV` | `development` | Use `production` on Render. Other supported values are `development` and `test`. |
| `LOGGER_LEVEL` | package default | Log level |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | API origin for the web app |
| `NEXT_PUBLIC_WS_URL` | same-origin `/ws` | Public WebSocket endpoint for the web app |
| `API_URL` | `http://localhost:8000` | Next.js server rewrite target for `/api/trpc/*` |
| `LANGFUSE_*` | off | Optional Langfuse tracing keys, host and environment |
| `SPORTMONKS_*`, `CRICSHEET_*` | off | Optional external data imports |
| `VAPID_*` | none | Web Push keys and subject |

## Testing and CI

### Render health checks

In GitHub, open **Settings → Secrets and variables → Actions → Variables** and
add the repository variable `API_HEALTH_URL` with the full public URL, for
example `https://YOUR-SERVICE.onrender.com/api/health`. The workflow passes it
to the runner as an environment variable. Render and local `.env` values are
not automatically available to GitHub Actions.

Use **Actions → API health → Run workflow** to test it. Scheduled runs skip
when the variable is empty. Each five-minute run checks immediately and again
150 seconds later. Both checks require HTTP 200 and JSON with `status: "ok"`.
Delayed schedules can leave gaps, and waiting consumes runner time.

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

## Winner poll and match metadata

Before deploying the API, generate, inspect and apply the migration for `match_win_votes` from `packages/database/models/win-vote.ts`. The unique index limits each fan to one vote per match and demo cycle. Switching teams replaces the existing vote. Public totals refresh every 15 seconds. Previous browser-only picks do not count toward shared totals. If you tested the earlier `winner_votes` table locally, migrate those rows separately before switching to the new table.

Set `SITE_URL` in the web server environment to the public web origin for canonical and Open Graph URLs. The demo uses WebPage structured data and real fixtures use SportsEvent.
