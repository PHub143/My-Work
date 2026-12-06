const prisma = require('./prismaService');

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
  createdAt: true,
  updatedAt: true,
};

// Every read includes only the caller's own progress row.
const selectFor = (userId) => ({
  ...VIDEO_SELECT,
  progress: { where: { userId }, select: PROGRESS_SELECT, take: 1 },
});

function normalizeVideo(row) {
  if (!row) return null;
  const { progress, ...video } = row;
  return { ...video, progress: progress?.[0] ?? null };
}

async function listVideos(userId) {
  const rows = await prisma.video.findMany({
    orderBy: { createdAt: 'desc' },
    select: selectFor(userId),
  });
  return rows.map(normalizeVideo);
}

async function getVideo(id, userId) {
  const row = await prisma.video.findUnique({ where: { id }, select: selectFor(userId) });
  return normalizeVideo(row);
}

// Every topic in use, so a typed topic can reuse the spelling already saved.
async function listTopics() {
  const rows = await prisma.video.findMany({ distinct: ['topic'], select: { topic: true } });
  return rows.map((row) => row.topic);
}

async function findByYouTubeId(kind, youtubeId) {
  return prisma.video.findUnique({
    where: { kind_youtubeId: { kind, youtubeId } },
    select: { id: true },
  });
}

async function createVideo(data, userId) {
  const row = await prisma.video.create({ data, select: selectFor(userId) });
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
