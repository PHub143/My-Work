const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const servicePath = path.resolve(__dirname, '../services/videoService.js');
const youtubePath = path.resolve(__dirname, '../services/youtubeService.js');
const userPath = path.resolve(__dirname, '../services/userService.js');
const controllerPath = path.resolve(__dirname, './videoController.js');

function stub(modulePath, exports) {
  require.cache[modulePath] = { id: modulePath, filename: modulePath, loaded: true, exports };
}

const FOUND = {
  status: 'ok',
  title: 'From YouTube',
  authorName: 'Channel',
  thumbnailUrl: 'https://i.ytimg.com/vi/M7lc1UVf-VE/hqdefault.jpg',
};

const STUDENT = { id: 'student-1', roles: ['STUDENT'] };
const ADMIN = { id: 'admin-1', roles: ['ADMIN'] };
const OWN = { id: 'v1', isShared: false };
const SHARED = { id: 'v1', isShared: true };

function loadController({ service = {}, lookup = FOUND, storedUser = ADMIN } = {}) {
  const calls = [];
  delete require.cache[controllerPath];
  stub(userPath, { findUserById: async () => storedUser });
  stub(servicePath, {
    getVideo: async () => OWN,
    findByYouTubeId: async () => null,
    listTopics: async () => [],
    createVideo: async (data, userId, shared) => {
      calls.push(['createVideo', data, userId, shared]);
      return { id: 'v1', ...data, isShared: shared, progress: null };
    },
    ...service,
  });
  stub(youtubePath, {
    lookupVideo: async () => {
      calls.push(['lookupVideo']);
      return lookup;
    },
    fallbackThumbnail: () => 'fallback.jpg',
  });
  return { controller: require('./videoController'), calls };
}

async function run(handler, { body, params = {}, user = STUDENT } = {}) {
  const res = {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
  await handler({ body, params, user }, res, (error) => { throw error; });
  return res;
}

const LINK = 'https://youtu.be/M7lc1UVf-VE';

test('adding a link stores the id with YouTube title, channel and thumbnail', async () => {
  const { controller, calls } = loadController();
  const res = await run(controller.createVideoHandler, { body: { url: LINK, topic: 'english' } });

  assert.equal(res.statusCode, 201);
  assert.deepEqual(calls[1][1], {
    kind: 'video',
    youtubeId: 'M7lc1UVf-VE',
    topic: 'english',
    title: 'From YouTube',
    authorName: 'Channel',
    thumbnailUrl: FOUND.thumbnailUrl,
  });
});

test('a new topic is saved as typed, with spaces tidied', async () => {
  const { controller, calls } = loadController();
  const res = await run(controller.createVideoHandler, { body: { url: LINK, topic: '  Cooking   tips ' } });

  assert.equal(res.statusCode, 201);
  assert.equal(calls[1][1].topic, 'Cooking tips');
});

test('a typed topic reuses the spelling already in the list it goes to', async () => {
  const asked = [];
  const service = {
    listTopics: async (userId, shared) => { asked.push([userId, shared]); return ['Music', 'Cooking tips']; },
  };

  for (const [typed, saved] of [['music', 'Music'], ['COOKING TIPS', 'Cooking tips'], ['OTHER', null], ['', null], [null, null]]) {
    const { controller, calls } = loadController({ service });
    const res = await run(controller.createVideoHandler, { body: { url: LINK, topic: typed } });

    assert.equal(res.statusCode, 201, typed);
    assert.equal(calls[1][1].topic, saved, typed);
  }
  assert.deepEqual(asked.at(-1), ['student-1', false]);
});

test('a typed title wins over the YouTube one', async () => {
  const { controller } = loadController();
  const res = await run(controller.createVideoHandler, { body: { url: LINK, title: '  Mine ' } });

  assert.equal(res.body.video.title, 'Mine');
  assert.equal(res.body.video.topic, null);
});

test('bad input is refused before anything is looked up or saved', async () => {
  const bodies = [
    undefined,
    {},
    { url: 'https://vimeo.com/1' },
    { url: LINK, topic: 'x'.repeat(41) },
    { url: LINK, topic: 'a\0b' },
    { url: LINK, topic: 7 },
    { url: LINK, title: 'x'.repeat(201) },
    { url: LINK, title: '   ' },
    { url: LINK, title: 7 },
  ];
  for (const body of bodies) {
    const { controller, calls } = loadController();
    const res = await run(controller.createVideoHandler, { body });
    assert.equal(res.statusCode, 400, JSON.stringify(body)?.slice(0, 80));
    assert.deepEqual(calls, []);
  }
});

test('a duplicate link answers 409, including when two adds race', async () => {
  const known = loadController({ service: { findByYouTubeId: async () => ({ id: 'v1' }) } });
  assert.equal((await run(known.controller.createVideoHandler, { body: { url: LINK } })).statusCode, 409);

  const raced = loadController({
    service: { createVideo: async () => { throw Object.assign(new Error('unique'), { code: 'P2002' }); } },
  });
  assert.equal((await run(raced.controller.createVideoHandler, { body: { url: LINK } })).statusCode, 409);
});

test('a video YouTube refuses answers 422 and saves nothing', async () => {
  const { controller, calls } = loadController({ lookup: { status: 'refused' } });
  const res = await run(controller.createVideoHandler, { body: { url: LINK, title: 'Mine' } });

  assert.equal(res.statusCode, 422);
  assert.deepEqual(calls, [['lookupVideo']]);
});

test('when YouTube is unreachable a title is required, and then saving works', async () => {
  const without = loadController({ lookup: { status: 'unreachable' } });
  assert.equal((await run(without.controller.createVideoHandler, { body: { url: LINK } })).statusCode, 502);

  const withTitle = loadController({ lookup: { status: 'unreachable' } });
  const res = await run(withTitle.controller.createVideoHandler, { body: { url: LINK, title: 'Mine' } });
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.video.thumbnailUrl, 'fallback.jpg');
});

test('editing accepts only title and topic', async () => {
  const updates = [];
  const { controller } = loadController({
    service: {
      listTopics: async () => ['Music'],
      updateVideo: async (id, data) => { updates.push({ id, data }); return { id, ...data }; },
    },
  });

  const ok = await run(controller.updateVideoHandler, {
    params: { id: 'v1' },
    body: { title: ' New ', topic: 'ai-102', youtubeId: 'other-id' },
  });
  assert.equal(ok.statusCode, 200);
  assert.deepEqual(updates[0], { id: 'v1', data: { title: 'New', topic: 'ai-102' } });

  const cleared = await run(controller.updateVideoHandler, { params: { id: 'v3' }, body: { topic: null } });
  assert.equal(cleared.statusCode, 200);
  assert.deepEqual(updates.pop(), { id: 'v3', data: { topic: null } });

  const custom = await run(controller.updateVideoHandler, { params: { id: 'v2' }, body: { topic: ' music ' } });
  assert.equal(custom.statusCode, 200);
  assert.deepEqual(updates[1], { id: 'v2', data: { topic: 'Music' } });

  for (const body of [{}, { title: '' }, { topic: 'x'.repeat(41) }, { topic: 3 }]) {
    const res = await run(controller.updateVideoHandler, { params: { id: 'v1' }, body });
    assert.equal(res.statusCode, 400, JSON.stringify(body));
  }
});

test('unknown ids answer 404', async () => {
  const missing = async () => { throw Object.assign(new Error('missing'), { code: 'P2025' }); };
  const { controller } = loadController({
    service: { getVideo: async () => null, updateVideo: missing, deleteVideo: missing },
  });
  const params = { id: 'nope' };

  assert.equal((await run(controller.getVideoHandler, { params })).statusCode, 404);
  assert.equal((await run(controller.updateVideoHandler, { params, body: { topic: 'other' } })).statusCode, 404);
  assert.equal((await run(controller.deleteVideoHandler, { params })).statusCode, 404);
});

test('NUL bytes are refused before they reach the database', async () => {
  const reached = async () => assert.fail('the database was reached');
  const { controller } = loadController({
    service: { getVideo: reached, updateVideo: reached, deleteVideo: reached, saveProgress: reached },
  });
  const params = { id: 'v1\0' };
  const status = async (handler, options) => (await run(handler, options)).statusCode;

  assert.equal(await status(controller.getVideoHandler, { params }), 404);
  assert.equal(await status(controller.updateVideoHandler, { params, body: { topic: 'other' } }), 404);
  assert.equal(await status(controller.deleteVideoHandler, { params }), 404);
  assert.equal(await status(controller.saveProgressHandler, { params, body: { positionSeconds: 1 } }), 404);
  assert.equal(await status(controller.updateVideoHandler, { params: { id: 'v1' }, body: { title: 'a\0b' } }), 400);
  assert.equal(await status(controller.createVideoHandler, { body: { url: LINK, title: 'a\0b' } }), 400);
});

test('reads and progress writes are always for the token user', async () => {
  const seen = [];
  const { controller } = loadController({
    service: {
      listVideos: async (userId) => { seen.push(['list', userId]); return []; },
      saveProgress: async (userId, videoId, data) => { seen.push(['save', userId, videoId, data]); return data; },
    },
  });

  await run(controller.listVideosHandler);
  const res = await run(controller.saveProgressHandler, {
    params: { id: 'v1' },
    body: { positionSeconds: 42, userId: 'someone-else' },
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(seen, [
    ['list', 'student-1'],
    ['save', 'student-1', 'v1', {
      positionSeconds: 42, durationSeconds: null, playlistIndex: 0, watched: false,
    }],
  ]);
});

test('bad progress is refused, and a deleted video answers 404', async () => {
  const { controller } = loadController({
    service: { saveProgress: async () => { throw Object.assign(new Error('fk'), { code: 'P2003' }); } },
  });
  const params = { id: 'v1' };

  const bad = [
    undefined,
    {},
    { positionSeconds: -1 },
    { positionSeconds: 1.5 },
    { positionSeconds: '10' },
    { positionSeconds: 10 ** 9 },
    { positionSeconds: 1, durationSeconds: -5 },
    { positionSeconds: 1, playlistIndex: -1 },
    { positionSeconds: 1, watched: 'yes' },
  ];
  for (const body of bad) {
    const res = await run(controller.saveProgressHandler, { params, body });
    assert.equal(res.statusCode, 400, JSON.stringify(body));
  }

  const gone = await run(controller.saveProgressHandler, { params, body: { positionSeconds: 1 } });
  assert.equal(gone.statusCode, 404);
});

test('a link goes to the caller\'s own list unless an admin shares it', async () => {
  const own = loadController();
  await run(own.controller.createVideoHandler, { body: { url: LINK } });
  assert.deepEqual(own.calls[1].slice(2), ['student-1', false]);

  const shared = loadController();
  const res = await run(shared.controller.createVideoHandler, { body: { url: LINK, shared: true }, user: ADMIN });
  assert.equal(res.statusCode, 201);
  assert.deepEqual(shared.calls[1].slice(2), ['admin-1', true]);
});

test('only an admin, still one in the database, can add to the shared library', async () => {
  const body = { url: LINK, shared: true };
  const student = loadController();
  const demoted = loadController({ storedUser: STUDENT });

  for (const [{ controller, calls }, user] of [[student, STUDENT], [demoted, ADMIN]]) {
    const res = await run(controller.createVideoHandler, { body, user });
    assert.equal(res.statusCode, 403);
    assert.deepEqual(calls, []);
  }

  const bad = loadController();
  const res = await run(bad.controller.createVideoHandler, { body: { url: LINK, shared: 'yes' }, user: ADMIN });
  assert.equal(res.statusCode, 400);
  assert.deepEqual(bad.calls, []);
});

test('users change their own videos; only admins change shared ones', async () => {
  const cases = [
    { video: OWN, user: STUDENT, status: 200 },
    { video: SHARED, user: STUDENT, status: 403 },
    { video: SHARED, user: ADMIN, status: 200 },
    // Someone else's video is not visible at all, even to an admin.
    { video: null, user: ADMIN, status: 404 },
  ];
  for (const { video, user, status } of cases) {
    const writes = [];
    const { controller } = loadController({
      service: {
        getVideo: async () => video,
        updateVideo: async () => { writes.push('update'); return video; },
        deleteVideo: async () => { writes.push('delete'); },
      },
    });
    const params = { id: 'v1' };

    const edited = await run(controller.updateVideoHandler, { params, user, body: { title: 'New' } });
    const deleted = await run(controller.deleteVideoHandler, { params, user });

    assert.equal(edited.statusCode, status);
    assert.equal(deleted.statusCode, status);
    assert.deepEqual(writes, status === 200 ? ['update', 'delete'] : []);
  }
});

test('progress cannot be saved on a video the caller cannot see', async () => {
  const { controller } = loadController({
    service: { getVideo: async () => null, saveProgress: async () => assert.fail('saved') },
  });
  const res = await run(controller.saveProgressHandler, { params: { id: 'v1' }, body: { positionSeconds: 1 } });
  assert.equal(res.statusCode, 404);
});
