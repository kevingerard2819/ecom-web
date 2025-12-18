const Payment = require('./Payment');
const Transaction = require('./Transaction');

// Associations
Payment.hasMany(Transaction, { foreignKey: 'paymentId', as: 'transactions' });
Transaction.belongsTo(Payment, { foreignKey: 'paymentId', as: 'payment' });

module.exports = {
  Payment,
  Transaction
};
