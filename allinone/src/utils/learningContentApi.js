import { API_URL } from '../config';

// Study content (AI question banks, TOEIC answer keys, transcribed reading
// content and listening transcripts) is served by the API to signed-in users
// only — see api/routes/learningContentRoutes.js. It used to be bundled into
// the frontend, which made it downloadable without an account.

const cache = new Map();

async function request(token, path) {
  let response;
  try {
    response = await fetch(`${API_URL}/learning-content${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    const error = new Error(data?.message || 'Could not load this content. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

// One request per path for the life of the page; a failed request is
// forgotten so the next call can retry.
function cached(token, path) {
  if (!cache.has(path)) {
    const promise = request(token, path).catch((error) => {
      cache.delete(path);
      throw error;
    });
    cache.set(path, promise);
  }
  return cache.get(path);
}

export function loadAiTrack(token, track) {
  return cached(token, `/ai/${track}`);
}

export function loadBookKeys(token, book) {
  return cached(token, `/${book}/keys`);
}

// Resolves to null when the test has no file of that kind yet.
export function loadBookFile(token, book, kind, testId) {
  return cached(token, `/${book}/${kind}/${encodeURIComponent(testId)}`);
}

export function clearLearningContentCache() {
  cache.clear();
}
