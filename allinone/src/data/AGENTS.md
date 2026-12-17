# AGENTS.md — `src/data/`

Static content and data files.

The study content itself (AI-102/AI-103 question banks, TOEIC answer keys,
transcribed booklet text and listening scripts) is not here: it lives in
`api/data/learning-content/` and the API serves it to signed-in users only
(`GET /learning-content/...`, see `utils/learningContentApi.js`). It used to
sit in this folder, which put it in the public JS bundle.

## Files

| File | Description |
|---|---|
| `learningTracks.js` | Tiny title/subtitle/questionCount metadata for the LearningHome cards, so that screen doesn't fetch the multi-MB AI question banks. Keep counts in sync with `api/data/learning-content/ai/ai10x.json`. |
| `ybm/manifest.js` | YBM 실전토익 1000 inventory: volumes, tests, part ranges, booklet page counts, per-section minutes |
| `hacker/manifest.js` | Hackers 해커스 신토익 1000제 inventory — mirrors `ybm/manifest.js` for the second TOEIC book collection |
