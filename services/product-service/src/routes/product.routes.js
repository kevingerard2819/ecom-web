const express = require('express');
const { body } = require('express-validator');
const productController = require('../controllers/product.controller');
const { authenticateToken, authorizeRoles, optionalAuth } = require('../middleware/auth');

const router = express.Router();

const productValidation = [
  body('name').notEmpty().isLength({ max: 255 }).trim(),
  body('price').isFloat({ min: 0 }),
  body('description').optional().trim(),
  body('shortDescription').optional().isLength({ max: 500 }).trim(),
  body('categoryId').optional().isUUID(),
  body('quantity').optional().isInt({ min: 0 }),
  body('compareAtPrice').optional().isFloat({ min: 0 }),
  body('images').optional().isArray(),
  body('tags').optional().isArray(),
  body('isActive').optional().isBoolean(),
  body('isFeatured').optional().isBoolean()
];

// Public routes
router.get('/', optionalAuth, productController.getProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/slug/:slug', productController.getProductBySlug);
router.get('/:id', productController.getProductById);

// Internal service routes (for order service)
router.post('/check-inventory', productController.checkInventory);

// Admin routes
router.post('/', authenticateToken, authorizeRoles('admin'), productValidation, productController.createProduct);
router.put('/:id', authenticateToken, authorizeRoles('admin'), productValidation, productController.updateProduct);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), productController.deleteProduct);
router.patch('/:id/inventory', authenticateToken, authorizeRoles('admin'), productController.updateInventory);

module.exports = router;
