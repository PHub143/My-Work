const videoService = require('../services/videoService');
const youtubeService = require('../services/youtubeService');
const userService = require('../services/userService');
const { isAdminUser } = require('../utils/roles');
const { parseYouTubeUrl } = require('../utils/youtube');
const { TOPIC_MAX, cleanTopic, matchTopic } = require('../utils/videoTopics');

const TITLE_MAX = 200;
const SECONDS_MAX = 7 * 24 * 60 * 60;
const PLAYLIST_INDEX_MAX = 5000;

const MESSAGES = {
  badLink: 'Paste a YouTube video or playlist link.',
  badTopic: `topic must be text of up to ${TOPIC_MAX} characters, or null.`,
  badTitle: `title must be 1 to ${TITLE_MAX} characters.`,
  duplicate: 'That video is already in the library.',
  duplicateOwn: 'That video is already in your list.',
  badShared: 'shared must be true or false.',
  sharedAdminOnly: 'Only an administrator can change the shared library.',
  refused: 'YouTube will not let this be shown here. It may be private, removed, or have embedding turned off.',
  unreachable: 'Could not reach YouTube to read the title. Type a title and save again.',
  notFound: 'Video not found.',
};

// Postgres cannot store a NUL byte in text; refuse it before it becomes a 500.
const hasNul = (value) => String(value).includes('\0');

const isValidTitle = (value) =>
  typeof value === 'string' && value.trim() !== '' && value.trim().length <= TITLE_MAX
  && !hasNul(value);

const isWholeNumber = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;

const fail = (res, status, message) => res.status(status).json({ message });

// Like the isAdmin middleware: the token and the database must both agree.
async function callerIsAdmin(req) {
  if (!isAdminUser(req.user)) return false;
  return isAdminUser(await userService.findUserById(req.user.id));
}

/**
 * Returns the video if the caller may change it: their own, or a shared one if
 * they are an admin. Otherwise answers 404 or 403 and returns null.
 */
async function findChangeable(req, res) {
  const video = await videoService.getVideo(req.params.id, req.user.id);
  if (!video) {
    fail(res, 404, MESSAGES.notFound);
    return null;
  }
  if (video.isShared && !(await callerIsAdmin(req))) {
    fail(res, 403, MESSAGES.sharedAdminOnly);
    return null;
  }
  return video;
}

async function listVideosHandler(req, res, next) {
  try {
    const videos = await videoService.listVideos(req.user.id);
    return res.status(200).json({ videos });
  } catch (error) {
    return next(error);
  }
}

async function getVideoHandler(req, res, next) {
  try {
    if (hasNul(req.params.id)) return fail(res, 404, MESSAGES.notFound);

    const video = await videoService.getVideo(req.params.id, req.user.id);
    if (!video) return fail(res, 404, MESSAGES.notFound);
    return res.status(200).json({ video });
  } catch (error) {
    return next(error);
  }
}

async function createVideoHandler(req, res, next) {
  // Which list the link is going to; the caller's own unless they ask otherwise.
  const shared = req.body?.shared === true;
  const duplicate = shared ? MESSAGES.duplicate : MESSAGES.duplicateOwn;

  try {
    const { url, topic = null, title, shared: sharedInput } = req.body || {};

    const parsed = parseYouTubeUrl(url);
    if (!parsed) return fail(res, 400, MESSAGES.badLink);

    const cleanedTopic = cleanTopic(topic);
    if (cleanedTopic === undefined) return fail(res, 400, MESSAGES.badTopic);

    const hasTitle = title !== undefined && title !== null && title !== '';
    if (hasTitle && !isValidTitle(title)) return fail(res, 400, MESSAGES.badTitle);

    if (sharedInput !== undefined && typeof sharedInput !== 'boolean') {
      return fail(res, 400, MESSAGES.badShared);
    }
    if (shared && !(await callerIsAdmin(req))) return fail(res, 403, MESSAGES.sharedAdminOnly);

    const savedTopic = matchTopic(
      cleanedTopic,
      await videoService.listTopics(req.user.id, shared),
    );

    if (await videoService.findByYouTubeId(parsed, req.user.id, shared)) {
      return fail(res, 409, duplicate);
    }

    const found = await youtubeService.lookupVideo(parsed);
    if (found.status === 'refused') return fail(res, 422, MESSAGES.refused);
    if (found.status !== 'ok' && !hasTitle) return fail(res, 502, MESSAGES.unreachable);

    const video = await videoService.createVideo(
      {
        ...parsed,
        topic: savedTopic,
        title: (hasTitle ? title : found.title).trim().slice(0, TITLE_MAX),
        authorName: found.authorName ?? null,
        thumbnailUrl: found.thumbnailUrl ?? youtubeService.fallbackThumbnail(parsed),
      },
      req.user.id,
      shared,
    );

    return res.status(201).json({ video });
  } catch (error) {
    // The same link added twice at once: the unique index catches it.
    if (error.code === 'P2002') return fail(res, 409, duplicate);
    return next(error);
  }
}

async function updateVideoHandler(req, res, next) {
  try {
    if (hasNul(req.params.id)) return fail(res, 404, MESSAGES.notFound);

    const body = req.body || {};
    const data = {};

    if (body.title !== undefined) {
      if (!isValidTitle(body.title)) return fail(res, 400, MESSAGES.badTitle);
      data.title = body.title.trim();
    }
    const hasTopic = body.topic !== undefined;
    const cleanedTopic = hasTopic ? cleanTopic(body.topic) : null;
    if (cleanedTopic === undefined) return fail(res, 400, MESSAGES.badTopic);
    if (!hasTopic && data.title === undefined) return fail(res, 400, 'No supported fields to update.');

    const current = await findChangeable(req, res);
    if (!current) return undefined;
    if (hasTopic) {
      data.topic = matchTopic(
        cleanedTopic,
        await videoService.listTopics(req.user.id, current.isShared),
      );
    }

    const video = await videoService.updateVideo(req.params.id, data, req.user.id);
    return res.status(200).json({ video });
  } catch (error) {
    if (error.code === 'P2025') return fail(res, 404, MESSAGES.notFound);
    return next(error);
  }
}

async function deleteVideoHandler(req, res, next) {
  try {
    if (hasNul(req.params.id)) return fail(res, 404, MESSAGES.notFound);

    if (!(await findChangeable(req, res))) return undefined;

    await videoService.deleteVideo(req.params.id);
    return res.status(200).json({ message: 'Video deleted successfully.' });
  } catch (error) {
    if (error.code === 'P2025') return fail(res, 404, MESSAGES.notFound);
    return next(error);
  }
}

function readProgress(body) {
  const { positionSeconds, durationSeconds, playlistIndex = 0, watched } = body || {};

  if (!isWholeNumber(positionSeconds, SECONDS_MAX)) {
    return { error: 'positionSeconds must be a whole number of seconds.' };
  }
  if (durationSeconds !== undefined && durationSeconds !== null
    && !isWholeNumber(durationSeconds, SECONDS_MAX)) {
    return { error: 'durationSeconds must be a whole number of seconds.' };
  }
  if (!isWholeNumber(playlistIndex, PLAYLIST_INDEX_MAX)) {
    return { error: 'playlistIndex must be a whole number.' };
  }
  if (watched !== undefined && typeof watched !== 'boolean') {
    return { error: 'watched must be true or false.' };
  }

  return {
    value: {
      positionSeconds,
      durationSeconds: durationSeconds ?? null,
      playlistIndex,
      watched: watched === true,
    },
  };
}

// The row is always keyed on the token's user: the request cannot name one.
async function saveProgressHandler(req, res, next) {
  try {
    if (hasNul(req.params.id)) return fail(res, 404, MESSAGES.notFound);

    const progress = readProgress(req.body);
    if (progress.error) return fail(res, 400, progress.error);

    if (!(await videoService.getVideo(req.params.id, req.user.id))) {
      return fail(res, 404, MESSAGES.notFound);
    }

    const saved = await videoService.saveProgress(req.user.id, req.params.id, progress.value);
    return res.status(200).json({ progress: saved });
  } catch (error) {
    // The video (or the account) was deleted while it was playing.
    if (error.code === 'P2003') return fail(res, 404, MESSAGES.notFound);
    return next(error);
  }
}

module.exports = {
  listVideosHandler,
  getVideoHandler,
  createVideoHandler,
  updateVideoHandler,
  deleteVideoHandler,
  saveProgressHandler,
};
