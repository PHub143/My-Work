const fs = require('fs');
const path = require('path');

// Study content (AI exam question banks and TOEIC book keys, transcribed
// reading content and listening transcripts). It used to ship inside the
// frontend bundle, which made all of it downloadable without signing in;
// now it lives here and is served only to signed-in users through
// routes/learningContentRoutes.js.
const CONTENT_ROOT = path.join(__dirname, '..', 'data', 'learning-content');

const AI_TRACKS = new Set(['ai102', 'ai103']);
const BOOKS = new Set(['ybm', 'hacker']);
const BOOK_KINDS = new Set(['content', 'transcripts']);
const TEST_ID_PATTERN = /^vol-\d{1,2}-test-\d{2}$/;

// Parsed JSON per file, kept for the life of the process. The files only
// change with a deploy, which restarts the server.
const cache = new Map();

function notFound(message) {
  const error = new Error(message);
  error.status = 404;
  return error;
}

function readJson(filePath) {
  if (cache.has(filePath)) return cache.get(filePath);

  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  cache.set(filePath, data);
  return data;
}

function getAiTrack(track) {
  if (!AI_TRACKS.has(track)) throw notFound('Unknown track.');
  const data = readJson(path.join(CONTENT_ROOT, 'ai', `${track}.json`));
  if (!data) throw notFound('Content not found.');
  return data;
}

// Every answer key of one book, keyed by test id. Keys are tiny (two
// 100-character strings per test) and the test lists need all of them at
// once to show which tests are playable.
function getBookKeys(book) {
  if (!BOOKS.has(book)) throw notFound('Unknown book.');

  const cacheKey = `keys:${book}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey);

  const dir = path.join(CONTENT_ROOT, book, 'keys');
  const keys = {};
  for (const name of fs.readdirSync(dir).sort()) {
    const testId = name.replace(/\.json$/, '');
    if (name.endsWith('.json') && TEST_ID_PATTERN.test(testId)) {
      keys[testId] = readJson(path.join(dir, name));
    }
  }
  cache.set(cacheKey, keys);
  return keys;
}

// One test's transcribed reading content or listening transcript, or null
// when that test does not have one yet (callers fall back to the scans).
function getBookFile(book, kind, testId) {
  if (!BOOKS.has(book)) throw notFound('Unknown book.');
  if (!BOOK_KINDS.has(kind)) throw notFound('Unknown content type.');
  if (!TEST_ID_PATTERN.test(testId)) throw notFound('Unknown test.');

  return readJson(path.join(CONTENT_ROOT, book, kind, `${testId}.json`));
}

module.exports = {
  CONTENT_ROOT,
  TEST_ID_PATTERN,
  getAiTrack,
  getBookKeys,
  getBookFile,
};
