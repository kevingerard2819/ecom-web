const AWS = require('aws-sdk');
const notificationService = require('./notification.service');
const logger = require('../utils/logger');

AWS.config.update({
  region: process.env.AWS_REGION || 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

const sqs = new AWS.SQS();
const QUEUE_URL = process.env.SQS_ORDER_QUEUE_URL;

class SQSConsumer {
  constructor() {
    this.isRunning = false;
    this.pollInterval = 5000; // 5 seconds
  }

  start() {
    if (!QUEUE_URL) {
      logger.warn('SQS_ORDER_QUEUE_URL not configured, consumer not started');
      return;
    }

    this.isRunning = true;
    this.poll();
    logger.info('SQS Consumer started');
  }

  stop() {
    this.isRunning = false;
    logger.info('SQS Consumer stopped');
  }

  async poll() {
    while (this.isRunning) {
      try {
        await this.receiveMessages();
      } catch (error) {
        logger.error('SQS polling error:', error);
      }
      
      // Wait before next poll
      await this.delay(this.pollInterval);
    }
  }

  async receiveMessages() {
    const params = {
      QueueUrl: QUEUE_URL,
      MaxNumberOfMessages: 10,
      WaitTimeSeconds: 20, // Long polling
      MessageAttributeNames: ['All']
    };

    try {
      const data = await sqs.receiveMessage(params).promise();
      
      if (data.Messages && data.Messages.length > 0) {
        logger.info(`Received ${data.Messages.length} messages from SQS`);
        
        for (const message of data.Messages) {
          await this.processMessage(message);
        }
      }
    } catch (error) {
      logger.error('Error receiving SQS messages:', error);
    }
  }

  async processMessage(message) {
    try {
      const body = JSON.parse(message.Body);
      logger.info(`Processing message: ${body.eventType} for order ${body.orderId}`);

      // Process based on event type
      await notificationService.processOrderEvent(body);

      // Delete message from queue
      await this.deleteMessage(message.ReceiptHandle);
      logger.info(`Message processed and deleted: ${message.MessageId}`);
    } catch (error) {
      logger.error(`Error processing message ${message.MessageId}:`, error);
      // Message will return to queue after visibility timeout
    }
  }

  async deleteMessage(receiptHandle) {
    const params = {
      QueueUrl: QUEUE_URL,
      ReceiptHandle: receiptHandle
    };

    await sqs.deleteMessage(params).promise();
  }

  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = new SQSConsumer();
