const { Order, OrderItem } = require('../models');
const { sequelize } = require('../config/database');
const axios = require('axios');
const logger = require('../utils/logger');
const sqsService = require('./sqs.service');

const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:3003';
const PAYMENT_SERVICE_URL = process.env.PAYMENT_SERVICE_URL || 'http://localhost:3005';

class OrderService {
  async createOrder(userId, orderData) {
    const transaction = await sequelize.transaction();

    try {
      const { items, shippingAddress, billingAddress, notes } = orderData;

      // Validate and get product details
      const productDetails = await this.validateAndGetProducts(items);
      
      // Check inventory
      await this.checkInventory(items);

      // Calculate totals
      const subtotal = productDetails.reduce((sum, item) => sum + item.totalPrice, 0);
      const tax = subtotal * 0.08; // 8% tax
      const shippingCost = subtotal > 100 ? 0 : 10; // Free shipping over $100
      const total = subtotal + tax + shippingCost;

      // Create order
      const order = await Order.create({
        userId,
        subtotal,
        tax,
        shippingCost,
        total,
        shippingAddress,
        billingAddress: billingAddress || shippingAddress,
        notes
      }, { transaction });

      // Create order items
      const orderItems = productDetails.map(item => ({
        orderId: order.id,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        productImage: item.productImage,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice: item.totalPrice
      }));

      await OrderItem.bulkCreate(orderItems, { transaction });

      await transaction.commit();

      logger.info(`Order created: ${order.orderNumber}`);

      // Send notification (async, don't wait)
      this.sendOrderNotification(order.id, 'order_created').catch(err => 
        logger.error('Failed to send notification:', err)
      );

      return this.getOrderById(order.id, userId);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async validateAndGetProducts(items) {
    const productDetails = [];

    for (const item of items) {
      try {
        const response = await axios.get(`${PRODUCT_SERVICE_URL}/api/products/${item.productId}`);
        const product = response.data.data;

        if (!product.isActive) {
          throw new Error(`Product ${product.name} is not available`);
        }

        productDetails.push({
          productId: product.id,
          productName: product.name,
          productSku: product.sku,
          productImage: product.images?.[0] || null,
          quantity: item.quantity,
          unitPrice: parseFloat(product.price),
          totalPrice: parseFloat(product.price) * item.quantity
        });
      } catch (error) {
        if (error.response?.status === 404) {
          const err = new Error(`Product not found: ${item.productId}`);
          err.statusCode = 400;
          throw err;
        }
        throw error;
      }
    }

    return productDetails;
  }

  async checkInventory(items) {
    try {
      const response = await axios.post(`${PRODUCT_SERVICE_URL}/api/products/check-inventory`, { items });
      const results = response.data.data;

      const outOfStock = results.filter(r => !r.inStock);
      if (outOfStock.length > 0) {
        const error = new Error('Some items are out of stock');
        error.statusCode = 400;
        error.details = outOfStock;
        throw error;
      }
    } catch (error) {
      if (error.statusCode) throw error;
      logger.warn('Inventory check failed, proceeding anyway:', error.message);
    }
  }

  async getOrders(userId, query) {
    const { page = 1, limit = 10, status } = query;
    const offset = (page - 1) * limit;

    const where = { userId };
    if (status) where.status = status;

    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    return {
      orders: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }

  async getOrderById(orderId, userId) {
    const where = { id: orderId };
    if (userId) where.userId = userId;

    const order = await Order.findOne({
      where,
      include: [{ model: OrderItem, as: 'items' }]
    });

    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }

    return order;
  }

  async getOrderByNumber(orderNumber, userId) {
    const where = { orderNumber };
    if (userId) where.userId = userId;

    const order = await Order.findOne({
      where,
      include: [{ model: OrderItem, as: 'items' }]
    });

    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }

    return order;
  }

  async updateOrderStatus(orderId, status, userId = null) {
    const order = await this.getOrderById(orderId, userId);

    // Validate status transition
    const validTransitions = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['processing', 'cancelled'],
      processing: ['shipped', 'cancelled'],
      shipped: ['delivered'],
      delivered: ['refunded'],
      cancelled: [],
      refunded: []
    };

    if (!validTransitions[order.status]?.includes(status)) {
      const error = new Error(`Cannot transition from ${order.status} to ${status}`);
      error.statusCode = 400;
      throw error;
    }

    await order.update({ status });
    logger.info(`Order ${order.orderNumber} status updated to ${status}`);

    // Send notification
    this.sendOrderNotification(order.id, `order_${status}`).catch(err =>
      logger.error('Failed to send notification:', err)
    );

    return order;
  }

  async updatePaymentStatus(orderId, paymentStatus, paymentId = null) {
    const order = await Order.findByPk(orderId);

    if (!order) {
      const error = new Error('Order not found');
      error.statusCode = 404;
      throw error;
    }

    const updateData = { paymentStatus };
    if (paymentId) updateData.paymentId = paymentId;

    // Auto-confirm order when payment is successful
    if (paymentStatus === 'paid' && order.status === 'pending') {
      updateData.status = 'confirmed';
    }

    await order.update(updateData);
    logger.info(`Order ${order.orderNumber} payment status updated to ${paymentStatus}`);

    return order;
  }

  async cancelOrder(orderId, userId) {
    const order = await this.getOrderById(orderId, userId);

    if (!['pending', 'confirmed'].includes(order.status)) {
      const error = new Error('Order cannot be cancelled at this stage');
      error.statusCode = 400;
      throw error;
    }

    await order.update({ status: 'cancelled' });
    logger.info(`Order ${order.orderNumber} cancelled`);

    // Send notification
    this.sendOrderNotification(order.id, 'order_cancelled').catch(err =>
      logger.error('Failed to send notification:', err)
    );

    return order;
  }

  async sendOrderNotification(orderId, eventType) {
    try {
      await sqsService.sendMessage({
        orderId,
        eventType,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error('Failed to send SQS message:', error);
    }
  }

  // Admin methods
  async getAllOrders(query) {
    const { page = 1, limit = 20, status, userId } = query;
    const offset = (page - 1) * limit;

    const where = {};
    if (status) where.status = status;
    if (userId) where.userId = userId;

    const { count, rows } = await Order.findAndCountAll({
      where,
      include: [{ model: OrderItem, as: 'items' }],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    return {
      orders: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }
}

module.exports = new OrderService();
