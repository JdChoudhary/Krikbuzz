# Krikbuzz Live match feed

The [match API](ARCHITECTURE.md) serves scoreboards and ordered delivery history.
For local setup, install dependencies with `pnpm install --frozen-lockfile`. Set
`DATABASE_URL` to a disposable PostgreSQL database, `BETTER_AUTH_SECRET` to a
random secret and `BETTER_AUTH_URL` to your local auth origin in the root `.env`.

Before running the API, follow the [database release checklist](packages/database/README.md).
The checked-in migration history alone contains only auth tables.

For replay pagination and reset recovery, see [Resuming HTTP replay](ARCHITECTURE.md#resuming-http-replay). Save the sequence and delivery UUID together so a reconnect can detect a local demo reset.

## Live WebSocket feed

Use Node.js 22 or later for the integration test. Start PostgreSQL and Redis
with `docker compose up -d postgresdb redis`. Use the same database, Redis URL
and namespace for the API, gateway and worker. Generate, review and apply the
cricket migrations per the [release checklist](packages/database/README.md)
before starting the worker. If using fixtures, seed before the first worker run.

For the always-live demo, set `WORKER_ROLE=all` in the root `.env` before
starting the worker. Both `all` and `simulator` can immediately create, advance
or restart `demo` without an admin request. For delivery only, leave the role
unset or select `publisher`. Stopping simulation preserves committed balls.

Run these commands from the root in separate terminals. Each development
script reads the root `.env`.

```sh
pnpm --filter @repo/api dev
pnpm --filter @repo/gateway dev
pnpm --filter @repo/worker dev
```

| Setting | Default | Purpose |
| --- | --- | --- |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Redis connection for gateways and publishers |
| `REDIS_NAMESPACE` | `krikbuzz` | Shared channel prefix, distinct per environment |
| `REALTIME_PORT` | `8001` | Gateway listener with `/ws`, `/health` and `/ready` |
| `REALTIME_ORIGIN` | `http://127.0.0.1:8001` | API upstream for WebSocket upgrades |
| `REALTIME_MAX_CONNECTIONS` | `10000` | Pending and active sockets per API or gateway process |
| `REALTIME_JOINS_PER_SECOND` | `250` | Upgrade tokens per second per API or gateway process, with a one-second burst |
| `REALTIME_READS_PER_SECOND` | `128` | Combined match lookups, live verification and replay queries per gateway per second |
| `WORKER_ROLE` | `publisher` | Run `publisher`, `simulator`, `commentary`, or all three (`all`) |

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:08a6832c7eca210a26e733a208f91f657852fd5815f5a711f7bacb228cfcc151 -->

Connect to `ws://localhost:8000/ws?matchId=demo&since=0`. Each message is a JSON
delivery with `type: "ball"`, `matchId` and an increasing integer `seq`.
Persist the sequence only after applying the delivery. On reconnect, pass
the last applied sequence as `since` to receive missed balls before live ones.
Use the [HTTP replay API](ARCHITECTURE.md#resuming-http-replay) to bootstrap
a large history or recover after a local fixture reset. URL-encode the match ID
in both the HTTP path and WebSocket query. URL parsers normalize the path
segments `.` and `..`, even when the dots are percent-encoded. For these IDs,
use the native tRPC `matches.getBalls` query on the `/trpc` endpoint and pass
the literal ID as `matchId`. Both IDs also work in the WebSocket query.

Retry with backoff and jitter after an upgrade returns HTTP 429 or a socket
closes with code 1013. The standard `WebSocket` API does not expose the
handshake status. With that API, also back off and retry when the handshake
fails before the socket opens (for example, an error followed by close code
1006). Use the last applied sequence as `since` on each retry.

<!-- /coderabbit-ai-generated:v1 -->

Encode the raw match ID once in the HTTP path and WebSocket query. HTTP
scoreboard and replay now decode path segments once. Clients that previously
sent literal escapes must encode the percent sign. For example, the ID
`cup%20final` needs `cup%2520final`, while `cup%20final` in the URL selects
`cup final`. Malformed escapes can return HTTP 400.

For scoreboard reads of dot-only IDs, use native tRPC `matches.getScoreboard`
with the literal `matchId`.

Run `pnpm test:realtime` with local Redis and a disposable PostgreSQL database
after generating migrations. The command builds the services, uses a temporary
schema and channel namespace, and tests 50 sockets across two gateways. It
also checks replica timing, replay, match isolation and publisher recovery.
PostgreSQL advisory locks are database-wide, so use a separate test database
when another simulator is running.

## Commentary and Ask the match

Start the API, worker and web app, then open
[demo commentary](http://localhost:3000/matches/demo/commentary).
Use `WORKER_ROLE=all` for the live demo or run `WORKER_ROLE=commentary` as a
separate worker alongside the publisher and simulator. The page refreshes
the latest 30 deliveries every two seconds.

- `GET /api/matches/{matchId}/commentary` returns the latest 50 lines in
  sequence order. With `?since=0&limit=100` it returns the first 100 lines.
  Continue from the last returned sequence. The limit is 1–200. Fetch the
  latest page again to see completed lines for previously pending deliveries.
- `POST /api/matches/{matchId}/ask` accepts `{"question":"Who is the top scorer?"}`
  and returns `{"answer":"..."}`. Try “What is the current run rate?” or
  “How many runs in over 3?”. Questions use the current demo cycle and
  count overs from one. Unsupported questions receive a refusal. A restart
  during generation returns HTTP 409. Questions and answers are stored.

For model-assisted wording, set all three server-only variables on the API
and commentary worker. Keep these separate from chat moderation settings.

| Setting | Purpose |
| --- | --- |
| `MATCH_LLM_URL` | Full HTTPS OpenAI-compatible chat completions endpoint |
| `MATCH_LLM_MODEL` | Model identifier |
| `MATCH_LLM_KEY` | Provider bearer credential |

The model receives delivery phrases for commentary or a supported question
and verified answer phrases for Q&A. Without configuration, on provider timeout,
or if wording fails validation, the app renders the facts directly.
The API and worker use the existing cricket tables. No new migration is needed.

## Fan chat

Run the API, gateway, publisher and web app, then open
[demo chat](http://localhost:3000/matches/demo/chat). Anyone can read the
thread. Sign in to post. Chat follows the match ID across demo cycles.

- `GET /api/matches/{matchId}/chat` returns recent approved messages in
  chronological order. The default limit is 50 and the maximum is 200.
- `POST /api/matches/{matchId}/chat` accepts a bearer token and
  `{"text":"What a catch!"}`. Messages must contain 1–500 characters after
  trimming. Each fan gets five attempts per match in a rolling ten seconds.
  Blocked attempts count. Expect HTTP 422 for abuse, 429 for excess attempts
  and 503 when the moderation service cannot return a valid decision.
- Set `NEXT_PUBLIC_WS_URL` to the public WebSocket endpoint including
  `/ws` if it differs from the API origin. Local development uses port 8000.

Configure these server-only settings together for LLM moderation. The API
sends the trimmed message to the configured provider without account details.
Use an OpenAI-compatible chat completions endpoint and a model that supports
short, plain-text responses. Keep credentials out of public variables.

| Setting | Purpose |
| --- | --- |
| `CHAT_LLM_URL` | Full HTTPS chat completions endpoint |
| `CHAT_LLM_MODEL` | Model identifier |
| `CHAT_LLM_KEY` | Provider bearer credential |

With all three unset, development and tests use only the local abuse filter.
In `NODE_ENV=prod`, unconfigured moderation prevents publication. A configured
provider timeout or invalid response never falls back to automatic approval.

## Predictions and leaderboard

With the demo running, start `pnpm --filter web dev` and open
[demo predictions](http://localhost:3000/matches/demo/predictions).
Anyone can view standings. Sign in to pick a bucket for the next unstarted
over. The page refreshes every 2.5 seconds while visible.

- `POST /api/matches/{matchId}/predictions` accepts a bearer token and JSON
  such as `{"innings":1,"over":1,"bucket":"6-10"}`. Innings start at 1 and
  overs at 0, so this example predicts the second over. Valid buckets are
  `0-5`, `6-10` and `11+`. The three required fields target the current
  match. To pin a pick to a displayed window, send its `cycleStart` and
  `inningsId` from `predictions.window`. Omit the ID if no innings exists yet.
  A local seed reset can reuse a cycle number, so seed-owned fixtures reject
  cycle-only requests. Refresh the window after a conflict (HTTP 409).
- `GET /api/matches/{matchId}/leaderboard` returns the current cycle's ranked
  fans. Each `entryId` identifies one standings row for this match cycle.
  The optional `limit` defaults to 50 and accepts 1 through 200.

## Match feed tests

From the repository root, generate and review the cricket SQL if missing.
Run the integration tests with a development database role that can create schemas.

```sh
pnpm --filter @repo/database db:generate
pnpm --filter @repo/api exec tsc -p test/tsconfig.json
pnpm --filter @repo/api test:feed
```

The suite applies the local migrations in a randomly named schema, starts the API
on loopback for bearer-authenticated requests and drops the test schema on exit.
Only the reserved `demo` match accepts admin simulation requests.

# Turborepo starter

This Turborepo starter is maintained by the Turborepo core team.

## Using this example

Run the following command:

```sh
npx create-turbo@latest
```

## What's inside?

This Turborepo includes the following packages/apps:

### Apps and Packages

- `docs`: a [Next.js](https://nextjs.org/) app
- `web`: another [Next.js](https://nextjs.org/) app
- `@repo/ui`: a stub React component library shared by both `web` and `docs` applications
- `@repo/eslint-config`: `eslint` configurations (includes `eslint-config-next` and `eslint-config-prettier`)
- `@repo/typescript-config`: `tsconfig.json`s used throughout the monorepo

Each package/app is 100% [TypeScript](https://www.typescriptlang.org/).

### Utilities

This Turborepo has some additional tools already setup for you:

- [TypeScript](https://www.typescriptlang.org/) for static type checking
- [ESLint](https://eslint.org/) for code linting
- [Prettier](https://prettier.io) for code formatting

### Build

To build all apps and packages, run the following command:

```
cd my-turborepo

# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo build

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo build
yarn dlx turbo build
pnpm exec turbo build
```

You can build a specific package by using a [filter](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters):

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo build --filter=docs

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo build --filter=docs
yarn exec turbo build --filter=docs
pnpm exec turbo build --filter=docs
```

### Develop

To develop all apps and packages, run the following command:

```
cd my-turborepo

# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo dev

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo dev
yarn exec turbo dev
pnpm exec turbo dev
```

You can develop a specific package by using a [filter](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters):

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo dev --filter=web

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo dev --filter=web
yarn exec turbo dev --filter=web
pnpm exec turbo dev --filter=web
```

### Remote Caching

> [!TIP]
> Vercel Remote Cache is free for all plans. Get started today at [vercel.com](https://vercel.com/signup?/signup?utm_source=remote-cache-sdk&utm_campaign=free_remote_cache).

Turborepo can use a technique known as [Remote Caching](https://turborepo.com/docs/core-concepts/remote-caching) to share cache artifacts across machines, enabling you to share build caches with your team and CI/CD pipelines.

By default, Turborepo will cache locally. To enable Remote Caching you will need an account with Vercel. If you don't have an account you can [create one](https://vercel.com/signup?utm_source=turborepo-examples), then enter the following commands:

```
cd my-turborepo

# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo login

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo login
yarn exec turbo login
pnpm exec turbo login
```

This will authenticate the Turborepo CLI with your [Vercel account](https://vercel.com/docs/concepts/personal-accounts/overview).

Next, you can link your Turborepo to your Remote Cache by running the following command from the root of your Turborepo:

```
# With [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation) installed (recommended)
turbo link

# Without [global `turbo`](https://turborepo.com/docs/getting-started/installation#global-installation), use your package manager
npx turbo link
yarn exec turbo link
pnpm exec turbo link
```

## Useful Links

Learn more about the power of Turborepo:

- [Tasks](https://turborepo.com/docs/crafting-your-repository/running-tasks)
- [Caching](https://turborepo.com/docs/crafting-your-repository/caching)
- [Remote Caching](https://turborepo.com/docs/core-concepts/remote-caching)
- [Filtering](https://turborepo.com/docs/crafting-your-repository/running-tasks#using-filters)
- [Configuration Options](https://turborepo.com/docs/reference/configuration)
- [CLI Usage](https://turborepo.com/docs/reference/command-line-reference)
