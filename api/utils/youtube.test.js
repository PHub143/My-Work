const test = require('node:test');
const assert = require('node:assert/strict');

const { parseYouTubeUrl, canonicalUrl } = require('./youtube');

const VIDEO = { kind: 'video', youtubeId: 'M7lc1UVf-VE' };
const PLAYLIST = { kind: 'playlist', youtubeId: 'PLC77007E23FF423C6' };

test('reads every supported video link shape', () => {
  [
    'https://www.youtube.com/watch?v=M7lc1UVf-VE',
    'https://youtube.com/watch?v=M7lc1UVf-VE&t=42s',
    'https://m.youtube.com/watch?v=M7lc1UVf-VE',
    'https://youtu.be/M7lc1UVf-VE?si=abc',
    'https://www.youtube.com/shorts/M7lc1UVf-VE',
    'https://www.youtube.com/live/M7lc1UVf-VE',
    'https://www.youtube.com/embed/M7lc1UVf-VE',
    'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE?rel=0',
    'youtu.be/M7lc1UVf-VE',
    '  www.youtube.com/watch?v=M7lc1UVf-VE  ',
  ].forEach((link) => assert.deepEqual(parseYouTubeUrl(link), VIDEO, link));
});

test('a video opened from a playlist adds the video, not the playlist', () => {
  assert.deepEqual(
    parseYouTubeUrl('https://www.youtube.com/watch?v=M7lc1UVf-VE&list=PLC77007E23FF423C6'),
    VIDEO,
  );
});

test('reads playlist links', () => {
  [
    'https://www.youtube.com/playlist?list=PLC77007E23FF423C6',
    'https://www.youtube.com/watch?list=PLC77007E23FF423C6',
    'https://www.youtube.com/embed/videoseries?list=PLC77007E23FF423C6',
  ].forEach((link) => assert.deepEqual(parseYouTubeUrl(link), PLAYLIST, link));
});

test('refuses anything that is not a shareable YouTube link', () => {
  [
    '',
    '   ',
    'not a link',
    'https://vimeo.com/123456',
    'https://evil.example/watch?v=M7lc1UVf-VE',
    'https://youtube.com.evil.example/watch?v=M7lc1UVf-VE',
    'https://www.youtube.com@evil.example/watch?v=M7lc1UVf-VE',
    'javascript:alert(1)',
    'ftp://www.youtube.com/watch?v=M7lc1UVf-VE',
    'https://www.youtube.com/',
    'https://www.youtube.com/@SomeChannel',
    'https://www.youtube.com/watch?v=short',
    'https://youtu.be/M7lc1UVf-VEtoolong',
    'https://www.youtube.com/embed/videoseries',
    'https://www.youtube.com/playlist?list=RDM7lc1UVf-VE',
    'https://www.youtube.com/playlist?list=WL',
    'https://www.youtube.com/playlist?list=PLC77007E23FF423C6"onload',
    `https://youtu.be/M7lc1UVf-VE?x=${'a'.repeat(3000)}`,
    null,
    42,
  ].forEach((link) => assert.equal(parseYouTubeUrl(link), null, String(link).slice(0, 80)));
});

test('rebuilds a clean address from the id', () => {
  assert.equal(canonicalUrl(VIDEO), 'https://www.youtube.com/watch?v=M7lc1UVf-VE');
  assert.equal(canonicalUrl(PLAYLIST), 'https://www.youtube.com/playlist?list=PLC77007E23FF423C6');
});
