const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('Error:', { message: err.message, stack: err.stack });

  if (err.name === 'SequelizeValidationError') {
    const errors = err.errors.map(e => ({ field: e.path, message: e.message }));
    return res.status(400).json({ error: 'Validation failed', details: errors });
  }

  if (err.statusCode) {
    const response = { error: err.message };
    if (err.details) response.details = err.details;
    return res.status(err.statusCode).json(response);
  }

  res.status(500).json({ error: 'Internal server error' });
};

module.exports = { errorHandler };
