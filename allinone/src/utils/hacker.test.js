import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FIRST_READING_QUESTION,
  PARTS,
  QUESTIONS_PER_SECTION,
  TOTAL_QUESTIONS,
  HACKER_VOLUMES,
  getOptionKeys,
  getPartForQuestion,
  getTest,
  getTestId,
} from '../data/hacker/manifest.js';
import { getScaledSectionScore, getFullTestScore } from './toeicScore.js';

const KEY_DIR = fileURLToPath(new URL('../../../api/data/learning-content/hacker/keys/', import.meta.url));

// --- manifest ---

test('every volume exposes ten tests with stable ids', () => {
  assert.equal(HACKER_VOLUMES.length, 2);

  HACKER_VOLUMES.forEach((volume) => {
    assert.equal(volume.tests.length, 10);
    volume.tests.forEach((entry, index) => {
      assert.equal(entry.number, index + 1);
      assert.equal(entry.id, getTestId(volume.id, index + 1));
    });
  });
});

test('test ids are zero padded so asset paths sort correctly', () => {
  assert.equal(getTestId('vol-2', 1), 'vol-2-test-01');
  assert.equal(getTestId('vol-2', 10), 'vol-2-test-10');
});

test('getTest resolves by string route params', () => {
  const found = getTest('vol-2', '1');
  assert.equal(found.id, 'vol-2-test-01');
  assert.equal(getTest('vol-9', '1'), null);
});

test('page overrides report the digitised booklet size per test', () => {
  assert.equal(getTest('vol-2', 1).listeningPages, 12);
  assert.equal(getTest('vol-2', 1).readingPages, 28);
  assert.equal(getTest('vol-3', 1).listeningPages, 12);
  assert.equal(getTest('vol-3', 1).readingPages, 28);
  // vol-3 test 4's listening booklet is genuinely 8 pages, not the usual 12
  // — questions 1-2's photos are missing from the source scan (see the
  // manifest's vol-3 comment). A future volume with an undigitised test
  // would report null here instead, same mechanism.
  assert.equal(getTest('vol-3', 4).listeningPages, 8);
  assert.equal(getTest('vol-3', 4).readingPages, 28);
});

// --- part layout ---

test('parts tile the full 200 question range without gaps', () => {
  const covered = [];
  PARTS.forEach((part) => {
    for (let n = part.from; n <= part.to; n += 1) covered.push(n);
  });

  assert.equal(covered.length, TOTAL_QUESTIONS);
  assert.equal(covered[0], 1);
  assert.equal(covered[covered.length - 1], TOTAL_QUESTIONS);
  assert.equal(new Set(covered).size, TOTAL_QUESTIONS);
});

test('listening is 1-100 and reading starts at 101', () => {
  const listening = PARTS.filter((p) => p.section === 'listening');
  const reading = PARTS.filter((p) => p.section === 'reading');

  assert.equal(listening.at(-1).to, QUESTIONS_PER_SECTION);
  assert.equal(reading[0].from, FIRST_READING_QUESTION);
});

test('only part 2 offers three choices', () => {
  assert.deepEqual(getOptionKeys(7), ['A', 'B', 'C']);
  assert.deepEqual(getOptionKeys(31), ['A', 'B', 'C']);
  assert.deepEqual(getOptionKeys(6), ['A', 'B', 'C', 'D']);
  assert.deepEqual(getOptionKeys(32), ['A', 'B', 'C', 'D']);
  assert.deepEqual(getOptionKeys(150), ['A', 'B', 'C', 'D']);
});

test('getPartForQuestion maps boundaries to the right part', () => {
  assert.equal(getPartForQuestion(1).part, 1);
  assert.equal(getPartForQuestion(6).part, 1);
  assert.equal(getPartForQuestion(7).part, 2);
  assert.equal(getPartForQuestion(100).part, 4);
  assert.equal(getPartForQuestion(101).part, 5);
  assert.equal(getPartForQuestion(200).part, 7);
});

// --- answer keys on disk ---

function loadKeyFiles() {
  return readdirSync(KEY_DIR)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, data: JSON.parse(readFileSync(join(KEY_DIR, name), 'utf8')) }));
}

test('every key file is well formed and matches its filename', () => {
  const files = loadKeyFiles();
  assert.ok(files.length > 0, 'expected at least one transcribed key');

  files.forEach(({ name, data }) => {
    assert.equal(`${data.testId}.json`, name);

    ['listening', 'reading'].forEach((section) => {
      const value = data[section];
      if (value === null) return;

      assert.equal(
        value.length,
        QUESTIONS_PER_SECTION,
        `${name} ${section} must have ${QUESTIONS_PER_SECTION} answers`,
      );
      assert.match(value, /^[ABCD]+$/, `${name} ${section} has a non A-D answer`);
    });
  });
});

test('listening keys never answer D inside part 2', () => {
  loadKeyFiles().forEach(({ name, data }) => {
    if (!data.listening) return;

    for (let number = 7; number <= 31; number += 1) {
      assert.notEqual(
        data.listening[number - 1],
        'D',
        `${name} question ${number} is in part 2, which has no D option`,
      );
    }
  });
});

test('a transcribed key resolves to a real test in the manifest', () => {
  const ids = new Set(HACKER_VOLUMES.flatMap((v) => v.tests.map((t) => t.id)));
  loadKeyFiles().forEach(({ data }) => {
    assert.ok(ids.has(data.testId), `${data.testId} is not in the manifest`);
  });
});

// --- listening transcripts ---

const TRANSCRIPT_DIR = fileURLToPath(new URL('../../../api/data/learning-content/hacker/transcripts/', import.meta.url));
// Same line format as parseTranscriptLine() in hacker.js (which can't be imported
// here: it uses Vite's import.meta.glob).
const SPEAKER_LINE = /^[A-Za-z]{1,3}(?:-[A-Za-z]{2,3})?\|/;

function loadTranscriptFiles() {
  return readdirSync(TRANSCRIPT_DIR)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, data: JSON.parse(readFileSync(join(TRANSCRIPT_DIR, name), 'utf8')) }));
}

test('every transcript tiles questions 1-100 once, grouped the way the exam is', () => {
  const files = loadTranscriptFiles();
  assert.ok(files.length > 0, 'expected at least one transcript');
  const ids = new Set(HACKER_VOLUMES.flatMap((v) => v.tests.map((t) => t.id)));

  files.forEach(({ name, data }) => {
    assert.equal(`${data.testId}.json`, name);
    assert.ok(ids.has(data.testId), `${name} is not in the manifest`);

    let next = 1;
    data.entries.forEach((entry) => {
      assert.equal(entry.from, next, `${name} has a gap or overlap before question ${entry.from}`);
      // Parts 1-2 are one entry per question, Parts 3-4 one per set of three.
      assert.equal(entry.to - entry.from + 1, entry.from <= 31 ? 1 : 3, `${name} Q${entry.from} is the wrong size`);
      next = entry.to + 1;
    });
    assert.equal(next, 101, `${name} must end at question 100`);
    assert.equal(data.entries.length, 54, `${name} must have 54 entries`);
  });
});

test('transcript lines are non-empty and Parts 1-2 print the key answer as a choice', () => {
  loadTranscriptFiles().forEach(({ name, data }) => {
    const key = JSON.parse(readFileSync(join(KEY_DIR, name), 'utf8')).listening;

    data.entries.forEach((entry) => {
      assert.ok(entry.lines.length > 0, `${name} Q${entry.from} has no lines`);
      entry.lines.forEach((line) => {
        const text = line.replace(SPEAKER_LINE, '');
        assert.ok(text.trim().length > 0, `${name} Q${entry.from} has an empty line`);
        assert.ok(!/[가-힣]/.test(text), `${name} Q${entry.from} still contains Korean`);
      });

      if (entry.from > 31) return; // Parts 3-4 carry no choices
      const letters = entry.lines
        .map((line) => /^\(([A-D])\)/.exec(line.replace(SPEAKER_LINE, ''))?.[1])
        .filter(Boolean);
      assert.deepEqual(
        letters,
        entry.from <= 6 ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C'],
        `${name} Q${entry.from} has the wrong choices`,
      );
      // The exam highlights the line whose letter matches the key.
      assert.ok(letters.includes(key[entry.from - 1]), `${name} Q${entry.from} has no choice for key ${key[entry.from - 1]}`);
    });
  });
});

// --- scoring (shared toeicScore.js — smoke test only, full coverage lives in ybm.test.js) ---

test('scaled section scores stay inside the official 5-495 band', () => {
  assert.equal(getScaledSectionScore(0), 5);
  assert.equal(getScaledSectionScore(100), 495);
});

test('a full test totals both sections, capped at 990', () => {
  const perfect = getFullTestScore(100, 100);
  assert.equal(perfect.total, 990);
});
