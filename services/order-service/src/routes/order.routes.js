const express = require('express');
const { body } = require('express-validator');
const orderController = require('../controllers/order.controller');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const createOrderValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item required'),
  body('items.*.productId').isUUID().withMessage('Valid product ID required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('shippingAddress').isObject().withMessage('Shipping address required'),
  body('shippingAddress.fullName').notEmpty().withMessage('Full name required'),
  body('shippingAddress.phone').notEmpty().withMessage('Phone required'),
  body('shippingAddress.addressLine1').notEmpty().withMessage('Address required'),
  body('shippingAddress.city').notEmpty().withMessage('City required'),
  body('shippingAddress.state').notEmpty().withMessage('State required'),
  body('shippingAddress.postalCode').notEmpty().withMessage('Postal code required'),
  body('shippingAddress.country').notEmpty().withMessage('Country required'),
  body('billingAddress').optional().isObject(),
  body('notes').optional().isString()
];

const updateStatusValidation = [
  body('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'])
];

// User routes
router.post('/', authenticateToken, createOrderValidation, orderController.createOrder);
router.get('/', authenticateToken, orderController.getOrders);
router.get('/number/:orderNumber', authenticateToken, orderController.getOrderByNumber);
router.get('/:id', authenticateToken, orderController.getOrderById);
router.post('/:id/cancel', authenticateToken, orderController.cancelOrder);

// Admin routes
router.get('/admin/all', authenticateToken, authorizeRoles('admin'), orderController.getAllOrders);
router.get('/admin/:id', authenticateToken, authorizeRoles('admin'), orderController.getOrderByIdAdmin);
router.patch('/admin/:id/status', authenticateToken, authorizeRoles('admin'), updateStatusValidation, orderController.updateOrderStatus);

// Internal service routes (for payment service callback)
router.patch('/internal/:id/payment', orderController.updatePaymentStatus);

module.exports = router;
