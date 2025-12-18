const notificationService = require('../services/notification.service');

class NotificationController {
  async getNotifications(req, res, next) {
    try {
      const result = await notificationService.getNotifications(req.user.id, req.query);
      res.status(200).json({
        success: true,
        data: result.notifications,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  async sendTestNotification(req, res, next) {
    try {
      const { type, recipient, data } = req.body;
      const notification = await notificationService.sendNotification(
        req.user.id,
        type,
        recipient,
        data
      );
      res.status(200).json({
        success: true,
        message: 'Test notification sent',
        data: notification
      });
    } catch (error) {
      next(error);
    }
  }

  async retryFailed(req, res, next) {
    try {
      await notificationService.retryFailedNotifications();
      res.status(200).json({
        success: true,
        message: 'Retry process initiated'
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new NotificationController();
