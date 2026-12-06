const test = require('node:test');
const assert = require('node:assert/strict');

const { lookupVideo } = require('./youtubeService');

const VIDEO = { kind: 'video', youtubeId: 'M7lc1UVf-VE' };
const PLAYLIST = { kind: 'playlist', youtubeId: 'PLC77007E23FF423C6' };

const answer = (status, body) => async () => ({
  status,
  ok: status >= 200 && status < 300,
  json: async () => body,
});

test('asks only youtube.com/oembed, with an address rebuilt from the id', async () => {
  let requested;
  await lookupVideo(VIDEO, async (url) => {
    requested = new URL(url);
    return { status: 200, ok: true, json: async () => ({ title: 'T' }) };
  });

  assert.equal(requested.origin + requested.pathname, 'https://www.youtube.com/oembed');
  assert.equal(requested.searchParams.get('url'), 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
});

test('returns title, channel and thumbnail', async () => {
  const result = await lookupVideo(VIDEO, answer(200, {
    title: '  Player tour ',
    author_name: 'Google for Developers',
    thumbnail_url: 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg',
  }));

  assert.deepEqual(result, {
    status: 'ok',
    title: 'Player tour',
    authorName: 'Google for Developers',
    thumbnailUrl: 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg',
  });
});

test('never stores a thumbnail from another host', async () => {
  const body = { title: 'T', thumbnail_url: 'https://evil.example/x.jpg' };
  const video = await lookupVideo(VIDEO, answer(200, body));
  const playlist = await lookupVideo(PLAYLIST, answer(200, body));

  assert.equal(video.thumbnailUrl, 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg');
  assert.equal(playlist.thumbnailUrl, null);
});

test('reports a video YouTube refuses to embed', async () => {
  for (const status of [400, 401, 403, 404]) {
    assert.deepEqual(await lookupVideo(VIDEO, answer(status)), { status: 'refused' }, String(status));
  }
});

test('reports when YouTube cannot be asked', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const unreachable = { status: 'unreachable' };

  assert.deepEqual(await lookupVideo(VIDEO, answer(429)), unreachable);
  assert.deepEqual(await lookupVideo(VIDEO, answer(500)), unreachable);
  assert.deepEqual(await lookupVideo(VIDEO, answer(200, {})), unreachable);
  assert.deepEqual(await lookupVideo(VIDEO, async () => { throw new Error('offline'); }), unreachable);
});
