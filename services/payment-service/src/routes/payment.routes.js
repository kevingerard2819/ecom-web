const express = require('express');
const { body } = require('express-validator');
const paymentController = require('../controllers/payment.controller');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const createPaymentValidation = [
  body('orderId').isUUID().withMessage('Valid order ID required'),
  body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be greater than 0'),
  body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('Currency must be 3 characters')
];

const processPaymentValidation = [
  body('paymentMethodData').isObject().withMessage('Payment method data required'),
  body('paymentMethodData.card').optional().isObject(),
  body('paymentMethodData.card.number').optional().isCreditCard()
];

// Webhook (no auth required, uses signature verification)
router.post('/webhook', paymentController.handleWebhook);

// User routes
router.post('/', authenticateToken, createPaymentValidation, paymentController.createPayment);
router.post('/:id/process', authenticateToken, processPaymentValidation, paymentController.processPayment);
router.get('/:id', authenticateToken, paymentController.getPaymentById);
router.get('/order/:orderId', authenticateToken, paymentController.getPaymentByOrderId);
router.post('/:id/cancel', authenticateToken, paymentController.cancelPayment);

// Admin routes
router.get('/admin/all', authenticateToken, authorizeRoles('admin'), paymentController.getAllPayments);
router.get('/admin/:id', authenticateToken, authorizeRoles('admin'), paymentController.getPaymentByIdAdmin);
router.post('/admin/:id/refund', authenticateToken, authorizeRoles('admin'), paymentController.refundPayment);

module.exports = router;
