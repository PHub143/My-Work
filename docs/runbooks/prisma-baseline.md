# Runbook: switch production from `db push` to `migrate deploy`

Do this **once, before merging** the change that sets `api`'s build to
`prisma migrate deploy`. Until then, the production database was built by
`prisma db push`, so Prisma does not know that the `0_init` migration is
already in place.

If the branch is merged first, nothing is lost: Render's build stops with
`P3005` (or `P3018 relation ... already exists`), the deploy fails and the
current API keeps running. The frontend does not go out ahead of it:
`.github/workflows/deploy.yml` waits up to about 20 minutes for the API to
answer `401` on `GET /learning-content/ai/ai102` (the route exists and needs a
sign-in; the previous API answers `404`) before it publishes GitHub Pages. If
the API never gets there, that workflow run fails and the current frontend
stays up. Do the steps below, let Render redeploy, then re-run the failed
"Deploy to GitHub Pages" workflow.

## 1. Back up

In the Neon console, create a branch of the production database (Branches >
Create branch, from the current state). Note its name.

## 2. Check that production matches the schema

From `api/` on the PR branch, with the production URL in the shell only (do
not save it in a file):

```bash
export DATABASE_URL='<production Neon URL>'
export DIRECT_URL="$DATABASE_URL"
npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code
```

- Exit code `0` ("No difference detected"): continue.
- Exit code `2`: production differs from `schema.prisma`. Stop and look at
  the listed differences before going on; do not baseline a database that
  does not match.

`migrate diff` only reads; it never writes to the database.

## 3. Mark the baseline as applied

```bash
npx prisma migrate resolve --applied 0_init
npx prisma migrate status
```

`migrate status` should say `Database schema is up to date!`. Rows for the
old hand-written migrations (`20260709000000_add_practice_results` and so
on), if the database has any and they finished, can stay.

If it instead says `Following migration have failed: <name>`, that row in
`_prisma_migrations` has no `finished_at` and no `rolled_back_at`. Until it is
marked, `migrate deploy` (and so Render's build) stops with `P3009`. Mark it
rolled back (the database already matches `schema.prisma`, so this only fixes
the bookkeeping), then check again:

```bash
npx prisma migrate resolve --rolled-back <name>
npx prisma migrate status
```

## 4. Merge and watch the deploy

Render's build log for the API should show
`No pending migrations to apply.` The "Deploy to GitHub Pages" run then
passes its "Wait for the API to serve study content" step and publishes the
frontend.

## Changing the schema from now on

1. Edit `api/prisma/schema.prisma`.
2. Against a **local** database: `npm run db:migrate:dev -- --name <change>`.
3. Commit the new folder under `api/prisma/migrations/` with the schema
   change. Render applies it on the next deploy.

Never run `prisma db push` or `prisma migrate reset` against Neon.

## Tested

On a local PostgreSQL 16 with the 2c8c69e schema:

- empty database: `migrate deploy` builds every table and the result matches
  `schema.prisma` exactly;
- database built the `db push` way, with a user row: `migrate deploy` refuses
  with `P3005`; after `migrate resolve --applied 0_init` it reports
  `No pending migrations to apply` and the row is still there;
- same, but with the 9 old migrations recorded: the first deploy fails with
  `P3018` and rolls back; after `resolve --applied 0_init` the deploy is
  clean and data is unchanged.

Done on the production Neon database on 2026-12-17, after a Neon backup branch
and a clean `migrate diff`:

- On a throwaway copy of production, after `migrate resolve --applied 0_init`,
  `migrate status` reported
  `20260726000000_make_user_email_local_part_unique` as failed (it started on
  2026-08-23 and never finished) and `migrate deploy` stopped with `P3009`.
  After `migrate resolve --rolled-back 20260726000000_make_user_email_local_part_unique`,
  `migrate deploy` reported `No pending migrations to apply.`
- On production both `resolve` commands were then run, and `migrate status`
  reports `Database schema is up to date!`.
- Row counts of every table were identical to the backup branch afterwards.
