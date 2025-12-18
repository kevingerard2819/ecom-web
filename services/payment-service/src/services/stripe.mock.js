const { v4: uuidv4 } = require('uuid');
const logger = require('../utils/logger');

/**
 * Mock Stripe Service
 * Simulates Stripe API for development/testing
 * Replace with real Stripe SDK in production
 */
class MockStripeService {
  constructor() {
    this.paymentIntents = new Map();
    this.charges = new Map();
  }

  async createPaymentIntent(amount, currency, metadata = {}) {
    // Simulate API delay
    await this.delay(100);

    const paymentIntent = {
      id: `pi_${uuidv4().replace(/-/g, '')}`,
      object: 'payment_intent',
      amount: Math.round(amount * 100), // Stripe uses cents
      currency: currency.toLowerCase(),
      status: 'requires_payment_method',
      client_secret: `pi_${uuidv4()}_secret_${uuidv4()}`,
      metadata,
      created: Date.now(),
      livemode: false
    };

    this.paymentIntents.set(paymentIntent.id, paymentIntent);
    logger.info(`Mock: Created payment intent ${paymentIntent.id}`);
    
    return paymentIntent;
  }

  async confirmPaymentIntent(paymentIntentId, paymentMethodData) {
    await this.delay(200);

    const paymentIntent = this.paymentIntents.get(paymentIntentId);
    if (!paymentIntent) {
      throw new Error('Payment intent not found');
    }

    // Simulate different outcomes based on card number
    const cardNumber = paymentMethodData.card?.number || '4242424242424242';
    const last4 = cardNumber.slice(-4);

    // Test card numbers for different scenarios
    if (cardNumber.startsWith('4000000000000002')) {
      // Card declined
      paymentIntent.status = 'requires_payment_method';
      paymentIntent.last_payment_error = {
        code: 'card_declined',
        message: 'Your card was declined.'
      };
      this.paymentIntents.set(paymentIntentId, paymentIntent);
      throw { type: 'card_error', code: 'card_declined', message: 'Your card was declined.' };
    }

    if (cardNumber.startsWith('4000000000009995')) {
      // Insufficient funds
      paymentIntent.status = 'requires_payment_method';
      this.paymentIntents.set(paymentIntentId, paymentIntent);
      throw { type: 'card_error', code: 'insufficient_funds', message: 'Insufficient funds.' };
    }

    // Success case
    paymentIntent.status = 'succeeded';
    paymentIntent.payment_method = {
      id: `pm_${uuidv4().replace(/-/g, '')}`,
      card: {
        brand: this.getCardBrand(cardNumber),
        last4,
        exp_month: paymentMethodData.card?.exp_month || 12,
        exp_year: paymentMethodData.card?.exp_year || 2025
      }
    };

    // Create charge
    const charge = {
      id: `ch_${uuidv4().replace(/-/g, '')}`,
      object: 'charge',
      amount: paymentIntent.amount,
      currency: paymentIntent.currency,
      payment_intent: paymentIntentId,
      status: 'succeeded',
      paid: true,
      payment_method_details: {
        card: paymentIntent.payment_method.card
      },
      created: Date.now()
    };

    this.charges.set(charge.id, charge);
    paymentIntent.latest_charge = charge.id;
    this.paymentIntents.set(paymentIntentId, paymentIntent);

    logger.info(`Mock: Payment intent ${paymentIntentId} succeeded`);
    return paymentIntent;
  }

  async createRefund(chargeId, amount = null) {
    await this.delay(150);

    const charge = this.charges.get(chargeId);
    if (!charge) {
      throw new Error('Charge not found');
    }

    const refundAmount = amount || charge.amount;
    
    const refund = {
      id: `re_${uuidv4().replace(/-/g, '')}`,
      object: 'refund',
      amount: refundAmount,
      charge: chargeId,
      currency: charge.currency,
      status: 'succeeded',
      created: Date.now()
    };

    logger.info(`Mock: Created refund ${refund.id} for charge ${chargeId}`);
    return refund;
  }

  async retrievePaymentIntent(paymentIntentId) {
    await this.delay(50);
    
    const paymentIntent = this.paymentIntents.get(paymentIntentId);
    if (!paymentIntent) {
      throw new Error('Payment intent not found');
    }
    
    return paymentIntent;
  }

  async cancelPaymentIntent(paymentIntentId) {
    await this.delay(100);

    const paymentIntent = this.paymentIntents.get(paymentIntentId);
    if (!paymentIntent) {
      throw new Error('Payment intent not found');
    }

    if (paymentIntent.status === 'succeeded') {
      throw new Error('Cannot cancel a succeeded payment intent');
    }

    paymentIntent.status = 'canceled';
    this.paymentIntents.set(paymentIntentId, paymentIntent);

    logger.info(`Mock: Cancelled payment intent ${paymentIntentId}`);
    return paymentIntent;
  }

  getCardBrand(cardNumber) {
    if (cardNumber.startsWith('4')) return 'visa';
    if (cardNumber.startsWith('5')) return 'mastercard';
    if (cardNumber.startsWith('37')) return 'amex';
    if (cardNumber.startsWith('6')) return 'discover';
    return 'unknown';
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = new MockStripeService();
