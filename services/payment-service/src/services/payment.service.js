const { Payment, Transaction } = require('../models');
const { sequelize } = require('../config/database');
const stripeService = require('./stripe.mock');
const axios = require('axios');
const logger = require('../utils/logger');

const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://localhost:3004';

class PaymentService {
  async createPayment(userId, orderId, amount, currency = 'USD') {
    const transaction = await sequelize.transaction();

    try {
      // Check if payment already exists for this order
      const existingPayment = await Payment.findOne({
        where: { orderId, status: ['pending', 'processing', 'succeeded'] }
      });

      if (existingPayment) {
        if (existingPayment.status === 'succeeded') {
          const error = new Error('Order already paid');
          error.statusCode = 400;
          throw error;
        }
        // Return existing pending payment
        await transaction.rollback();
        return existingPayment;
      }

      // Create Stripe payment intent
      const paymentIntent = await stripeService.createPaymentIntent(amount, currency, {
        orderId,
        userId
      });

      // Create payment record
      const payment = await Payment.create({
        orderId,
        userId,
        amount,
        currency,
        status: 'pending',
        stripePaymentIntentId: paymentIntent.id,
        metadata: {
          clientSecret: paymentIntent.client_secret
        }
      }, { transaction });

      await transaction.commit();
      logger.info(`Payment created: ${payment.id} for order ${orderId}`);

      return {
        ...payment.toJSON(),
        clientSecret: paymentIntent.client_secret
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async processPayment(paymentId, paymentMethodData) {
    const payment = await Payment.findByPk(paymentId);

    if (!payment) {
      const error = new Error('Payment not found');
      error.statusCode = 404;
      throw error;
    }

    if (payment.status !== 'pending') {
      const error = new Error(`Payment cannot be processed. Current status: ${payment.status}`);
      error.statusCode = 400;
      throw error;
    }

    const dbTransaction = await sequelize.transaction();

    try {
      // Update status to processing
      await payment.update({ status: 'processing' }, { transaction: dbTransaction });

      // Confirm payment with Stripe
      const paymentIntent = await stripeService.confirmPaymentIntent(
        payment.stripePaymentIntentId,
        paymentMethodData
      );

      // Update payment record
      await payment.update({
        status: 'succeeded',
        stripeChargeId: paymentIntent.latest_charge,
        cardLast4: paymentIntent.payment_method?.card?.last4,
        cardBrand: paymentIntent.payment_method?.card?.brand,
        processedAt: new Date()
      }, { transaction: dbTransaction });

      // Create transaction record
      await Transaction.create({
        paymentId: payment.id,
        type: 'charge',
        amount: payment.amount,
        currency: payment.currency,
        status: 'succeeded',
        stripeTransactionId: paymentIntent.latest_charge
      }, { transaction: dbTransaction });

      await dbTransaction.commit();

      // Update order payment status (async, don't wait)
      this.updateOrderPaymentStatus(payment.orderId, 'paid', payment.id).catch(err =>
        logger.error('Failed to update order payment status:', err)
      );

      logger.info(`Payment ${paymentId} succeeded`);
      return payment;
    } catch (error) {
      await dbTransaction.rollback();

      // Update payment status to failed
      await payment.update({
        status: 'failed',
        failureReason: error.message || 'Payment processing failed'
      });

      // Update order payment status
      this.updateOrderPaymentStatus(payment.orderId, 'failed').catch(err =>
        logger.error('Failed to update order payment status:', err)
      );

      logger.error(`Payment ${paymentId} failed:`, error);
      throw error;
    }
  }

  async getPaymentById(paymentId, userId = null) {
    const where = { id: paymentId };
    if (userId) where.userId = userId;

    const payment = await Payment.findOne({
      where,
      include: [{ model: Transaction, as: 'transactions' }]
    });

    if (!payment) {
      const error = new Error('Payment not found');
      error.statusCode = 404;
      throw error;
    }

    return payment;
  }

  async getPaymentByOrderId(orderId, userId = null) {
    const where = { orderId };
    if (userId) where.userId = userId;

    const payment = await Payment.findOne({
      where,
      include: [{ model: Transaction, as: 'transactions' }],
      order: [['createdAt', 'DESC']]
    });

    if (!payment) {
      const error = new Error('Payment not found');
      error.statusCode = 404;
      throw error;
    }

    return payment;
  }

  async refundPayment(paymentId, amount = null, reason = null) {
    const payment = await Payment.findByPk(paymentId);

    if (!payment) {
      const error = new Error('Payment not found');
      error.statusCode = 404;
      throw error;
    }

    if (payment.status !== 'succeeded') {
      const error = new Error('Only succeeded payments can be refunded');
      error.statusCode = 400;
      throw error;
    }

    const refundAmount = amount || parseFloat(payment.amount);
    const maxRefundable = parseFloat(payment.amount) - parseFloat(payment.refundedAmount);

    if (refundAmount > maxRefundable) {
      const error = new Error(`Maximum refundable amount is ${maxRefundable}`);
      error.statusCode = 400;
      throw error;
    }

    const dbTransaction = await sequelize.transaction();

    try {
      // Process refund with Stripe
      const refund = await stripeService.createRefund(
        payment.stripeChargeId,
        Math.round(refundAmount * 100)
      );

      // Update payment
      const newRefundedAmount = parseFloat(payment.refundedAmount) + refundAmount;
      const isFullRefund = newRefundedAmount >= parseFloat(payment.amount);

      await payment.update({
        refundedAmount: newRefundedAmount,
        status: isFullRefund ? 'refunded' : payment.status
      }, { transaction: dbTransaction });

      // Create refund transaction
      await Transaction.create({
        paymentId: payment.id,
        type: 'refund',
        amount: refundAmount,
        currency: payment.currency,
        status: 'succeeded',
        stripeTransactionId: refund.id,
        metadata: { reason }
      }, { transaction: dbTransaction });

      await dbTransaction.commit();

      // Update order if fully refunded
      if (isFullRefund) {
        this.updateOrderPaymentStatus(payment.orderId, 'refunded').catch(err =>
          logger.error('Failed to update order payment status:', err)
        );
      }

      logger.info(`Refund processed for payment ${paymentId}: ${refundAmount}`);
      return payment;
    } catch (error) {
      await dbTransaction.rollback();
      throw error;
    }
  }

  async cancelPayment(paymentId, userId = null) {
    const where = { id: paymentId };
    if (userId) where.userId = userId;

    const payment = await Payment.findOne({ where });

    if (!payment) {
      const error = new Error('Payment not found');
      error.statusCode = 404;
      throw error;
    }

    if (payment.status !== 'pending') {
      const error = new Error('Only pending payments can be cancelled');
      error.statusCode = 400;
      throw error;
    }

    // Cancel Stripe payment intent
    await stripeService.cancelPaymentIntent(payment.stripePaymentIntentId);

    await payment.update({ status: 'cancelled' });
    logger.info(`Payment ${paymentId} cancelled`);

    return payment;
  }

  async updateOrderPaymentStatus(orderId, paymentStatus, paymentId = null) {
    try {
      await axios.patch(`${ORDER_SERVICE_URL}/api/orders/internal/${orderId}/payment`, {
        paymentStatus,
        paymentId
      });
    } catch (error) {
      logger.error(`Failed to update order ${orderId} payment status:`, error.message);
      throw error;
    }
  }

  async handleWebhook(event) {
    logger.info(`Webhook received: ${event.type}`);

    switch (event.type) {
      case 'payment_intent.succeeded':
        // Handle successful payment
        break;
      case 'payment_intent.payment_failed':
        // Handle failed payment
        break;
      case 'charge.refunded':
        // Handle refund
        break;
      default:
        logger.info(`Unhandled webhook event: ${event.type}`);
    }

    return { received: true };
  }

  // Admin methods
  async getAllPayments(query) {
    const { page = 1, limit = 20, status, userId } = query;
    const offset = (page - 1) * limit;

    const where = {};
    if (status) where.status = status;
    if (userId) where.userId = userId;

    const { count, rows } = await Payment.findAndCountAll({
      where,
      include: [{ model: Transaction, as: 'transactions' }],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset
    });

    return {
      payments: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        totalPages: Math.ceil(count / limit)
      }
    };
  }
}

module.exports = new PaymentService();
