# Match feed

Express mounts the tRPC OpenAPI adapter under `/api`. The matches router delegates
to services in `packages/services`. Public reads and the admin mutation use the same
procedures through both transports.

- `GET /api/matches` lists recent matches.
- `GET /api/matches/{matchId}/scoreboard` reads the match and its current cycle's
  innings in one SQL statement. The returned `currentSeq` belongs to that snapshot.
- `GET /api/matches/{matchId}/balls?since=N` returns all deliveries with `seq > N`
  in ascending order unless an explicit limit is supplied.
- `POST /api/matches/{matchId}/simulate` requires an admin session. Each request
  advances one delivery. The first request for `demo` can create the match.

The simulator locks the match row before choosing batters. It appends the delivery,
advances the per-match sequence and updates innings totals in the same transaction
as any innings change. Wides and no-balls advance the sequence without advancing
the legal ball count. A new demo cycle starts after the last completed sequence.
Replay crosses cycle boundaries while the scoreboard shows only the latest cycle.
