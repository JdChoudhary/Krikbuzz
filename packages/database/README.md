# Cricket database release checklist

**Block deployment of cricket consumers until the migration has been generated, reviewed, applied and verified.** This branch excludes generated cricket migrations from `drizzle/`. A successful `db:migrate` alone can leave only the auth tables installed.

Run the following from the repository root after installing dependencies. Set `DATABASE_URL` in the root environment. Use a disposable PostgreSQL database for rehearsal.

1. Start with the migration history and snapshots from the last deployed release. For the first cricket release the baseline is the auth migration. Generate once with `pnpm --filter @repo/database db:generate`.
2. Review the generated SQL. Check that it creates the cricket tables on the first release, enforces delivery legality and ownership, and restricts deletion of matches with pending outbox rows. Resolve existing inconsistent rows before upgrading. Retain the reviewed SQL and snapshots together as a release artifact. Use the same history for each target. Never regenerate from the auth baseline against a database that already has cricket tables.
3. Apply the artifact to an empty database with `pnpm --filter @repo/database db:migrate`. Run `pnpm --filter @repo/database db:seed` twice there. Verify the following query returns one row with 12 deliveries, 7 predictions and 12 commentary rows after both runs.

```sql
SELECT (SELECT count(*) FROM balls WHERE match_id = 'demo') AS deliveries,
       (SELECT count(*) FROM predictions WHERE match_id = 'demo') AS predictions,
       (SELECT count(*) FROM ball_commentary WHERE match_id = 'demo') AS commentary;
```

4. Apply the same artifact to the target with `pnpm --filter @repo/database db:migrate`. Verify the tables below resolve in the application schema and the migration history matches the reviewed release before starting consumers. Do not seed production.

```sql
SELECT 'matches'::regclass, 'innings'::regclass, 'balls'::regclass,
       'predictions'::regclass, 'match_user_stats'::regclass, 'chat_messages'::regclass,
       'match_reactions'::regclass, 'match_win_votes'::regclass, 'ball_commentary'::regclass, 'innings_summaries'::regclass,
       'ask_queries'::regclass, 'push_subscriptions'::regclass, 'outbox_events'::regclass;
```

## Local demo resets

Seed before starting the simulator. For a local reset, follow these steps in order.

1. Pause producers and stop accepting new simulation requests on every API instance.
2. Wait for all in-flight simulation requests to finish, including requests still authenticating. Let publishers drain pending events.
3. Run the seed and wait for it to commit before resuming requests and producers.

The advisory lock protects overlapping database transactions. A request still authenticating holds no lock and could otherwise score against the replacement because both instances use the same demo ID. The seed refuses to proceed on a lock conflict, an incompatible fan ID/email or pending work.

Only a match created by this seed with `seed_owned = true` can be replaced. Existing unmarked matches, including legacy demos and simulator-created matches, are protected. Use an empty local database for fixtures if the demo ID is already occupied. A successful reset replaces all seed-owned demo history.
