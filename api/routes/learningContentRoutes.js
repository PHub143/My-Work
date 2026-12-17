const express = require('express');
const router = express.Router();
const learningContentController = require('../controllers/learningContentController');
const { authenticateToken } = require('../middleware/authMiddleware');

// Study content is for signed-in users only.
router.use(authenticateToken);

router.get('/ai/:track', learningContentController.getAiTrack);
router.get('/:book/keys', learningContentController.getBookKeys);
router.get('/:book/:kind/:testId', learningContentController.getBookFile);

module.exports = router;
