/**
 * Reads a pasted YouTube link into `{ kind, youtubeId }`. The id is the only
 * part of the link the app keeps or sends anywhere: every YouTube address is
 * rebuilt from it, so a pasted URL is never fetched as given.
 */

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const PLAYLIST_ID_PATTERN = /^[A-Za-z0-9_-]{12,64}$/;

// Mixes (RD…), Watch later (WL…) and Liked videos (LL…) belong to whoever is
// watching, so they cannot be shared through a library.
const PERSONAL_PLAYLIST_PATTERN = /^(RD|WL|LL)/;

const WATCH_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

const SHORT_HOST = 'youtu.be';

// Paths that carry the video id as their second segment, e.g. /shorts/<id>.
const ID_PATH_PREFIXES = new Set(['shorts', 'live', 'embed', 'v']);

function asVideo(id) {
  return VIDEO_ID_PATTERN.test(id || '') ? { kind: 'video', youtubeId: id } : null;
}

function asPlaylist(id) {
  if (!PLAYLIST_ID_PATTERN.test(id || '') || PERSONAL_PLAYLIST_PATTERN.test(id)) return null;
  return { kind: 'playlist', youtubeId: id };
}

function toUrl(input) {
  const text = input.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

function parseYouTubeUrl(input) {
  if (typeof input !== 'string' || input.length > 2048) return null;

  const url = toUrl(input);
  if (!url) return null;

  const host = url.hostname.toLowerCase();
  const [first, second] = url.pathname.split('/').filter(Boolean);

  if (host === SHORT_HOST) return asVideo(first);
  if (!WATCH_HOSTS.has(host)) return null;

  // "videoseries" is itself 11 characters, so it has to be handled before the
  // generic /embed/<id> case.
  if (first === 'embed' && second === 'videoseries') return asPlaylist(url.searchParams.get('list'));
  if (first === 'playlist') return asPlaylist(url.searchParams.get('list'));
  if (first === 'watch') {
    // A video opened from inside a playlist adds that one video.
    const videoId = url.searchParams.get('v');
    return videoId ? asVideo(videoId) : asPlaylist(url.searchParams.get('list'));
  }
  if (ID_PATH_PREFIXES.has(first)) return asVideo(second);

  return null;
}

function canonicalUrl({ kind, youtubeId }) {
  const id = encodeURIComponent(youtubeId);
  return kind === 'playlist'
    ? `https://www.youtube.com/playlist?list=${id}`
    : `https://www.youtube.com/watch?v=${id}`;
}

module.exports = { parseYouTubeUrl, canonicalUrl };
