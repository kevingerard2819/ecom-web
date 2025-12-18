const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Payment = sequelize.define('Payment', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true
  },
  orderId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'order_id'
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id'
  },
  amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  currency: {
    type: DataTypes.STRING(3),
    defaultValue: 'USD'
  },
  status: {
    type: DataTypes.ENUM(
      'pending',
      'processing',
      'succeeded',
      'failed',
      'cancelled',
      'refunded'
    ),
    defaultValue: 'pending'
  },
  paymentMethod: {
    type: DataTypes.ENUM('card', 'bank_transfer', 'wallet'),
    defaultValue: 'card',
    field: 'payment_method'
  },
  stripePaymentIntentId: {
    type: DataTypes.STRING(255),
    field: 'stripe_payment_intent_id'
  },
  stripeChargeId: {
    type: DataTypes.STRING(255),
    field: 'stripe_charge_id'
  },
  cardLast4: {
    type: DataTypes.STRING(4),
    field: 'card_last4'
  },
  cardBrand: {
    type: DataTypes.STRING(20),
    field: 'card_brand'
  },
  failureReason: {
    type: DataTypes.TEXT,
    field: 'failure_reason'
  },
  refundedAmount: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'refunded_amount'
  },
  metadata: {
    type: DataTypes.JSONB,
    defaultValue: {}
  },
  processedAt: {
    type: DataTypes.DATE,
    field: 'processed_at'
  }
}, {
  tableName: 'payments'
});

module.exports = Payment;
