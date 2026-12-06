# YouTube video library

**Status:** PR open (https://github.com/PHub143/My-Work/pull/6)
**Size:** L  **Branch:** `feat/youtube-video-library`  **Updated:** 2026-12-03

Approval: after answering the clarifying questions the user wrote "after done
write the plan, go head and implement it".

## The idea (user's words)

> I want to play youtube video on my website, investigate and write a plan how to do it.

## Problem and goal

The study site has no way to watch video lessons: students have to leave for
YouTube and lose their place. After this ships, an admin pastes a YouTube link
into the site, and signed-in users find the video by topic or title, watch it
inside the site, and continue later from where they stopped.

## What the investigation found

| Finding | What it means for us | Source |
| --- | --- | --- |
| The supported way to show a YouTube video is YouTube's embedded player in an `<iframe>`. Downloading or re-hosting the video is not part of the plan. | We store only the link's id and a title. No video files, no Drive storage. | [Player parameters](https://developers.google.com/youtube/player_parameters) |
| YouTube needs the `Referer` header to know which site embeds. Without it the player shows "error 153". | Set `referrerpolicy="strict-origin-when-cross-origin"` on the iframe; never use `noreferrer` on YouTube links. | [Required minimum functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) |
| The player must be at least 200×200 px, nothing may be drawn over it, and only one player may autoplay. | No overlays, no autoplay, and a `min-height` so a phone-width 16:9 player does not drop under 200 px. | same page |
| `youtube-nocookie.com` is YouTube's privacy-enhanced mode. | We embed from that domain. | [YouTube Help 171780](https://support.google.com/youtube/answer/171780) |
| `rel=0` no longer hides related videos; it only limits them to the same channel. Ads may appear. | We cannot remove either. | Player parameters |
| `https://www.youtube.com/oembed` returns title, channel and thumbnail for videos **and** playlists with no API key. A made-up id returns HTTP 400. | No Google API key, no quota setup. | tested with `curl`, 2026-12-02 |
| Thumbnails (`i.ytimg.com`) and the embed page send `Cross-Origin-Resource-Policy: cross-origin`. | Unlike Drive files, they can be used directly, with no proxy. | tested with `curl`, 2026-12-02 |
| Resume needs the [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), a script loaded from youtube.com. | Loaded only on the watch page. | IFrame API reference |
| The Render API service auto-deploys `main` and builds with `npm run build`, which runs `prisma db push --accept-data-loss`. | **Merging this PR changes the production database by itself.** This change only adds tables. | Render service settings + `api/package.json` |

Private videos cannot be embedded. If the videos are your own, upload them to
YouTube as **Public** or **Unlisted**.

## Scope

**In:**
- A Videos section for signed-in users: list, topic filter, title search, watch page.
- Single videos and playlists.
- Admin add (paste a link), edit title/topic, delete.
- Per-user watched state and resume.

**Out (not in this feature):**
- Uploading video files, or playing videos from Google Drive.
- Public (signed-out) viewing.
- Importing a whole channel, YouTube search, comments, or the YouTube Data API.
- Reordering videos by hand, custom topics, "mark as unwatched".

## Assumptions

- Routes are `/learning/videos` and `/learning/videos/:videoId`.
- Topics are fixed: AI-103, AI-102, English, Other.
- Newest videos are listed first.
- A `watch?v=…&list=…` link adds the single video; a `playlist?list=…` link adds the playlist.
- Personal YouTube lists (Mixes, Watch later, Liked videos) are refused.
- "Watched" means 90% of a video was reached, or its end; for a playlist, the same on its last video. Once watched, it stays watched.
- Title search also matches the channel name.
- Pages follow the Atelier Study tokens and `as-` primitives; there is no canvas board for this section.
- One pull request, built in two milestones (library, then watched/resume) as separate commits.

## Acceptance criteria

| ID | Given / When / Then | Proven by |
| --- | --- | --- |
| AC-1 | Given a signed-in student, then "Videos" is in the top bar and phone tabs and on Learning home; an admin has it in the Study sub-nav. | browser |
| AC-2 | Given saved videos, the list shows thumbnail, title, channel, topic, and a "Playlist" mark; the list loads no player. | browser |
| AC-3 | Opening a video shows an embedded `youtube-nocookie.com` player that plays inside the site, does not autoplay, and has a "Watch on YouTube" link. | browser, `videos.test.js` |
| AC-4 | A playlist item opens the embedded playlist player. | browser, `videos.test.js` |
| AC-5 | Topic filter and search narrow the list together; with no match, a message and a clear button show. | `videos.test.js`, browser |
| AC-6 | An admin can add watch, youtu.be, shorts, live, embed and playlist links; title, channel and thumbnail are filled in; topic is chosen; title can be overridden. | `youtube.test.js`, `videoController.test.js`, live API call |
| AC-7 | A non-YouTube link gives 400, a duplicate 409, a video YouTube refuses 422; each shows a clear message and saves nothing. | `videoController.test.js`, live API call, browser |
| AC-8 | If YouTube cannot be reached, the admin is asked for a title (502), and saving with a title works. | `youtubeService.test.js`, `videoController.test.js` |
| AC-9 | An admin can edit title/topic and delete after a confirm; students see no add/edit/delete controls. | browser, `videoController.test.js` |
| AC-10 | The API answers 401 without a token, 403 to a student's add/edit/delete, 404 for an unknown id. | route test, live API call |
| AC-11 | Loading, empty library, load error with Retry, and unknown video id each have their own state. | browser |
| AC-12 | At 320–390 px wide there is no sideways scroll and the player is at least 200×200; light, sepia and dark themes are readable. | browser |
| AC-13 | Reopening a partly watched video starts near where the user stopped, on any device (state is on the server). | `videos.test.js`, live API call, browser |
| AC-14 | A playlist resumes at the same item and time. | `videos.test.js`, browser |
| AC-15 | The list shows "Watched" for finished items and a resume time for started ones. | `videos.test.js`, browser |
| AC-16 | Progress is per user: a user only reads and writes their own. | `videoController.test.js`, live API call |
| AC-17 | If the player script or saving fails, the video still plays and nothing blocks the page. | browser with the script/save blocked |
| AC-18 | When YouTube reports a player error, a plain message shows under the player with the YouTube link. | `videos.test.js`, browser |

## Architecture

### Overview

YouTube hosts and streams the video. Our database holds a small catalog
(`Video`) and each user's position (`VideoProgress`). The API reads title and
thumbnail from YouTube once, when an admin adds a link.

```mermaid
sequenceDiagram
  participant A as Admin (browser)
  participant S as Student (browser)
  participant API as api (Render)
  participant DB as Postgres (Neon)
  participant YT as YouTube

  A->>API: POST /videos { url, topic }
  API->>YT: GET /oembed (title, thumbnail)
  API->>DB: insert Video
  S->>API: GET /videos/:id
  API->>DB: video + my progress
  S->>YT: iframe player (youtube-nocookie.com)
  S->>API: PUT /videos/:id/progress (while playing)
  API->>DB: upsert VideoProgress
```

### Changes by area

- **Frontend (`allinone/src`):** `App.jsx` (2 routes), `components/AppNav.jsx`
  (link and icon), `pages/LearningHome.jsx` (card), new `pages/Videos.jsx/.css`,
  `pages/VideoWatch.jsx/.css`, `components/YouTubePlayer.jsx`,
  `components/VideoFormModal.jsx/.css`, `utils/videos.js` + test,
  `utils/youtubeIframeApi.js`.
- **Backend (`api`):** `utils/youtube.js`, `services/youtubeService.js`,
  `services/videoService.js`, `controllers/videoController.js`,
  `routes/videoRoutes.js` (mounted at `/videos`), each pure part with a
  `node:test` file.
- **Data:** models `Video` and `VideoProgress`; additive migration
  `20261202000000_add_videos`.
- **Config / env:** none. No API key.

### Contracts

All new; nothing existing changes. `Video` =
`{ id, kind: "video"|"playlist", youtubeId, title, authorName, thumbnailUrl, topic, createdAt, updatedAt, progress }`,
where `progress` is the caller's own
`{ positionSeconds, durationSeconds, playlistIndex, watched, updatedAt }` or `null`.

| Method | Path | Who | Body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/videos` | signed in | – | 200 `{ videos: Video[] }` | 401, 403 |
| GET | `/videos/:id` | signed in | – | 200 `{ video }` | 404 |
| POST | `/videos` | admin | `{ url, topic?, title? }` | 201 `{ video }` | 400, 409, 422, 502 |
| PATCH | `/videos/:id` | admin | `{ title?, topic? }` | 200 `{ video }` | 400, 404 |
| DELETE | `/videos/:id` | admin | – | 200 `{ message }` | 404 |
| PUT | `/videos/:id/progress` | signed in | `{ positionSeconds, durationSeconds?, playlistIndex?, watched? }` | 200 `{ progress }` | 400, 404 |

Topic ids are mirrored in `api/controllers/videoController.js` and
`allinone/src/utils/videos.js`.

### Security and permissions

- Add/edit/delete use `authenticateToken` + `isAdmin` (re-checks the role in the database).
- The API never fetches a user-supplied address. It parses the id, checks its
  shape, and builds the `youtube.com/oembed` URL itself.
- The iframe address is built from `kind` + `youtubeId`, not from stored URLs.
- Stored thumbnails must be `https://i.ytimg.com/…`.
- Progress is keyed on the token's user id; no request can name another user.
- Resume loads YouTube's script into our page. Like any third-party script it
  can read what the page can, including the login token in `localStorage`. It
  is loaded only on the watch page.

### Edge cases and failure handling

- API asleep (Render free plan): the spinner shows until it answers.
- YouTube unreachable on add: ask for a title (502).
- Video removed later: YouTube's player says so, and our message sits under it.
- Player script blocked: the plain iframe still plays; nothing is saved. A
  playlist then starts at its first video and shows no "starts where you
  stopped" line.
- Save fails: ignored quietly. Watching on saves the new place; the same place
  is only retried for 30 seconds, so an old tab cannot resend it later.
- Two devices at once: the last save wins. A paused tab does not send the same
  place again, so leaving it open cannot overwrite newer progress.
- Play pressed before the player script is ready: a playlist jumps to the saved
  place once it is, and nothing is saved before that.
- Opening a video without pressing play never overwrites saved progress.

### Decisions

- **Decision:** How to play.
  - **Options:** YouTube iframe · a player library (`react-player`) · download and self-host.
  - **Chosen:** plain iframe plus the official IFrame API. No new dependency; self-hosting breaks YouTube's rules.
  - **Consequences:** YouTube's look, ads and related videos stay.
- **Decision:** Where title and thumbnail come from.
  - **Options:** admin types them · browser calls oEmbed · API calls oEmbed · YouTube Data API.
  - **Chosen:** API calls oEmbed. One place validates the link; no key.
  - **Consequences:** no duration or description. If Render is ever rate limited, admins type the title.
- **Decision:** Where progress lives.
  - **Options:** `localStorage` · reuse `PracticeResult` · new `VideoProgress` table.
  - **Chosen:** new table, one row per user and video. It follows the user across devices; `PracticeResult` is an append-only log.
  - **Consequences:** one write about every 15 seconds while playing.
- **Decision:** Filtering and search.
  - **Options:** in the browser · in the API.
  - **Chosen:** in the browser; the list is admin-curated and small.
  - **Consequences:** revisit with paging if it grows past a few hundred.

## Risks and rollback

- **Merging deploys.** GitHub Pages and the Render sites publish the frontend;
  the Render API rebuilds and runs `prisma db push`, creating the two tables.
  Until the API is up the new page shows its load error with Retry.
- **Rollback caution.** Reverting the PR redeploys the old schema, and
  `db push --accept-data-loss` would then **drop** `Video` and `VideoProgress`
  with their rows. To roll back and keep them, revert the code but leave the two
  models in `schema.prisma`.
- YouTube can change its embed rules; the pieces involved are `utils/videos.js`
  and `components/YouTubePlayer.jsx`.

## Build plan

1. Schema, migration, `utils/youtube.js`, `youtubeService`, `videoService`, controller, routes, tests. Independent of 2 once the contract above is fixed.
2. `utils/videos.js` + test, pages, form dialog, player, routes, navigation.
3. Watched and resume: progress endpoint, player script, badges, error messages.
4. Folder `AGENTS.md` updates.
5. Verify: tests, lint, build, a throwaway local Postgres + the real routes, browser walkthrough.

## Changes during build

- Commits are split by area (plan, API, frontend, folder guides, fixes) instead
  of by the two milestones.
- A playlist can lose videos after someone saved their place. A saved item that
  no longer exists now starts the playlist over, and the stale item number is
  never saved back.
- YouTube reports error 101/150 for removed videos too, not only for blocked
  embedding, so the message names both.
- Phone layout: smaller padding on the topic tabs and dialog buttons.
- After review round 1: the delete confirm is on two rows with "Delete" far from
  where it was first pressed; the player never repeats a saved place; the
  playlist resume line appears only once the playlist has really been moved.

## Changes after merge (2026-12-06)

Requested by the user after PR 6 merged. Branch `feat/youtube-tab`.

- The library is its own section called "YouTube", no longer part of Study.
  Routes are `/youtube` and `/youtube/:videoId`; the old `/learning/videos`
  links redirect. It has its own nav link, and the Study home no longer has a
  Videos tile. Signed-in students and admins can open it.
- Topics are free text instead of a fixed list of four. When adding or editing a
  video, an admin picks a topic already in use or chooses "New topic…" and types
  one (1 to 40 characters). A typed name that matches an existing topic in any
  letter case reuses it. The topic filter on the page lists every topic in use.
  No schema change: `Video.topic` was already a string.
- The routes and topics in the sections above describe the first version.

## Verification evidence

Run on 2026-12-03. "Test server" means the real `api/server.js` against a
throwaway local Postgres, with the frontend from `npm run dev` in the app's
browser pane. Nothing ran against production data or a Drive account.

Commands:

- `api/`: `node --test utils/youtube.test.js services/youtubeService.test.js controllers/videoController.test.js routes/videoRoutes.test.js` → 24/24 pass.
  `node --test auth-role.test.js controllers/learningResultController.test.js` → 34/34 pass.
- `allinone/`: `npm test` → 136/136 pass. `npm run build` passes.
  `npm run lint` reports one error in `vite.config.js` (`process` is not
  defined), a file this branch does not change.
- Schema: `migration.sql` applied to the old schema leaves an empty diff against
  the new one; `prisma db push` from old to new succeeded without
  `--accept-data-loss` and kept an existing user row.

| AC | Result | Proof |
| --- | --- | --- |
| AC-1 | Pass | Student: Videos in the top bar, in the phone bottom tabs (320 and 390 px) and as a card on Learning home. Admin: Videos in the Study sub-nav. |
| AC-2 | Pass | List showed thumbnails, titles, channels, topics and the Playlist mark; 0 iframes and 0 YouTube scripts on the list page. |
| AC-3 | Pass | iframe on `youtube-nocookie.com`, `referrerpolicy=strict-origin-when-cross-origin`, play button shown (no autoplay), played after a click, "Watch on YouTube" link. |
| AC-4 | Pass | A 19-video playlist played in the playlist player. |
| AC-5 | Pass | Search "bunny" gave 2; adding topic English gave "No videos match."; clear restored the list. `videos.test.js`. |
| AC-6 | Pass | Live API: watch, youtu.be, shorts, live, embed and playlist links returned 201 with real title, channel and thumbnail. UI: admin added a playlist with topic English. Title override: `videoController.test.js`. |
| AC-7 | Pass | Live API: 400 (vimeo, malformed JSON), 409 (duplicate), 422 (unknown id). UI showed "Paste a YouTube video or playlist link." The 422 case used a made-up id; a real video with embedding switched off was not tried. |
| AC-8 | Pass | Test server with YouTube blocked: POST returned 502 and the dialog said to type a title; saving with a title returned 201 with the standard video thumbnail. |
| AC-9 | Pass | UI: edit dialog prefilled and saved; delete asked first, Keep kept it, Delete removed it, still gone after reload. A double tap (320 px), a double click and a held Enter on "Delete" deleted nothing. Focus goes to "Keep", and returns to the opener when the dialog closes. Student saw no add/edit/delete controls. |
| AC-10 | Pass | Live API: 401 without a token, 403 with a bad token and for a student's add/edit/delete, 404 for unknown ids. `videoRoutes.test.js`. |
| AC-11 | Pass | Seen in the browser: spinner while slow, empty library (admin hint), list load error with Retry, watch page error with Retry, "Video not found". Empty library was forced by faking the list response. |
| AC-12 | Pass | 320, 375 and 390 px: page scroll width equals screen width; player 288×200, 343×200, 358×201. Light, sepia and dark screenshots readable. Emulated in the browser pane, not a real phone. |
| AC-13 | Pass | Saved at 27 s on leaving; reopening showed "Starts where you stopped: 0:27." and played from there. Progress survived a new sign-in. Paused at 105 s, then "another device" saved 480 s: hiding and leaving the paused tab left 480. Playing again, and seeking while paused, were saved. Every save is sent with `keepalive`, so it survives the tab closing. |
| AC-14 | Pass | Playlist saved at video 4, 0:40, cued that video and kept saving it. A playlist that shrank to 1 video started over, saved item 0 and showed no resume line. Play pressed before the (delayed) player script loaded: it jumped to video 4 and only video 4 was saved. |
| AC-15 | Pass | Cards showed "Resume at 0:27" with a bar, "Resume at video 4, 0:46", and "Watched". |
| AC-16 | Pass | Live API: one student's progress was invisible to another, who had 0 progress rows. `videoController.test.js`. |
| AC-17 | Pass | With the player script blocked the video played and no error showed. With saving forced to fail the video kept playing, with no alert and no unhandled error. |
| AC-18 | Pass | A video that does not exist showed YouTube's own notice, our message under the player and the "Watch on YouTube" link. In a playlist the message cleared once the next video played. `videos.test.js`. |

Not verified: the deployed site (GitHub Pages and Render), YouTube lookups from
Render's servers, and real phones.

## Review log

| Round | Verdict | Blockers / majors | Resolution |
| --- | --- | --- | --- |
| 1 | FIX | Major: a paused tab re-saved its old place over newer progress. Major: a double tap or held Enter passed through the delete confirm. Plus 5 minor. | All 7 fixed with tests or browser checks (see AC-9, 13, 14, 18). Minor: player error now clears; playlist resume when play comes early or the script is blocked; dialog returns focus; NUL bytes give 400/404; stale resume line gone. |
| 2 | SHIP | None. 2 minor: a pause save could be lost if the tab closed at once; a failed save could be resent much later. | Both fixed after the verdict (`keepalive` on every save; 30 s retry limit), checked by a new unit test and in the browser. These two small changes were not re-reviewed. |

## Follow-ups

- If YouTube answered 403 to Render's own lookups, adding a video would say
  "refused" and a typed title would not get past it. Not seen; watch the first
  add on the live site.
- `allinone/vite.config.js` has an existing lint error.
