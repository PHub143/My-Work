import test from 'node:test';
import assert from 'node:assert/strict';

import {
  VIDEO_TOPICS,
  cleanTopicName,
  createProgressSaver,
  embedUrl,
  filterVideos,
  findTopicOption,
  formatTime,
  playerErrorMessage,
  progressBadge,
  progressSnapshot,
  reachablePoint,
  resumeLabel,
  resumePoint,
  topicLabel,
  topicOptions,
  watchUrl,
} from './videos.js';

const VIDEO = { kind: 'video', youtubeId: 'M7lc1UVf-VE' };
const PLAYLIST = { kind: 'playlist', youtubeId: 'PLC77007E23FF423C6' };

const LIBRARY = [
  { id: 'a', title: 'Azure agents', authorName: 'Microsoft', topic: 'ai-103' },
  { id: 'b', title: 'Part 5 grammar', authorName: 'TOEIC Lab', topic: 'english' },
  { id: 'c', title: 'Azure search', authorName: null, topic: 'ai-102' },
];

const ids = (videos) => videos.map((video) => video.id);

test('topic and search narrow the list together', () => {
  assert.deepEqual(ids(filterVideos(LIBRARY)), ['a', 'b', 'c']);
  assert.deepEqual(ids(filterVideos(LIBRARY, { query: '  AZURE ' })), ['a', 'c']);
  assert.deepEqual(ids(filterVideos(LIBRARY, { query: 'azure', topic: 'ai-102' })), ['c']);
  assert.deepEqual(ids(filterVideos(LIBRARY, { query: 'toeic lab' })), ['b']);
  assert.deepEqual(filterVideos(LIBRARY, { query: 'azure', topic: 'english' }), []);
});

test('built-in topics have labels, added topics show as typed, empty falls back to Other', () => {
  VIDEO_TOPICS.forEach((topic) => assert.equal(topicLabel(topic.id), topic.label));
  assert.equal(topicLabel('Music'), 'Music');
  assert.equal(topicLabel(''), 'Other');
  assert.equal(topicLabel(undefined), 'Other');
});

test('topic options list the built-in topics, then added ones A to Z without repeats', () => {
  const videos = [
    { topic: 'Music' },
    { topic: 'cooking' },
    { topic: 'english' },
    { topic: 'Music' },
    { topic: 'Art' },
  ];

  assert.deepEqual(topicOptions(videos).map((option) => option.id), [
    'ai-103', 'ai-102', 'english', 'other', 'Art', 'cooking', 'Music',
  ]);
  assert.deepEqual(topicOptions([]), VIDEO_TOPICS);
  assert.deepEqual(topicOptions(videos).at(-1), { id: 'Music', label: 'Music' });
});

test('a typed topic finds the one that exists, in any letter case', () => {
  const options = topicOptions([{ topic: 'Music' }]);

  assert.equal(cleanTopicName('  Live   music '), 'Live music');
  assert.equal(findTopicOption(options, ' music ')?.id, 'Music');
  assert.equal(findTopicOption(options, 'AI-103')?.id, 'ai-103');
  assert.equal(findTopicOption(options, 'ai-103')?.id, 'ai-103');
  assert.equal(findTopicOption(options, 'Cooking'), null);
  assert.equal(findTopicOption(options, '   '), null);
});

test('a video embeds from the privacy-enhanced domain without autoplay', () => {
  const url = new URL(embedUrl(VIDEO, { startSeconds: 61.9, origin: 'http://localhost:5173' }));

  assert.equal(url.origin, 'https://www.youtube-nocookie.com');
  assert.equal(url.pathname, '/embed/M7lc1UVf-VE');
  assert.equal(url.searchParams.get('start'), '61');
  assert.equal(url.searchParams.get('enablejsapi'), '1');
  assert.equal(url.searchParams.get('origin'), 'http://localhost:5173');
  assert.equal(url.searchParams.has('autoplay'), false);
});

test('a playlist embeds in the playlist player', () => {
  const url = new URL(embedUrl(PLAYLIST, { startSeconds: 30 }));

  assert.equal(url.pathname, '/embed/videoseries');
  assert.equal(url.searchParams.get('list'), 'PLC77007E23FF423C6');
  assert.equal(url.searchParams.has('start'), false);
  assert.equal(url.searchParams.has('autoplay'), false);
});

test('links back to YouTube', () => {
  assert.equal(watchUrl(VIDEO), 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
  assert.equal(watchUrl(PLAYLIST), 'https://www.youtube.com/playlist?list=PLC77007E23FF423C6');
});

test('formats times', () => {
  assert.equal(formatTime(0), '0:00');
  assert.equal(formatTime(205.7), '3:25');
  assert.equal(formatTime(3725), '1:02:05');
});

test('resumes a part-watched video, but not a barely started or finished one', () => {
  const at = (positionSeconds, durationSeconds = 600) =>
    resumePoint({ ...VIDEO, progress: { positionSeconds, durationSeconds } });

  assert.equal(resumePoint({ ...VIDEO, progress: null }), null);
  assert.equal(at(3), null);
  assert.deepEqual(at(205), { positionSeconds: 205, playlistIndex: 0 });
  assert.equal(at(580), null);
  assert.deepEqual(at(205, null), { positionSeconds: 205, playlistIndex: 0 });
});

test('a playlist resumes the same video and time', () => {
  const at = (playlistIndex, positionSeconds) =>
    resumePoint({ ...PLAYLIST, progress: { playlistIndex, positionSeconds, durationSeconds: 600 } });

  assert.deepEqual(at(2, 90), { positionSeconds: 90, playlistIndex: 2 });
  assert.deepEqual(at(2, 0), { positionSeconds: 0, playlistIndex: 2 });
  assert.deepEqual(at(2, 599), { positionSeconds: 0, playlistIndex: 2 });
  assert.equal(at(0, 0), null);
  assert.equal(resumeLabel(at(2, 90)), 'video 3, 1:30');
});

test('a shortened playlist starts over instead of cueing a missing video', () => {
  const point = { positionSeconds: 90, playlistIndex: 2 };

  assert.deepEqual(reachablePoint(point, 19), point);
  assert.equal(reachablePoint(point, 1), null);
  assert.equal(reachablePoint(point, 2), null);
  // Length unknown: trust the saved position.
  assert.deepEqual(reachablePoint(point, 0), point);
  // And a stale index from the player is never saved back.
  assert.equal(
    progressSnapshot({ kind: 'playlist', position: 10, duration: 600, playlistIndex: 2, playlistLength: 1 }).playlistIndex,
    0,
  );
});

const at = (positionSeconds, extra) => ({ positionSeconds, playlistIndex: 0, watched: false, ...extra });

test('an idle player never saves the same position again', () => {
  const sent = [];
  const save = createProgressSaver(async (snapshot) => { sent.push(snapshot.positionSeconds); });

  save(at(106));
  // The tab is hidden, then closed, while still paused.
  save(at(106));
  save(at(107));
  assert.deepEqual(sent, [106]);

  // A seek while paused, or playing on, is new.
  save(at(40));
  save(at(55));
  assert.deepEqual(sent, [106, 40, 55]);
});

test('a new playlist item or a watched mark is always saved', () => {
  const sent = [];
  const save = createProgressSaver(async (snapshot) => { sent.push(snapshot); });

  save(at(0));
  save(at(0, { playlistIndex: 1 }));
  save(at(0, { playlistIndex: 1, watched: true }));
  save(null);
  assert.equal(sent.length, 3);
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('a failed save is sent again at the next chance', async () => {
  let calls = 0;
  const save = createProgressSaver(async () => {
    calls += 1;
    if (calls === 1) throw new Error('offline');
  });

  save(at(30));
  await settle();
  save(at(30));
  await settle();
  save(at(30));
  assert.equal(calls, 2);
});

test('an old failed save is never resent, but watching on still saves', async () => {
  let clock = 0;
  let calls = 0;
  const save = createProgressSaver(async () => {
    calls += 1;
    throw new Error('offline');
  }, () => clock);

  save(at(30));
  await settle();
  clock = 20000;
  save(at(30));
  await settle();
  assert.equal(calls, 2);

  // The window counts from the first try, so retries cannot keep it open.
  clock = 31000;
  save(at(30));
  assert.equal(calls, 2);

  save(at(50));
  assert.equal(calls, 3);
});

test('cards say Watched or where to resume', () => {
  const card = (kind, progress) => progressBadge({ kind, progress });

  assert.equal(card('video', null), null);
  assert.deepEqual(card('video', { watched: true, positionSeconds: 0 }), {
    state: 'watched', label: 'Watched', percent: null,
  });
  assert.deepEqual(card('video', { positionSeconds: 150, durationSeconds: 600 }), {
    state: 'started', label: 'Resume at 2:30', percent: 25,
  });
  assert.equal(card('playlist', { positionSeconds: 150, durationSeconds: 600, playlistIndex: 1 }).percent, null);
});

test('a video counts as watched from 90% or its end', () => {
  const snap = (extra) => progressSnapshot({ kind: 'video', duration: 600, ...extra });

  assert.deepEqual(snap({ position: 100.8 }), {
    positionSeconds: 100, durationSeconds: 600, playlistIndex: 0, watched: false,
  });
  assert.equal(snap({ position: 540 }).watched, true);
  assert.deepEqual(snap({ position: 600, ended: true }), {
    positionSeconds: 0, durationSeconds: 600, playlistIndex: 0, watched: true,
  });
  assert.equal(progressSnapshot({ kind: 'video', position: 10, duration: 0 }).durationSeconds, null);
});

test('a playlist counts as watched only on its last video', () => {
  const snap = (extra) => progressSnapshot({ kind: 'playlist', duration: 600, playlistLength: 3, ...extra });

  assert.deepEqual(snap({ position: 590, playlistIndex: 1 }), {
    positionSeconds: 590, durationSeconds: 600, playlistIndex: 1, watched: false,
  });
  assert.equal(snap({ position: 590, playlistIndex: 2 }).watched, true);
  assert.equal(snap({ position: 600, playlistIndex: 0, ended: true }), null);
  assert.equal(snap({ position: 600, playlistIndex: 2, ended: true }).watched, true);
  // Length not reported yet: never claim the playlist is finished.
  assert.equal(snap({ position: 590, playlistIndex: 0, playlistLength: 0 }).watched, false);
});

test('every player error has a plain message', () => {
  [2, 5, 100, 101, 150, 153, 999].forEach((code) => assert.ok(playerErrorMessage(code).length > 10));
  assert.equal(playerErrorMessage(101), playerErrorMessage(150));
});
