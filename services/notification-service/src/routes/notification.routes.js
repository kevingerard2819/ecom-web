const express = require('express');
const notificationController = require('../controllers/notification.controller');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

// User routes
router.get('/', authenticateToken, notificationController.getNotifications);

// Admin routes
router.post('/test', authenticateToken, authorizeRoles('admin'), notificationController.sendTestNotification);
router.post('/retry-failed', authenticateToken, authorizeRoles('admin'), notificationController.retryFailed);

module.exports = router;
