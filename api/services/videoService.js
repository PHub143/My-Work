const prisma = require('./prismaService');
const { readTopic } = require('../utils/videoTopics');

const PROGRESS_SELECT = {
  positionSeconds: true,
  durationSeconds: true,
  playlistIndex: true,
  watched: true,
  updatedAt: true,
};

const VIDEO_SELECT = {
  id: true,
  kind: true,
  youtubeId: true,
  title: true,
  authorName: true,
  thumbnailUrl: true,
  topic: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
};

const SHARED_LIST = 'shared';

// What one user may see: the shared library and their own list. Nobody, admins
// included, sees another user's list.
function visibleTo(userId) {
  // Prisma drops an undefined filter, which would match every user's videos.
  if (!userId) throw new Error('A user id is required to read videos.');
  return { OR: [{ ownerId: null }, { ownerId: userId }] };
}

function listFor(userId, shared) {
  if (shared) return { ownerId: null, listKey: SHARED_LIST };
  // Without an owner the row would land in the shared library.
  if (!userId) throw new Error('A user id is required for a personal list.');
  return { ownerId: userId, listKey: userId };
}

// Every read includes only the caller's own progress row.
const selectFor = (userId) => ({
  ...VIDEO_SELECT,
  progress: { where: { userId }, select: PROGRESS_SELECT, take: 1 },
});

function normalizeVideo(row) {
  if (!row) return null;
  const { progress, ownerId, ...video } = row;
  return {
    ...video,
    topic: readTopic(video.topic),
    isShared: ownerId === null,
    progress: progress?.[0] ?? null,
  };
}

async function listVideos(userId) {
  const rows = await prisma.video.findMany({
    where: visibleTo(userId),
    orderBy: { createdAt: 'desc' },
    select: selectFor(userId),
  });
  return rows.map(normalizeVideo);
}

async function getVideo(id, userId) {
  const row = await prisma.video.findFirst({
    where: { id, ...visibleTo(userId) },
    select: selectFor(userId),
  });
  return normalizeVideo(row);
}

// The topics of one list, so a typed topic can reuse the spelling already saved.
async function listTopics(userId, shared) {
  const rows = await prisma.video.findMany({
    where: { listKey: listFor(userId, shared).listKey },
    distinct: ['topic'],
    select: { topic: true },
  });
  return rows.map((row) => readTopic(row.topic)).filter(Boolean);
}

async function findByYouTubeId({ kind, youtubeId }, userId, shared) {
  const { listKey } = listFor(userId, shared);
  return prisma.video.findUnique({
    where: { listKey_kind_youtubeId: { listKey, kind, youtubeId } },
    select: { id: true },
  });
}

async function createVideo(data, userId, shared) {
  const row = await prisma.video.create({
    data: { ...data, ...listFor(userId, shared) },
    select: selectFor(userId),
  });
  return normalizeVideo(row);
}

async function updateVideo(id, data, userId) {
  const row = await prisma.video.update({ where: { id }, data, select: selectFor(userId) });
  return normalizeVideo(row);
}

async function deleteVideo(id) {
  await prisma.video.delete({ where: { id } });
}

/**
 * Writes the caller's position. `watched` only ever turns on: replaying a
 * finished video keeps it finished.
 */
async function saveProgress(userId, videoId, data) {
  const { watched, ...position } = data;
  return prisma.videoProgress.upsert({
    where: { userId_videoId: { userId, videoId } },
    create: { userId, videoId, ...position, watched: watched === true },
    update: { ...position, ...(watched === true ? { watched: true } : {}) },
    select: PROGRESS_SELECT,
  });
}

module.exports = {
  listVideos,
  getVideo,
  listTopics,
  findByYouTubeId,
  createVideo,
  updateVideo,
  deleteVideo,
  saveProgress,
};
