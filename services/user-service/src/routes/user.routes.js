const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/user.controller');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const profileValidation = [
  body('firstName').optional().isLength({ max: 100 }).trim(),
  body('lastName').optional().isLength({ max: 100 }).trim(),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('dateOfBirth').optional().isDate().withMessage('Invalid date format'),
  body('avatarUrl').optional().isURL().withMessage('Invalid URL')
];

router.get('/profile', authenticateToken, userController.getProfile);
router.put('/profile', authenticateToken, profileValidation, userController.updateProfile);
router.delete('/profile', authenticateToken, userController.deleteProfile);

module.exports = router;
