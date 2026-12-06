// Video topics are free text: four built-in ones, plus any an admin adds.
// Keep the built-in ids in sync with allinone/src/utils/videos.js.
const BUILT_IN_TOPICS = [
  { id: 'ai-103', label: 'AI-103' },
  { id: 'ai-102', label: 'AI-102' },
  { id: 'english', label: 'English' },
  { id: 'other', label: 'Other' },
];

const TOPIC_MAX = 40;

// Trims the value and collapses runs of spaces. Returns null when it cannot be a topic.
function cleanTopic(value) {
  if (typeof value !== 'string' || value.includes('\0')) return null;
  const clean = value.replace(/\s+/g, ' ').trim();
  return clean !== '' && clean.length <= TOPIC_MAX ? clean : null;
}

// Reuses the spelling already in the library, so "music" and "Music" stay one topic.
function matchTopic(clean, existing = []) {
  const wanted = clean.toLowerCase();
  const builtIn = BUILT_IN_TOPICS.find(
    (topic) => topic.id === wanted || topic.label.toLowerCase() === wanted,
  );
  if (builtIn) return builtIn.id;
  return existing.find((topic) => topic.toLowerCase() === wanted) ?? clean;
}

module.exports = { BUILT_IN_TOPICS, TOPIC_MAX, cleanTopic, matchTopic };
