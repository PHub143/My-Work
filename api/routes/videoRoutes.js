const express = require('express');
const router = express.Router();
const videoController = require('../controllers/videoController');
const { authenticateToken } = require('../middleware/authMiddleware');

// Any signed-in user watches, keeps their own progress, and manages their own
// list. The controller lets only admins change the shared library.
router.get('/', authenticateToken, videoController.listVideosHandler);
router.get('/:id', authenticateToken, videoController.getVideoHandler);
router.put('/:id/progress', authenticateToken, videoController.saveProgressHandler);
router.post('/', authenticateToken, videoController.createVideoHandler);
router.patch('/:id', authenticateToken, videoController.updateVideoHandler);
router.delete('/:id', authenticateToken, videoController.deleteVideoHandler);

module.exports = router;
