import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import {
  clearLearningContentCache,
  loadAiTrack,
  loadBookFile,
  loadBookKeys,
} from './learningContentApi.js';
import * as ybm from './ybm.js';
import * as hacker from './hacker.js';

const realFetch = globalThis.fetch;

const KEYS = { 'vol-1-test-01': { listening: 'A'.repeat(100), reading: null } };

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

// A 200 whose body is cut off part-way, as when the connection drops.
function truncatedResponse() {
  return new Response('{"questions":[{"number":1,"te', { status: 200 });
}

function mockFetch(handler) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return handler(url, init, calls.length);
  };
  return calls;
}

beforeEach(() => clearLearningContentCache());
afterEach(() => {
  globalThis.fetch = realFetch;
  clearLearningContentCache();
});

test('a truncated 200 response is rejected, not cached as content', async () => {
  const calls = mockFetch((url, init, n) => (n === 1
    ? truncatedResponse()
    : jsonResponse({ questions: [{ number: 1 }] })));

  await assert.rejects(loadAiTrack('token-a', 'ai102'), /unreadable|valid/i);

  // The failure was forgotten, so the retry reaches the server again.
  const track = await loadAiTrack('token-a', 'ai102');
  assert.equal(calls.length, 2);
  assert.equal(track.questions.length, 1);
});

test('a 200 with the wrong shape is rejected for every kind of content', async () => {
  mockFetch(() => jsonResponse({ unexpected: true }));

  await assert.rejects(loadAiTrack('token-a', 'ai103'), /unexpected|valid/i);
  await assert.rejects(loadBookFile('token-a', 'ybm', 'content', 'vol-1-test-01'), /unexpected|valid/i);
  await assert.rejects(loadBookFile('token-a', 'ybm', 'transcripts', 'vol-1-test-01'), /unexpected|valid/i);

  mockFetch(() => jsonResponse(['not', 'an', 'object']));
  await assert.rejects(loadBookKeys('token-a', 'ybm'), /unexpected|valid/i);
});

test('a test with no file yet resolves to null and stays cached', async () => {
  const calls = mockFetch(() => jsonResponse(null));

  assert.equal(await loadBookFile('token-a', 'ybm', 'content', 'vol-2-test-07'), null);
  assert.equal(await loadBookFile('token-a', 'ybm', 'content', 'vol-2-test-07'), null);
  assert.equal(calls.length, 1);
});

test('a failed request is an error the caller can tell from "no content"', async () => {
  mockFetch(() => jsonResponse({ message: 'Slow down.' }, 429));

  await assert.rejects(loadBookFile('token-a', 'ybm', 'content', 'vol-2-test-07'), (error) => {
    assert.equal(error.status, 429);
    assert.match(error.message, /Slow down/);
    return true;
  });
});

test('logout (clearLearningContentCache) forgets the answer keys of both books', async () => {
  mockFetch(() => jsonResponse(KEYS));

  await ybm.ensureAnswerKeys('token-a');
  await hacker.ensureAnswerKeys('token-a');
  assert.equal(ybm.hasAnswerKeys(), true);
  assert.equal(hacker.hasAnswerKeys(), true);
  assert.equal(ybm.getAnswerKey('vol-1-test-01').hasListening, true);

  clearLearningContentCache();

  assert.equal(ybm.hasAnswerKeys(), false);
  assert.equal(hacker.hasAnswerKeys(), false);
  assert.equal(ybm.getAnswerKey('vol-1-test-01').hasListening, false);
});

test('a different session never reuses the previous session’s content', async () => {
  const calls = mockFetch((url, init) => jsonResponse(
    init.headers.Authorization === 'Bearer token-a' ? KEYS : {},
  ));

  await ybm.ensureAnswerKeys('token-a');
  assert.equal(ybm.getAnswerKey('vol-1-test-01').hasListening, true);

  // No logout in between (token swapped, e.g. an expired session replaced).
  await ybm.ensureAnswerKeys('token-b');

  assert.equal(calls.length, 2);
  assert.equal(calls[1].init.headers.Authorization, 'Bearer token-b');
  assert.equal(ybm.getAnswerKey('vol-1-test-01').hasListening, false);
});

test('a response that lands after logout does not bring the keys back', async () => {
  let release;
  mockFetch(() => new Promise((resolve) => { release = () => resolve(jsonResponse(KEYS)); }));

  const pending = ybm.ensureAnswerKeys('token-a');
  await new Promise((resolve) => setTimeout(resolve, 0));
  clearLearningContentCache();
  release();
  await pending;

  assert.equal(ybm.hasAnswerKeys(), false);
});
