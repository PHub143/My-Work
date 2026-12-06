# AGENTS.md — `utils/`

Shared utility modules.

## Files

| File | Description |
|---|---|
| `encryption.js` | AES-256-GCM/CBC encrypt/decrypt for Drive config secrets. Uses `ENCRYPTION_KEY` from env. |
| `youtube.js` | `parseYouTubeUrl()` (link to `{ kind, youtubeId }`) and `canonicalUrl()`. A pasted URL is never fetched as given |
| `videoTopics.js` | Video topic rules: built-in topics, `cleanTopic()` (1 to 40 characters, spaces tidied), `matchTopic()` (reuses an existing spelling, any letter case) |
| `roles.js` | Role normalization (`ADMIN`, `STUDENT`), `isAdminUser()`, `hasRole()`, `primaryRole()`, `withNormalizedRoles()` |

## Encryption

- Uses `crypto` module with `aes-256-gcm` (default) and legacy `aes-256-cbc` support.
- Encrypted format: `iv:authTag:encrypted` (GCM) or `iv:encrypted` (legacy CBC).
- Requires `ENCRYPTION_KEY` (64-char hex) in environment.

## Roles

- Allowed roles: `ADMIN`, `STUDENT`.
- Legacy `USER` role is mapped to `STUDENT`.
- Exports: `ROLES`, `ALLOWED_ROLES`, `normalizeRoles`, `getUserRoles`, `hasRole`, `isAdminUser`, `primaryRole`, `withNormalizedRoles`.
