const express = require('express');
const { createProxyMiddleware } = require('http-proxy-middleware');
const rateLimit = require('express-rate-limit');
const logger = require('../utils/logger');

const router = express.Router();

// Service URLs
const services = {
  auth: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
  user: process.env.USER_SERVICE_URL || 'http://localhost:3002',
  product: process.env.PRODUCT_SERVICE_URL || 'http://localhost:3003',
  order: process.env.ORDER_SERVICE_URL || 'http://localhost:3004',
  payment: process.env.PAYMENT_SERVICE_URL || 'http://localhost:3005',
  notification: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3006'
};

// Proxy options factory
const createProxyOptions = (target, pathRewrite = {}) => ({
  target,
  changeOrigin: true,
  pathRewrite,
  onProxyReq: (proxyReq, req) => {
    // Forward original IP
    proxyReq.setHeader('X-Forwarded-For', req.ip);
    proxyReq.setHeader('X-Request-ID', req.headers['x-request-id'] || Date.now().toString());
  },
  onProxyRes: (proxyRes, req) => {
    logger.info(`Proxied ${req.method} ${req.originalUrl} -> ${proxyRes.statusCode}`);
  },
  onError: (err, req, res) => {
    logger.error(`Proxy error for ${req.originalUrl}:`, err.message);
    res.status(503).json({ error: 'Service temporarily unavailable' });
  }
});

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { error: 'Too many authentication attempts' }
});

// Auth Service
router.use('/api/auth', authLimiter, createProxyMiddleware(createProxyOptions(services.auth)));

// User Service
router.use('/api/users', createProxyMiddleware(createProxyOptions(services.user)));

// Product Service
router.use('/api/products', createProxyMiddleware(createProxyOptions(services.product)));
router.use('/api/categories', createProxyMiddleware(createProxyOptions(services.product)));

// Order Service
router.use('/api/orders', createProxyMiddleware(createProxyOptions(services.order)));

// Payment Service
router.use('/api/payments', createProxyMiddleware(createProxyOptions(services.payment)));

// Notification Service
router.use('/api/notifications', createProxyMiddleware(createProxyOptions(services.notification)));

module.exports = router;
