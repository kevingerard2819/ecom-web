const Notification = require('../models/Notification');
const emailService = require('./email.service');
const axios = require('axios');
const logger = require('../utils/logger');

const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:3004';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://localhost:3002';

class NotificationService {
  async processOrderEvent(event) {
    const { orderId, eventType, timestamp } = event;

    try {
      // Get order details
      const orderData = await this.getOrderDetails(orderId);
      
      // Get user email (in real app, fetch from user service)
      const userEmail = orderData.metadata?.email || 'customer@example.com';
      const customerName = orderData.shippingAddress?.fullName || 'Customer';

      // Prepare notification data
      const notificationData = {
        orderNumber: orderData.orderNumber,
        customerName,
        total: orderData.total,
        amount: orderData.total,
        items: orderData.items
      };

      // Send notification
      await this.sendNotification(
        orderData.userId,
        eventType,
        userEmail,
        notificationData
      );

      logger.info(`Notification sent for ${eventType}: order ${orderId}`);
    } catch (error) {
      logger.error(`Failed to process order event ${eventType}:`, error);
      throw error;
    }
  }

  async sendNotification(userId, type, recipient, data) {
    // Create notification record
    const notification = await Notification.create({
      userId,
      type,
      channel: 'email',
      recipient,
      subject: this.getSubject(type, data),
      content: JSON.stringify(data),
      status: 'pending',
      metadata: data
    });

    try {
      // Send email
      const result = await emailService.sendEmail(recipient, type, data);
      
      // Update notification status
      await notification.update({
        status: 'sent',
        sentAt: new Date(),
        metadata: { ...data, messageId: result.messageId }
      });

      return notification;
    } catch (error) {
      // Update notification with failure
      await notification.update({
        status: 'failed',
        failureReason: error.message,
        retryCount: notification.retryCount + 1
      });

      throw error;
    }
  }

  getSubject(type, data) {
    const subjects = {
      order_created: `Order Confirmation - ${data.orderNumber}`,
      order_confirmed: `Order Confirmed - ${data.orderNumber}`,
      order_shipped: `Your Order Has Shipped - ${data.orderNumber}`,
      order_delivered: `Order Delivered - ${data.orderNumber}`,
      order_cancelled: `Order Cancelled - ${data.orderNumber}`,
      payment_success: `Payment Successful - ${data.orderNumber}`,
      payment_failed: `Payment Failed - ${data.orderNumber}`,
      welcome: 'Welcome to Our Store!'
    };
    return subjects[type] || 'Notification';
  }

  async getOrderDetails(orderId) {
    try {
      const response = await axios.get(`${ORDER_SERVICE_URL}/api/orders/admin/${orderId}`, {
        headers: {
          // In production, use service-to-service auth
          'X-Service-Auth': 'notification-service'
        }
      });
      return response.data.data;
    } catch (error) {
      logger.error(`Failed to get order details for ${orderId}:`, error.message);
      // Return minimal data if order service unavailable
      return {
        id: orderId,
        orderNumber: 'UNKNOWN',
        total: 0,
        shippingAddress: { fullName: 'Customer' },
        items: []
      };
    }
  }

  async getNotifications(userId, query) {
    const { page = 1, limit = 20, type, status } = query;
    const offset = (page - 1) * limit;

    const where = { userId };
    if (type) where.type = type;
    if (status) where.status = status;

    const { count, rows } = await Notification.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    return {
      notifications: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }

  async retryFailedNotifications() {
    const failedNotifications = await Notification.findAll({
      where: {
        status: 'failed',
        retryCount: { [require('sequelize').Op.lt]: 3 }
      },
      limit: 10
    });

    for (const notification of failedNotifications) {
      try {
        await emailService.sendEmail(
          notification.recipient,
          notification.type,
          notification.metadata
        );

        await notification.update({
          status: 'sent',
          sentAt: new Date()
        });

        logger.info(`Retry successful for notification ${notification.id}`);
      } catch (error) {
        await notification.update({
          retryCount: notification.retryCount + 1,
          failureReason: error.message
        });
        logger.error(`Retry failed for notification ${notification.id}:`, error);
      }
    }
  }
}

module.exports = new NotificationService();
