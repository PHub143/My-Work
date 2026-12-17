const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config/jwt');
const learningContentRoutes = require('./routes/learningContentRoutes');

async function withServer(fn) {
  const app = express();
  app.use('/learning-content', learningContentRoutes);
  app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
  app.use((err, req, res, next) => res.status(err.status || 500).json({ message: err.message }));

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/learning-content`;
  try {
    await fn(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const token = jwt.sign({ id: 'u1', role: 'STUDENT', roles: ['STUDENT'] }, JWT_SECRET, { expiresIn: '5m' });
const auth = { headers: { Authorization: `Bearer ${token}` } };

test('learning content needs a sign-in', async () => {
  await withServer(async (base) => {
    for (const path of ['/ai/ai103', '/ybm/keys', '/hacker/content/vol-2-test-01']) {
      const res = await fetch(base + path);
      assert.equal(res.status, 401, path);
    }
    const bad = await fetch(`${base}/ai/ai103`, { headers: { Authorization: 'Bearer nope' } });
    assert.equal(bad.status, 403);
  });
});

test('signed-in users get the AI question banks', async () => {
  await withServer(async (base) => {
    for (const track of ['ai103', 'ai102']) {
      const res = await fetch(`${base}/ai/${track}`, auth);
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'private, max-age=300');
      const body = await res.json();
      assert.ok(Array.isArray(body.questions) && body.questions.length > 100, track);
    }
    assert.equal((await fetch(`${base}/ai/ai900`, auth)).status, 404);
  });
});

test('signed-in users get every answer key of a book', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/ybm/keys`, auth);
    assert.equal(res.status, 200);
    const keys = await res.json();
    assert.ok(Object.keys(keys).length >= 30);
    assert.match(keys['vol-1-test-01'].listening, /^[ABCD]{100}$/);
    assert.equal((await fetch(`${base}/toeic/keys`, auth)).status, 404);
  });
});

test('book files come back as JSON, or null when not transcribed yet', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/hacker/content/vol-2-test-01`, auth);
    assert.equal(res.status, 200);
    assert.ok(await res.json());

    const missing = await fetch(`${base}/hacker/transcripts/vol-9-test-99`, auth);
    assert.equal(missing.status, 200);
    assert.equal(await missing.json(), null);
  });
});

test('book file paths cannot leave the content folder', async () => {
  await withServer(async (base) => {
    for (const path of [
      '/ybm/keys/vol-1-test-01',
      '/ybm/content/..%2F..%2F..%2Fpackage',
      '/ybm/content/AGENTS',
      '/ybm/secrets/vol-1-test-01',
      '/..%2Fai/content/vol-1-test-01',
    ]) {
      const res = await fetch(base + path, auth);
      assert.equal(res.status, 404, path);
    }
  });
});
