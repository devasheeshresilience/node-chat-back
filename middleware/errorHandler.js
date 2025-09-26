/**
 * Error Handling Middleware
 * Centralized error handling for the application
 */

const { formatErrorResponse } = require('../utils/helpers');

/**
 * Not Found middleware
 * Handles 404 errors for undefined routes
 */
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

/**
 * Global Error Handler
 * Handles all errors and sends appropriate responses
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log error details
  console.error('Error:', {
    message: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Default error response
  let response = {
    success: false,
    message: error.message || 'Server Error',
    timestamp: new Date().toISOString()
  };

  // Mongoose bad ObjectId
  if (err.name === 'CastError') {
    response.message = 'Invalid ID format';
    return res.status(400).json(response);
  }

  // Mongoose duplicate field error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const value = err.keyValue[field];
    response.message = `${field.charAt(0).toUpperCase() + field.slice(1)} '${value}' already exists`;
    return res.status(409).json(response);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(error => ({
      field: error.path,
      message: error.message,
      value: error.value
    }));
    
    response.message = 'Validation failed';
    response.errors = errors;
    return res.status(400).json(response);
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    response.message = 'Invalid token';
    return res.status(401).json(response);
  }

  if (err.name === 'TokenExpiredError') {
    response.message = 'Token expired';
    return res.status(401).json(response);
  }

  // Multer errors (file upload)
  if (err.code === 'LIMIT_FILE_SIZE') {
    response.message = 'File too large';
    return res.status(413).json(response);
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    response.message = 'Too many files or unexpected field name';
    return res.status(400).json(response);
  }

  // Rate limit error
  if (err.name === 'RateLimitError') {
    response.message = 'Too many requests, please try again later';
    return res.status(429).json(response);
  }

  // MongoDB connection errors
  if (err.name === 'MongoNetworkError' || err.name === 'MongoTimeoutError') {
    response.message = 'Database connection error';
    return res.status(503).json(response);
  }

  // Custom application errors
  if (err.isOperational) {
    response.message = err.message;
    return res.status(err.statusCode || 400).json(response);
  }

  // Production vs Development error responses
  if (process.env.NODE_ENV === 'production') {
    // Don't leak error details in production
    response.message = 'Something went wrong';
  } else {
    // Include stack trace in development
    response.stack = err.stack;
    response.error = err;
  }

  // Default to 500 server error
  const statusCode = error.statusCode || 500;
  res.status(statusCode).json(response);
};

/**
 * Async error wrapper
 * Wraps async functions to catch errors and pass them to error handler
 */
const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Custom error class for operational errors
 */
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Handle unhandled promise rejections
 */
process.on('unhandledRejection', (err, promise) => {
  console.error('Unhandled Promise Rejection:', {
    error: err.message,
    stack: err.stack,
    promise: promise
  });
  
  // Close server & exit process
  if (process.env.NODE_ENV === 'production') {
    process.exit(1);
  }
});

/**
 * Handle uncaught exceptions
 */
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', {
    error: err.message,
    stack: err.stack
  });
  
  // Close server & exit process
  process.exit(1);
});

module.exports = {
  errorHandler,
  notFound,
  asyncHandler,
  AppError
};