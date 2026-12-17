const express = require('express');
const router = express.Router();
const fileRoutes = require('./fileRoutes');
const configRoutes = require('./configRoutes');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const learningRoutes = require('./learningRoutes');
const learningContentRoutes = require('./learningContentRoutes');
const feedbackRoutes = require('./feedbackRoutes');
const ybmAssetRoutes = require('./ybmAssetRoutes');
const hackerAssetRoutes = require('./hackerAssetRoutes');
const mailRoutes = require('./mailRoutes');
const videoRoutes = require('./videoRoutes');

// Public health check for uptime monitoring (e.g. UptimeRobot); no DB or Drive access
router.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// Mount file-related routes
router.use('/', fileRoutes);

// Mount configuration and authentication routes
router.use('/config', configRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/learning', learningRoutes);
router.use('/learning-content', learningContentRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/mail', mailRoutes);
router.use('/videos', videoRoutes);
router.use('/', ybmAssetRoutes);
router.use('/', hackerAssetRoutes);

module.exports = router;
