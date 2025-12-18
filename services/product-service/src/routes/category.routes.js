const express = require('express');
const { body } = require('express-validator');
const categoryController = require('../controllers/category.controller');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const categoryValidation = [
  body('name').notEmpty().isLength({ max: 100 }).trim(),
  body('description').optional().trim(),
  body('imageUrl').optional().isURL(),
  body('parentId').optional().isUUID(),
  body('isActive').optional().isBoolean()
];

// Public routes
router.get('/', categoryController.getCategories);
router.get('/tree', categoryController.getCategoryTree);
router.get('/slug/:slug', categoryController.getCategoryBySlug);
router.get('/slug/:slug/products', categoryController.getCategoryProducts);
router.get('/:id', categoryController.getCategoryById);

// Admin routes
router.post('/', authenticateToken, authorizeRoles('admin'), categoryValidation, categoryController.createCategory);
router.put('/:id', authenticateToken, authorizeRoles('admin'), categoryValidation, categoryController.updateCategory);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), categoryController.deleteCategory);

module.exports = router;
