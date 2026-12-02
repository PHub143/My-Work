const { canonicalUrl } = require('../utils/youtube');

// Public endpoint, no API key: returns title, channel and thumbnail.
const OEMBED_ENDPOINT = 'https://www.youtube.com/oembed';
const LOOKUP_TIMEOUT_MS = 8000;
const THUMBNAIL_HOST = 'i.ytimg.com';

// oEmbed's answers for "this cannot be embedded": bad id, private, embedding
// disabled, or removed. Anything else means we could not get an answer.
const REFUSED_STATUSES = new Set([400, 401, 403, 404]);

const text = (value) => (typeof value === 'string' && value.trim() !== '' ? value.trim() : null);

function fallbackThumbnail({ kind, youtubeId }) {
  return kind === 'video' ? `https://${THUMBNAIL_HOST}/vi/${youtubeId}/hqdefault.jpg` : null;
}

function safeThumbnail(value, video) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.hostname === THUMBNAIL_HOST) return url.toString();
  } catch {
    // Missing or malformed: use the fallback below.
  }
  return fallbackThumbnail(video);
}

/**
 * Asks YouTube about a video or playlist.
 * Resolves to `{ status: 'ok', title, authorName, thumbnailUrl }`,
 * `{ status: 'refused' }` or `{ status: 'unreachable' }`. Never rejects.
 */
async function lookupVideo(video, fetchImpl = fetch) {
  const query = new URLSearchParams({ format: 'json', url: canonicalUrl(video) });

  try {
    const response = await fetchImpl(`${OEMBED_ENDPOINT}?${query}`, {
      signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
    });
    if (REFUSED_STATUSES.has(response.status)) return { status: 'refused' };
    if (!response.ok) return { status: 'unreachable' };

    const data = await response.json();
    const title = text(data.title);
    if (!title) return { status: 'unreachable' };

    return {
      status: 'ok',
      title,
      authorName: text(data.author_name),
      thumbnailUrl: safeThumbnail(data.thumbnail_url, video),
    };
  } catch (error) {
    console.warn('YouTube lookup failed:', error.message);
    return { status: 'unreachable' };
  }
}

module.exports = { lookupVideo, fallbackThumbnail };
