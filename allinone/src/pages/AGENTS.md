# AGENTS.md — `src/pages/`

Route-level screens — each page has a matching `.jsx` file and (usually) a matching `.css` file.

## Conventions

- Pages are loaded via `React.lazy()` in `App.jsx`. Keep the lazy import pattern.
- Keep page-specific styles in the matching `.css` file. Use shared styles in component CSS or app/global CSS for reusable rules.
- Follow the Atelier Study design system (tokens and primitives in `../styles/`, rules in `../styles/AGENTS.md`). Pages are being rebuilt one at a time from the canvas designs; a page whose stylesheet is not rebuilt yet renders on the plain base styles. `Login.jsx` is the first rebuilt page.

## Pages

| Route | File | Auth | Description |
|---|---|---|---|
| `/` | `Documents.jsx` | Protected (Drive) | Document listing |
| `/gallery` | `Gallery.jsx` | Protected (Drive) | Image/media gallery |
| `/upload` | `Upload.jsx` | Protected (Drive) | File upload |
| `/users` | `Users.jsx` | Admin | User management |
| `/feedback` | `Feedback.jsx` | Admin | Review and triage user-submitted feedback |
| `/inbox` | `Inbox.jsx` | Admin | Gmail client: folders, thread list, reader, compose. State in `?account=&folder=&q=&thread=`; talks to `/mail/*` via `utils/mailApi.js` |
| `/settings` | `Settings.jsx` | Admin | Drive config, app settings; `Mail` tab (`MailAccountsSettings`) opens via `location.state.tab` |
| `/learning/ai-103` | `AI103.jsx` | Student | AI-103 study material |
| `/learning/ai-103/practice` | `AI103Practice.jsx` | Student | AI-103 practice questions |
| `/learning/ai-102` | `AI102.jsx` | Student | AI-102 study material |
| `/learning/ai-102/practice` | `AI102Practice.jsx` | Student | AI-102 practice questions |
| `/youtube` | `Videos.jsx` | Student | YouTube videos (its own nav section, not part of Study; old `/learning/videos` links redirect here): a shared Library and the user's private My videos (`?list=mine`), topic filter, title search, watched/resume badges; users add, edit and delete their own, admins also the Library, picking an existing topic or typing a new one |
| `/youtube/:videoId` | `VideoWatch.jsx` | Student | One video or playlist in YouTube's embedded player; saves the viewer's position |
| `/learning/english` | `English.jsx` | Student | YBM TOEIC hub: volume tabs and per-test readiness |
| `/learning/english/toeic/ybm/:volumeId` | `English.jsx` | Student | One volume's test list |
| `/learning/english/toeic/ybm/:volumeId/test/:testNumber` | `YbmExam.jsx` | Student | Exam runner: booklet scans, timer, answer entry, scoring, saved attempts |
| `/login` | `Login.jsx` | Public | Student login/sign-in |
| `/bossin` | `Login.jsx` | Public | Admin login/sign-in |
| `/oauth/callback` | `OAuthCallback.jsx` | Public | OAuth redirect handler |
