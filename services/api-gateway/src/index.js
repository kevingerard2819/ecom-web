require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');

const proxyRoutes = require('./routes/proxy.routes');
const logger = require('./utils/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Compression
app.use(compression());

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: { error: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

// Logging
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'healthy', 
    service: 'api-gateway',
    timestamp: new Date().toISOString()
  });
});

// Service health aggregation
app.get('/health/services', async (req, res) => {
  const services = [
    { name: 'auth', url: process.env.AUTH_SERVICE_URL },
    { name: 'user', url: process.env.USER_SERVICE_URL },
    { name: 'product', url: process.env.PRODUCT_SERVICE_URL },
    { name: 'order', url: process.env.ORDER_SERVICE_URL },
    { name: 'payment', url: process.env.PAYMENT_SERVICE_URL },
    { name: 'notification', url: process.env.NOTIFICATION_SERVICE_URL }
  ];

  const healthChecks = await Promise.all(
    services.map(async (service) => {
      try {
        const response = await fetch(`${service.url}/health`);
        const data = await response.json();
        return { name: service.name, status: 'healthy', ...data };
      } catch (error) {
        return { name: service.name, status: 'unhealthy', error: error.message };
      }
    })
  );

  const allHealthy = healthChecks.every(s => s.status === 'healthy');
  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'healthy' : 'degraded',
    services: healthChecks
  });
});

// Proxy routes to microservices
app.use('/', proxyRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error('Gateway error:', err);
  res.status(500).json({ error: 'Internal gateway error' });
});

app.listen(PORT, () => {
  logger.info(`API Gateway running on port ${PORT}`);
});

module.exports = app;
