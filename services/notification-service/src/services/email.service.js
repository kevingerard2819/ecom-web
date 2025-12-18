const nodemailer = require('nodemailer');
const Handlebars = require('handlebars');
const logger = require('../utils/logger');

class EmailService {
  constructor() {
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: process.env.SMTP_PORT || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    // Email templates
    this.templates = {
      order_created: {
        subject: 'Order Confirmation - {{orderNumber}}',
        body: `
          <h1>Thank you for your order!</h1>
          <p>Hi {{customerName}},</p>
          <p>Your order <strong>{{orderNumber}}</strong> has been received and is being processed.</p>
          <h3>Order Details:</h3>
          <p>Total: ${{total}}</p>
          <p>We'll send you another email when your order ships.</p>
          <p>Thank you for shopping with us!</p>
        `
      },
      order_confirmed: {
        subject: 'Order Confirmed - {{orderNumber}}',
        body: `
          <h1>Your order is confirmed!</h1>
          <p>Hi {{customerName}},</p>
          <p>Great news! Your order <strong>{{orderNumber}}</strong> has been confirmed and is being prepared.</p>
          <p>We'll notify you when it ships.</p>
        `
      },
      order_shipped: {
        subject: 'Your Order Has Shipped - {{orderNumber}}',
        body: `
          <h1>Your order is on its way!</h1>
          <p>Hi {{customerName}},</p>
          <p>Your order <strong>{{orderNumber}}</strong> has been shipped.</p>
          <p>You can track your package using the tracking information provided.</p>
        `
      },
      order_delivered: {
        subject: 'Order Delivered - {{orderNumber}}',
        body: `
          <h1>Your order has been delivered!</h1>
          <p>Hi {{customerName}},</p>
          <p>Your order <strong>{{orderNumber}}</strong> has been delivered.</p>
          <p>We hope you enjoy your purchase!</p>
        `
      },
      order_cancelled: {
        subject: 'Order Cancelled - {{orderNumber}}',
        body: `
          <h1>Order Cancelled</h1>
          <p>Hi {{customerName}},</p>
          <p>Your order <strong>{{orderNumber}}</strong> has been cancelled.</p>
          <p>If you have any questions, please contact our support team.</p>
        `
      },
      payment_success: {
        subject: 'Payment Successful - {{orderNumber}}',
        body: `
          <h1>Payment Received!</h1>
          <p>Hi {{customerName}},</p>
          <p>We've received your payment of ${{amount}} for order <strong>{{orderNumber}}</strong>.</p>
          <p>Thank you!</p>
        `
      },
      payment_failed: {
        subject: 'Payment Failed - {{orderNumber}}',
        body: `
          <h1>Payment Failed</h1>
          <p>Hi {{customerName}},</p>
          <p>Unfortunately, your payment for order <strong>{{orderNumber}}</strong> was not successful.</p>
          <p>Please try again or use a different payment method.</p>
        `
      },
      welcome: {
        subject: 'Welcome to Our Store!',
        body: `
          <h1>Welcome!</h1>
          <p>Hi {{customerName}},</p>
          <p>Thank you for creating an account with us.</p>
          <p>Start shopping and enjoy our products!</p>
        `
      }
    };
  }

  async sendEmail(to, templateName, data) {
    const template = this.templates[templateName];
    if (!template) {
      throw new Error(`Email template not found: ${templateName}`);
    }

    const subjectTemplate = Handlebars.compile(template.subject);
    const bodyTemplate = Handlebars.compile(template.body);

    const mailOptions = {
      from: process.env.EMAIL_FROM || 'noreply@ecom.com',
      to,
      subject: subjectTemplate(data),
      html: this.wrapInLayout(bodyTemplate(data))
    };

    try {
      // In development, just log instead of sending
      if (process.env.NODE_ENV === 'development' && !process.env.SMTP_USER) {
        logger.info(`[DEV] Email would be sent to ${to}:`, mailOptions.subject);
        return { messageId: 'dev-' + Date.now() };
      }

      const result = await this.transporter.sendMail(mailOptions);
      logger.info(`Email sent to ${to}: ${result.messageId}`);
      return result;
    } catch (error) {
      logger.error(`Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  wrapInLayout(content) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          h1 { color: #2c3e50; }
          .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          ${content}
          <div class="footer">
            <p>This is an automated message from E-Commerce Platform.</p>
            <p>Please do not reply to this email.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

module.exports = new EmailService();
