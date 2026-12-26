# Database foundation

The API requires `DATABASE_URL` to be a PostgreSQL connection URL. Use a development database and keep the URL in the ignored root `.env` file or local environment. The API's `dev` and `start` scripts load the root `.env` when present; variables already supplied by the process take precedence. The API creates one client, probes the database for readiness, and disconnects on shutdown.

For migrations, set `DATABASE_URL` in the shell to the target branch's direct (unpooled) connection URL, then run `pnpm --filter @mindflow/database prisma:migrate:deploy`. The migration script does not load the root `.env` automatically. The initial migration is `prisma/migrations/20261219000000_auth_foundation/migration.sql`. Its generated email column, account check and partial refresh-token index use PostgreSQL SQL in addition to the Prisma schema. Review future schema changes against these database-managed objects.

To run the PostgreSQL integration test, set `TEST_DATABASE_URL` to an already migrated disposable development database and run `pnpm --filter @mindflow/database test`. The test creates and removes its own uniquely identified rows. Without that variable, the integration test is skipped. Do not point it at a production database.

The API account lifecycle integration tests also create and remove a temporary restricted database role to verify command authorization. Their disposable test database user must have permission to create and drop roles; CI supplies an isolated PostgreSQL superuser for this purpose.

The migration introduces the first auth tables. A rollback requires a separately reviewed migration or restoring a database backup; dropping tables destroys data. Authentication endpoints and scheduled token cleanup are delivered in later slices.

The `mindflow` Neon project has separate `development` and `production` branches. S01 has been applied and tested on `development`; `production` has not yet been migrated. Use the development branch connection for local work. For future Prisma migrations, use Neon's direct connection URL rather than its pooled application URL. Keep all connection strings out of Git and logs.

Account lifecycle operations are internal: restrict command execution and development database credentials to authorized operators. Run `pnpm --filter @mindflow/api exec tsx src/commands/account-status.ts <suspend|restore> <user-id> <operator-id>` with `DATABASE_URL` set. The operator identifier is self-reported, not verified. Restoration only applies to suspended accounts. Existing users default to the system theme and UTC timezone.
