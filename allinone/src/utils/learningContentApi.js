import { API_URL } from '../config.js';

// Study content (AI question banks, TOEIC answer keys, transcribed reading
// content and listening transcripts) is served by the API to signed-in users
// only — see api/routes/learningContentRoutes.js. It used to be bundled into
// the frontend, which made it downloadable without an account.

// path -> { promise, settled, value }. This cache is the only place content
// is kept (ybm.js and hacker.js read their answer keys back out of it), so
// clearing it is enough to forget everything.
const cache = new Map();

// The session the cache belongs to. A request made with a different token
// starts from an empty cache, so content fetched for one user is never
// handed to another, whether or not a logout happened in between.
let cacheToken = null;

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// What each kind of response must look like before it may be cached or
// handed to a page. A truncated or wrong-shaped 200 is an error, not content.
const isAiTrack = (data) => isObject(data) && Array.isArray(data.questions);
const isBookKeys = (data) => isObject(data) && Object.values(data).every(isObject);
// `null` is a real answer for these two: the test has no file of that kind yet.
const isReadingContent = (data) => data === null || (isObject(data) && isObject(data.parts));
const isTranscript = (data) => data === null || (isObject(data) && Array.isArray(data.entries));

async function request(token, path, isValid) {
  let response;
  try {
    response = await fetch(`${API_URL}/learning-content${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  // `undefined` means the body was not JSON (or was cut off); a JSON `null`
  // is a valid body and stays `null`.
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = new Error(data?.message || 'Could not load this content. Try again.');
    error.status = response.status;
    throw error;
  }
  if (data === undefined) {
    throw new Error('The server sent an unreadable response. Try again.');
  }
  if (!isValid(data)) {
    throw new Error('The server sent unexpected content. Try again.');
  }
  return data;
}

// One request per path for the life of the session; a failed request is
// forgotten so the next call can retry.
function cached(token, path, isValid) {
  if (cacheToken !== token) {
    cache.clear();
    cacheToken = token;
  }

  if (!cache.has(path)) {
    const entry = { promise: null, settled: false, value: null };
    entry.promise = request(token, path, isValid).then(
      (data) => {
        entry.settled = true;
        entry.value = data;
        return data;
      },
      (error) => {
        // Only forget our own entry: a clear() may already have replaced it.
        if (cache.get(path) === entry) cache.delete(path);
        throw error;
      },
    );
    cache.set(path, entry);
  }
  return cache.get(path).promise;
}

// The cached value for a path, or null while it is loading, failed or was
// cleared. Lets utils read content synchronously once a page has waited for it.
function peek(path) {
  const entry = cache.get(path);
  return entry?.settled ? entry.value : null;
}

export function loadAiTrack(token, track) {
  return cached(token, `/ai/${track}`, isAiTrack);
}

export function loadBookKeys(token, book) {
  return cached(token, `/${book}/keys`, isBookKeys);
}

export function peekBookKeys(book) {
  return peek(`/${book}/keys`);
}

// Resolves to null when the test has no file of that kind yet. A request that
// fails rejects instead, so callers can offer a retry rather than treat a
// network error as "not transcribed".
export function loadBookFile(token, book, kind, testId) {
  const isValid = kind === 'transcripts' ? isTranscript : isReadingContent;
  return cached(token, `/${book}/${kind}/${encodeURIComponent(testId)}`, isValid);
}

// Called on logout, on login and when the session token expires.
export function clearLearningContentCache() {
  cache.clear();
  cacheToken = null;
}
