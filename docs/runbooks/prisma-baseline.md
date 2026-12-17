# Runbook: switch production from `db push` to `migrate deploy`

Do this **once, before merging** the change that sets `api`'s build to
`prisma migrate deploy`. Until then, the production database was built by
`prisma db push`, so Prisma does not know that the `0_init` migration is
already in place.

If the branch is merged first, nothing is lost: Render's build stops with
`P3005` (or `P3018 relation ... already exists`), the deploy fails and the
current version keeps running. Do the steps below, then redeploy.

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
on), if the database has any, can stay; in testing Prisma ignored them.

## 4. Merge and watch the deploy

Render's build log for the API should show
`No pending migrations to apply.`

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
