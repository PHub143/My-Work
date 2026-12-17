# AGENTS.md — `src/utils/`

Helper utilities, role logic, and learning module functions.

## Files

| File | Description |
|---|---|
| `roles.js` | Role normalization (`ADMIN`, `STUDENT`), `isAdmin()`, `isStudent()`, `primaryRole()`, `getUserRoles()` |
| `routeAccess.js` | Path-based access helpers: `isLearningPath()`, `getLoginModeForPath()`, `canRoleAccessPath()` |
| `learning.js` | Learning module: stats, filtering, practice sessions, question rendering helpers |
| `learning.test.js` | Tests for `learning.js` using Node's built-in `node:test` and `node:assert/strict` |
| `ai103.test.js` | Data-integrity checks for `api/data/learning-content/ai/ai103.json`: contiguous numbering, track card count, answer keys point at real options, practice/study hotspot answers agree |
| `ai102.js` | AI-102 content helpers |
| `ybm.js` | YBM TOEIC: booklet page and audio URLs, option keys, test readiness, attempt persistence (localStorage), scoring. Answer keys load from the API: call `ensureAnswerKeys(token)` first (the pages do it through `withLearningContent`) |
| `hacker.js` | Same as `ybm.js` for the Hacker collection |
| `learningContentApi.js` | Bearer fetch + in-memory cache for `/learning-content/*`: `loadAiTrack`, `loadBookKeys`, `loadBookFile` (null when not transcribed; a failed request rejects). Rejects truncated or wrong-shaped 200s instead of caching them. The cache is the only store (`ybm.js`/`hacker.js` read answer keys back through `peekBookKeys`) and is scoped to one token; `clearLearningContentCache()` runs on login, logout and token expiry |
| `learningContentApi.test.js` | Tests for the above: malformed responses, retry after failure, cache cleared on logout and on a session change |
| `ybm.test.js` | Tests for `ybm.js`, the manifest, and the answer keys |
| `videos.js` | Video pure helpers: topic options and matching, library / my-videos split, filtering, embed/watch URLs, resume and watched rules, player error messages |
| `videos.test.js` | Tests for `videos.js` |
| `videosApi.js` | `videoRequest(token, path, options)`: bearer fetch wrapper for `/videos/*` |
| `youtubeIframeApi.js` | Loads YouTube's IFrame Player API script once, on the first watch page |
| `toeicScore.js` | Raw-to-scaled TOEIC conversion (5–495 per section, 990 cap) |
| `feedback.js` | Feedback category/status vocab + label helpers, `filterFeedback()`, `countByStatus()`; ids mirror `api/controllers/feedbackController.js` |
| `feedback.test.js` | Tests for `feedback.js` |
| `mail.js` | Inbox pure helpers: OAuth `state` decode (`isMailOAuthState`), address parse/format, folder ordering, dates/snippets, reply/forward builder, compose validation (~90 KB cap), URL-param + shortcut helpers |
| `mailApi.js` | `createMailApi(token)`: bearer fetch wrapper for `/mail/*`; throws `MailApiError {status, code, message}`; AbortSignal supported |
| `mailHtml.js` | `sanitizeHtml()` (DOMPurify; the single seam), `buildSrcdoc()` (CSP + referrer `<meta>` first in `<head>`), `hasRemoteImages()`. Mail HTML must only ever reach the DOM through these |
| `mail.test.js` | Tests for `mail.js` and the pure parts of `mailHtml.js` |

## Test Patterns

- Tests use `node:test` and `node:assert/strict` (Vitest was not introduced).
- Run the whole suite from `allinone/` with `npm test`, or a single file with `node src/utils/learning.test.js`.
- Follow existing pattern when adding new test suites.
- `createPracticeSession` pins `CASE_STUDY_QUESTION_NUMBERS` (1, 2, 27, …) to the front and shuffles only the rest. Test fixtures that exercise the shuffle or the `random` option must use question numbers outside that list (the random-source test uses 101-108), or the expected order will be wrong.
