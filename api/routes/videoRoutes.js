const express = require('express');
const router = express.Router();
const videoController = require('../controllers/videoController');
const { authenticateToken, isAdmin } = require('../middleware/authMiddleware');

// Any signed-in user watches and keeps their own progress.
router.get('/', authenticateToken, videoController.listVideosHandler);
router.get('/:id', authenticateToken, videoController.getVideoHandler);
router.put('/:id/progress', authenticateToken, videoController.saveProgressHandler);

// Curating the library is admin-only.
router.post('/', authenticateToken, isAdmin, videoController.createVideoHandler);
router.patch('/:id', authenticateToken, isAdmin, videoController.updateVideoHandler);
router.delete('/:id', authenticateToken, isAdmin, videoController.deleteVideoHandler);

module.exports = router;
