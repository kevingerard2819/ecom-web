const orderService = require('../services/order.service');
const { validationResult } = require('express-validator');

class OrderController {
  async createOrder(req, res, next) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
      }

      const order = await orderService.createOrder(req.user.id, req.body);
      res.status(201).json({
        success: true,
        message: 'Order created successfully',
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  async getOrders(req, res, next) {
    try {
      const result = await orderService.getOrders(req.user.id, req.query);
      res.status(200).json({
        success: true,
        data: result.orders,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  async getOrderById(req, res, next) {
    try {
      const order = await orderService.getOrderById(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  async getOrderByNumber(req, res, next) {
    try {
      const order = await orderService.getOrderByNumber(req.params.orderNumber, req.user.id);
      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  async cancelOrder(req, res, next) {
    try {
      const order = await orderService.cancelOrder(req.params.id, req.user.id);
      res.status(200).json({
        success: true,
        message: 'Order cancelled successfully',
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  // Admin endpoints
  async getAllOrders(req, res, next) {
    try {
      const result = await orderService.getAllOrders(req.query);
      res.status(200).json({
        success: true,
        data: result.orders,
        pagination: result.pagination
      });
    } catch (error) {
      next(error);
    }
  }

  async updateOrderStatus(req, res, next) {
    try {
      const { status } = req.body;
      const order = await orderService.updateOrderStatus(req.params.id, status);
      res.status(200).json({
        success: true,
        message: 'Order status updated',
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  async getOrderByIdAdmin(req, res, next) {
    try {
      const order = await orderService.getOrderById(req.params.id);
      res.status(200).json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  }

  // Internal endpoint for payment service
  async updatePaymentStatus(req, res, next) {
    try {
      const { paymentStatus, paymentId } = req.body;
      const order = await orderService.updatePaymentStatus(req.params.id, paymentStatus, paymentId);
      res.status(200).json({
        success: true,
        message: 'Payment status updated',
        data: order
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new OrderController();
