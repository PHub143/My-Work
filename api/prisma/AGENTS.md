# AGENTS.md — `prisma/`

Database schema and Prisma configuration.

## Files

| File | Description |
|---|---|
| `schema.prisma` | Prisma schema defining all models |
| `migrations/` | Committed migrations applied by `prisma migrate deploy` on each Render build; starts at the `0_init` baseline |

## Data Model

| Model | Description |
|---|---|
| `File` | Cached Google Drive metadata, linked by unique `driveFileId`. Fields: `name`, `mimeType`, `webViewLink`, `thumbnailLink`, `size` (BigInt), timestamps. Relates to `User` (owner) and `Tag` (many-to-many). Supports multi-drive via `DriveConfig`. |
| `User` | Local credentials and role. Fields: `userId` (unique, required login handle), `email` (unique, optional), `name`, `password`, `role` (default `"USER"`), `roles` (JSON, default `["STUDENT"]`), `lastLoginAt` (nullable, stamped by `userService.recordLogin` on each successful login). Login accepts either `userId` or `email`; see `services/userService.js#findUserByLoginId`. |
| `Tag` | Many-to-many labels for files. Fields: `name` (unique). |
| `DriveConfig` | Encrypted Google OAuth configuration and target folder. Fields: `name`, `clientId`, `clientSecret` (encrypted), `redirectUri`, `refreshToken` (encrypted), `folderId`, `isDefault`, timestamps. |
| `MailAccount` | Admin Inbox mailbox connection, separate from `DriveConfig`. Fields: `provider` (default `gmail`), `name`, `emailAddress`, `clientId`, `clientSecret` (encrypted), `redirectUri`, `refreshToken` (encrypted), `grantedScopes`, `allowPermanentDelete`, `status` (`disconnected`/`connected`/`reauth_required`), `providerConfig` (JSON), `isDefault`, `connectedAt`. Unique `[provider, emailAddress]`. Part of the `0_init` baseline migration. |
| `Video` | A saved YouTube link, in the shared library (`ownerId` null, admin-curated) or private to its owner: `kind` (`video`/`playlist`), `youtubeId`, `title`, `authorName`, `thumbnailUrl`, `topic` (optional free text, up to 40 characters, kept per list; null shows only under All). Unique `[listKey, kind, youtubeId]`, where `listKey` is `shared` or the owner's id. Cascades with its owner |
| `VideoProgress` | One row per `[userId, videoId]`: `positionSeconds`, `durationSeconds`, `playlistIndex`, `watched`. Cascades with its user and video |
| `Feedback` | User-submitted feedback for admin review. Fields: `message`, `category` (`bug`/`idea`/`content`/`other`), `status` (`new`/`in_progress`/`resolved`/`wont_do`), `pageUrl`, `adminNote`, `attachments` (JSON array of `{ driveFileId, mimeType, name }`, images in the Drive `feedback/` subfolder). Optional `user` relation with `onDelete: SetNull` plus `submitterEmail`/`submitterName` snapshots so the author survives account deletion. |

## Guidelines

- Use the singleton Prisma client from `services/prismaService.js`.
- Preserve the `PrismaPg` adapter and `pg.Pool` pattern unless a tested migration is explicitly requested.
- Keep schema changes in `schema.prisma`.
- After schema changes, run `npx prisma generate`.
- Prefer structured Prisma queries over raw SQL unless there is a strong reason.
- Every schema change ships as a migration folder in `prisma/migrations/` (create it with `npm run db:migrate:dev -- --name <change>` against a local database). Render's build runs `prisma migrate deploy`.
- `0_init` is the baseline of the whole schema as of 2026-12-17; production was marked applied with `prisma migrate resolve --applied 0_init` (see `../../docs/runbooks/prisma-baseline.md`). Do not edit it.
- Do not run `prisma db push` or `prisma migrate reset` against Neon.
