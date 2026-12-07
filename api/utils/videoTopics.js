// Video topics are free text, kept per list. A video may have none (null).
const TOPIC_MAX = 40;

// "Other" is what the form shows for no topic, and "All" is the filter's own name.
const NO_TOPIC = new Set(['', 'other', 'all']);

// The former built-in topics were saved as these ids. Rows are not rewritten.
const LEGACY_TOPICS = { 'ai-103': 'AI-103', 'ai-102': 'AI-102', english: 'English', other: null };

// Trims the value and collapses runs of spaces. Returns null for no topic, and
// undefined when the value cannot be a topic.
function cleanTopic(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || value.includes('\0')) return undefined;
  const clean = value.replace(/\s+/g, ' ').trim();
  if (clean.length > TOPIC_MAX) return undefined;
  return NO_TOPIC.has(clean.toLowerCase()) ? null : clean;
}

// How a saved value reads now.
function readTopic(saved) {
  if (saved === null) return null;
  return Object.hasOwn(LEGACY_TOPICS, saved) ? LEGACY_TOPICS[saved] : saved;
}

// Reuses the spelling already in the list, so "music" and "Music" stay one topic.
function matchTopic(clean, existing = []) {
  if (clean === null) return null;
  const wanted = clean.toLowerCase();
  return existing.find((topic) => topic.toLowerCase() === wanted) ?? clean;
}

module.exports = { TOPIC_MAX, cleanTopic, readTopic, matchTopic };
