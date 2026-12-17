# AGENTS.md — `controllers/`

Request/response validation and flow control. Validates input in controllers before calling services.

## Files

| File | Description |
|---|---|
| `authController.js` | Login, token verification |
| `configController.js` | Drive config CRUD handlers |
| `fileController.js` | File upload, listing, delete handlers |
| `userAuthController.js` | User registration, authentication |
| `userController.js` | User management (admin) |
| `learningResultController.js` | Learning-result create/list handlers |
| `feedbackController.js` | Feedback submit/list/update/delete handlers, image-attachment upload, and an admin-only attachment streaming proxy |
| `mailAccountController.js` | Mail account CRUD + OAuth connect handlers (no secrets in responses) |
| `mailController.js` | Inbox data handlers (folders/threads/messages/attachments/drafts/send/actions); validates ids, page size, query length, compose size and header injection; responds `{ message, code }` itself because the global error handler drops `code` |
| `videoController.js` | Video handlers and per-user watch progress; users change their own videos, admins also the shared library (`POST` body `shared: true`); topics are optional free text per list (rules in `utils/videoTopics.js`) |
| `ybmAssetController.js` | Streams a YBM Drive asset to the response; see `services/ybmAssetService.js` |
| `learningContentController.js` | Sends study content from `learningContentService`; `Cache-Control: private` |

## Conventions

- Validate request input in controllers before calling services.
- Return JSON errors in `{ message: string }` format.
- Use centralized error handling: throw or pass errors with optional `status` and `message`.
- Avoid introducing new frameworks, ORMs, upload middleware, or build tooling unless required by the task.
