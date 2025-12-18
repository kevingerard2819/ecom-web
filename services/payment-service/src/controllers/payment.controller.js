const paymentService = require('../services/payment.service');
const { validationResult } = require('express-validator');

class PaymentController {
  async createPayment(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { orderId, amount, currency } = req.body;
      const payment = await paymentService.createPayment(req.user.id, orderId, amount, currency);

      res.status(201).json({
        success: true,
        message: 'Payment initiated',
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }

  async processPayment(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const { paymentMethodData } = req.body;
      const payment = await paymentService.processPayment(req.params.id, paymentMethodData);

      res.status(200).json({
        success: true,
        message: 'Payment processed successfully',
        data: payment
      });
    } catch (error) {
      // Handle Stripe-like errors
      if (error.type === 'card_error') {
        return res.status(400).json({
          success: false,
          error: error.message,
          code: error.code
        });
      }
      next(error);
    }
  }

  async getPaymentById(req, res, next) {
    try {
      const payment = await paymentService.getPaymentById(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentByOrderId(req, res, next) {
    try {
      const payment = await paymentService.getPaymentByOrderId(req.params.orderId, req.user.id);
      res.status(200).json({
        success: true,
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }

  async cancelPayment(req, res, next) {
    try {
      const payment = await paymentService.cancelPayment(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        message: 'Payment cancelled',
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }

  async refundPayment(req, res, next) {
    try {
      const { amount, reason } = req.body;
      const payment = await paymentService.refundPayment(req.params.id, amount, reason);
      res.status(200).json({
        success: true,
        message: 'Refund processed',
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }

  async handleWebhook(req, res, next) {
    try {
      // In production, verify webhook signature
      const event = JSON.parse(req.body);
      const result = await paymentService.handleWebhook(event);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  // Admin endpoints
  async getAllPayments(req, res, next) {
    try {
      const result = await paymentService.getAllPayments(req.query);
      res.status(200).json({
        success: true,
        data: result.payments,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  async getPaymentByIdAdmin(req, res, next) {
    try {
      const payment = await paymentService.getPaymentById(req.params.id);
      res.status(200).json({
        success: true,
        data: payment
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PaymentController();
