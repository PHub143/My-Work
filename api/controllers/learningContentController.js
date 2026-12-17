const learningContentService = require('../services/learningContentService');

// Signed-in users only (authenticateToken on the routes). `private` keeps
// shared caches from storing the content; browsers may reuse it briefly.
function sendContent(res, data) {
  res.set('Cache-Control', 'private, max-age=300');
  res.json(data);
}

const getAiTrack = (req, res, next) => {
  try {
    sendContent(res, learningContentService.getAiTrack(req.params.track));
  } catch (error) {
    next(error);
  }
};

const getBookKeys = (req, res, next) => {
  try {
    sendContent(res, learningContentService.getBookKeys(req.params.book));
  } catch (error) {
    next(error);
  }
};

// 200 with `null` when the test has no file of that kind yet, so the client
// can tell "not transcribed" from a bad request.
const getBookFile = (req, res, next) => {
  const { book, kind, testId } = req.params;
  try {
    sendContent(res, learningContentService.getBookFile(book, kind, testId));
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAiTrack,
  getBookKeys,
  getBookFile,
};
