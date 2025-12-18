const express = require('express');
const { body } = require('express-validator');
const addressController = require('../controllers/address.controller');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const addressValidation = [
  body('fullName').notEmpty().isLength({ max: 200 }).trim(),
  body('phone').notEmpty().withMessage('Phone is required'),
  body('addressLine1').notEmpty().isLength({ max: 255 }).trim(),
  body('addressLine2').optional().isLength({ max: 255 }).trim(),
  body('city').notEmpty().isLength({ max: 100 }).trim(),
  body('state').notEmpty().isLength({ max: 100 }).trim(),
  body('postalCode').notEmpty().isLength({ max: 20 }).trim(),
  body('country').optional().isLength({ max: 100 }).trim(),
  body('type').optional().isIn(['shipping', 'billing']),
  body('isDefault').optional().isBoolean()
];

router.use(authenticateToken);

router.get('/', addressController.getAddresses);
router.get('/:id', addressController.getAddressById);
router.post('/', addressValidation, addressController.createAddress);
router.put('/:id', addressValidation, addressController.updateAddress);
router.delete('/:id', addressController.deleteAddress);
router.patch('/:id/default', addressController.setDefaultAddress);

module.exports = router;
