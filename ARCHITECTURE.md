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
