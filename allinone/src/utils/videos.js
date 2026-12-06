// Video library helpers shared by the list, the watch page and the player.

// Topics always on offer. Admins can add more; those are saved as plain text.
// Keep the built-in ids in sync with api/utils/videoTopics.js.
export const VIDEO_TOPICS = [
  { id: 'ai-103', label: 'AI-103' },
  { id: 'ai-102', label: 'AI-102' },
  { id: 'english', label: 'English' },
  { id: 'other', label: 'Other' },
];

export const MAX_VIDEO_TITLE_LENGTH = 200;
export const MAX_VIDEO_TOPIC_LENGTH = 40;
export const PROGRESS_SAVE_INTERVAL_MS = 15000;

const WATCHED_RATIO = 0.9;
// Past this point a video is over: reopening it starts from the beginning.
const REPLAY_RATIO = 0.95;
const MIN_RESUME_SECONDS = 5;

// YouTube's privacy-enhanced embed domain.
const EMBED_BASE = 'https://www.youtube-nocookie.com/embed';

const TOPIC_LABELS = Object.fromEntries(VIDEO_TOPICS.map((topic) => [topic.id, topic.label]));

// A topic an admin added is saved as its own display text.
export function topicLabel(id) {
  return TOPIC_LABELS[id] || id || 'Other';
}

/** The built-in topics, then every other topic in use, A to Z. */
export function topicOptions(videos) {
  const custom = new Set();
  videos.forEach((video) => {
    if (video.topic && !TOPIC_LABELS[video.topic]) custom.add(video.topic);
  });
  const sorted = [...custom].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  return [...VIDEO_TOPICS, ...sorted.map((id) => ({ id, label: id }))];
}

/** Trims a typed topic and collapses runs of spaces, as the server does. */
export function cleanTopicName(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

/** The existing option a typed name points at, in any letter case, or null if it is new. */
export function findTopicOption(options, name) {
  const wanted = cleanTopicName(name).toLowerCase();
  if (!wanted) return null;
  return options.find(
    (option) => option.id.toLowerCase() === wanted || option.label.toLowerCase() === wanted,
  ) ?? null;
}

export function filterVideos(videos, { topic = 'all', query = '' } = {}) {
  const needle = query.trim().toLowerCase();
  return videos.filter((video) => {
    if (topic !== 'all' && video.topic !== topic) return false;
    if (!needle) return true;
    return `${video.title} ${video.authorName || ''}`.toLowerCase().includes(needle);
  });
}

export function embedUrl({ kind, youtubeId }, { origin, startSeconds = 0 } = {}) {
  // rel=0 keeps the end-screen suggestions to the same channel.
  const params = new URLSearchParams({ rel: '0', playsinline: '1' });
  let path = 'videoseries';

  if (kind === 'playlist') {
    params.set('list', youtubeId);
  } else {
    path = encodeURIComponent(youtubeId);
    if (startSeconds > 0) params.set('start', String(Math.floor(startSeconds)));
  }

  // Lets the IFrame API talk to the player.
  if (origin) {
    params.set('enablejsapi', '1');
    params.set('origin', origin);
  }

  return `${EMBED_BASE}/${path}?${params}`;
}

export function watchUrl({ kind, youtubeId }) {
  const id = encodeURIComponent(youtubeId);
  return kind === 'playlist'
    ? `https://www.youtube.com/playlist?list=${id}`
    : `https://www.youtube.com/watch?v=${id}`;
}

export function formatTime(totalSeconds) {
  const total = Math.max(0, Math.floor(totalSeconds || 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** Where to start a video again, or null to start from the beginning. */
export function resumePoint({ kind, progress }) {
  if (!progress) return null;

  const { positionSeconds = 0, durationSeconds } = progress;
  const finished = durationSeconds > 0 && positionSeconds >= durationSeconds * REPLAY_RATIO;
  const worthResuming = !finished && positionSeconds >= MIN_RESUME_SECONDS;
  const playlistIndex = kind === 'playlist' ? progress.playlistIndex || 0 : 0;

  if (!worthResuming && playlistIndex === 0) return null;
  return { positionSeconds: worthResuming ? positionSeconds : 0, playlistIndex };
}

/**
 * Where a playlist can really resume. Videos can be removed from a playlist, so
 * the saved item may no longer exist; then it returns null: start over.
 */
export function reachablePoint(point, playlistLength) {
  return playlistLength > 0 && point.playlistIndex >= playlistLength ? null : point;
}

export function resumeLabel(point) {
  const time = formatTime(point.positionSeconds);
  return point.playlistIndex > 0 ? `video ${point.playlistIndex + 1}, ${time}` : time;
}

/** The status shown on a library card, or null when there is nothing to say. */
export function progressBadge(video) {
  if (video.progress?.watched) return { state: 'watched', label: 'Watched', percent: null };

  const point = resumePoint(video);
  if (!point) return null;

  const { durationSeconds } = video.progress;
  const percent = video.kind === 'video' && durationSeconds > 0
    ? Math.min(100, Math.round((point.positionSeconds / durationSeconds) * 100))
    : null;

  return { state: 'started', label: `Resume at ${resumeLabel(point)}`, percent };
}

/**
 * Turns what the player reports into the body of PUT /videos/:id/progress.
 * Returns null when there is nothing to save.
 */
export function progressSnapshot({
  kind, position, duration, playlistIndex = 0, playlistLength = 0, ended = false,
}) {
  const durationSeconds = duration > 0 ? Math.floor(duration) : null;
  const positionSeconds = Math.max(0, Math.floor(position || 0));
  let index = kind === 'playlist' && playlistIndex > 0 ? playlistIndex : 0;
  // The player can keep reporting an index past the end of a shortened playlist.
  if (playlistLength > 0) index = Math.min(index, playlistLength - 1);
  const onLastVideo = kind !== 'playlist' || (playlistLength > 0 && index === playlistLength - 1);

  if (ended) {
    // A playlist moves on by itself; the next video will report its own position.
    if (!onLastVideo) return null;
    return { positionSeconds: 0, durationSeconds, playlistIndex: 0, watched: true };
  }

  const reached = durationSeconds !== null && positionSeconds >= durationSeconds * WATCHED_RATIO;
  return { positionSeconds, durationSeconds, playlistIndex: index, watched: reached && onLastVideo };
}

// A paused player's clock can creep by a fraction; that is not a new position.
const MIN_PROGRESS_CHANGE_SECONDS = 2;

function isNewProgress(next, last) {
  return !last
    || next.playlistIndex !== last.playlistIndex
    || next.watched !== last.watched
    || Math.abs(next.positionSeconds - last.positionSeconds) >= MIN_PROGRESS_CHANGE_SECONDS;
}

// How long after a failed save the same place may still be sent again. Later
// than this another device may have moved on, and resending would undo that.
const RETRY_WINDOW_MS = 30000;

/**
 * Wraps `send` so a player does not repeat a position it has already sent. An
 * idle tab that saved again would overwrite newer progress from another device.
 * A save that fails may be repeated, but only for a short while.
 */
export function createProgressSaver(send, now = Date.now) {
  let last = null;

  return (snapshot) => {
    if (!snapshot) return;
    const isNew = isNewProgress(snapshot, last?.snapshot);
    if (!isNew && !(last.failed && now() - last.since < RETRY_WINDOW_MS)) return;

    const attempt = { snapshot, failed: false, since: isNew ? now() : last.since };
    last = attempt;
    // Saving must never get in the way of watching.
    Promise.resolve(send(snapshot)).catch(() => {
      attempt.failed = true;
    });
  };
}

// IFrame Player API onError codes.
export function playerErrorMessage(code) {
  switch (code) {
    case 2:
      return 'This video link is broken.';
    case 5:
      return 'This video cannot play in your browser.';
    case 100:
      return 'This video was removed or made private.';
    // YouTube uses these for removed videos too, not only for blocked embedding.
    case 101:
    case 150:
      return 'This video cannot be played here. It may be removed, or its owner may not allow it on other sites.';
    case 153:
      return 'YouTube could not tell which site is asking. A browser setting or extension may be hiding the page address.';
    default:
      return 'YouTube could not play this video.';
  }
}
