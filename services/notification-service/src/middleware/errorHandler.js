const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('Error:', { message: err.message, stack: err.stack });

  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  res.status(500).json({ error: 'Internal server error' });
};

module.exports = { errorHandler };
