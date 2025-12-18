const AWS = require('aws-sdk');
const logger = require('../utils/logger');

// Configure AWS
AWS.config.update({
  region: process.env.AWS_REGION || 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
});

const sqs = new AWS.SQS();
const QUEUE_URL = process.env.SQS_ORDER_QUEUE_URL;

class SQSService {
  async sendMessage(message) {
    if (!QUEUE_URL) {
      logger.warn('SQS_ORDER_QUEUE_URL not configured, skipping message');
      return null;
    }

    const params = {
      QueueUrl: QUEUE_URL,
      MessageBody: JSON.stringify(message),
      MessageAttributes: {
        EventType: {
          DataType: 'String',
          StringValue: message.eventType || 'order_event'
        }
      }
    };

    try {
      const result = await sqs.sendMessage(params).promise();
      logger.info(`SQS message sent: ${result.MessageId}`);
      return result;
    } catch (error) {
      logger.error('SQS send error:', error);
      throw error;
    }
  }

  async sendBatchMessages(messages) {
    if (!QUEUE_URL) {
      logger.warn('SQS_ORDER_QUEUE_URL not configured, skipping batch');
      return null;
    }

    const entries = messages.map((msg, index) => ({
      Id: `msg-${index}`,
      MessageBody: JSON.stringify(msg),
      MessageAttributes: {
        EventType: {
          DataType: 'String',
          StringValue: msg.eventType || 'order_event'
        }
      }
    }));

    const params = {
      QueueUrl: QUEUE_URL,
      Entries: entries
    };

    try {
      const result = await sqs.sendMessageBatch(params).promise();
      logger.info(`SQS batch sent: ${result.Successful?.length} successful`);
      return result;
    } catch (error) {
      logger.error('SQS batch send error:', error);
      throw error;
    }
  }
}

module.exports = new SQSService();
