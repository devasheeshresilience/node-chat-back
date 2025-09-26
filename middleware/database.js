/**
 * Database Middleware
 * Middleware to check database connectivity
 */

const { isDBConnected } = require('../utils/database');

// Middleware to check if database is available
const requireDatabase = (req, res, next) => {
  if (!isDBConnected()) {
    return res.status(503).json({
      error: 'Database unavailable',
      message: 'This feature requires database connectivity. Please check your MongoDB connection.',
      status: 503
    });
  }
  next();
};

module.exports = {
  requireDatabase
};