const test = require('node:test');
const assert = require('node:assert/strict');

const { cleanTopic, readTopic, matchTopic } = require('./videoTopics');

test('nothing chosen, "Other" and "All" all mean no topic', () => {
  for (const value of [null, '', '   ', 'other', ' Other ', 'ALL']) {
    assert.equal(cleanTopic(value), null, JSON.stringify(value));
  }
});

test('a value that cannot be a topic is told apart from no topic', () => {
  for (const value of [7, {}, 'a\0b', 'x'.repeat(41)]) {
    assert.equal(cleanTopic(value), undefined);
  }
});

test('old built-in ids read as ordinary topics, and old "other" as none', () => {
  assert.equal(readTopic('ai-103'), 'AI-103');
  assert.equal(readTopic('english'), 'English');
  assert.equal(readTopic('other'), null);
  assert.equal(readTopic(null), null);
  assert.equal(readTopic('Music'), 'Music');
  assert.equal(readTopic('constructor'), 'constructor');
});

test('a typed topic reuses the spelling in the list', () => {
  assert.equal(matchTopic('music', ['Music']), 'Music');
  assert.equal(matchTopic('Art', ['Music']), 'Art');
  assert.equal(matchTopic(null, ['Music']), null);
});
