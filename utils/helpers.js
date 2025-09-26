/**
 * Helper utilities
 * Common functions used across the application
 */

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

/**
 * Generate JWT access token
 * @param {Object} payload - Token payload
 * @returns {String} JWT token
 */
const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m'
  });
};

/**
 * Generate JWT refresh token
 * @param {Object} payload - Token payload
 * @returns {String} JWT refresh token
 */
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
  });
};

/**
 * Verify JWT token
 * @param {String} token - JWT token
 * @param {String} secret - JWT secret
 * @returns {Object} Decoded token payload
 */
const verifyToken = (token, secret) => {
  return jwt.verify(token, secret);
};

/**
 * Hash password
 * @param {String} password - Plain text password
 * @returns {String} Hashed password
 */
const hashPassword = async (password) => {
  const saltRounds = 12;
  return await bcrypt.hash(password, saltRounds);
};

/**
 * Compare password with hash
 * @param {String} password - Plain text password
 * @param {String} hashedPassword - Hashed password
 * @returns {Boolean} Password match result
 */
const comparePassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};

/**
 * Generate a random string
 * @param {Number} length - String length
 * @returns {String} Random string
 */
const generateRandomString = (length = 32) => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

/**
 * Sanitize user data for responses
 * @param {Object} user - User object
 * @returns {Object} Sanitized user data
 */
const sanitizeUser = (user) => {
  const userObject = user.toObject ? user.toObject() : user;
  const { password, refreshTokens, ...sanitizedUser } = userObject;
  return sanitizedUser;
};

/**
 * Format error response
 * @param {String} message - Error message
 * @param {Array} errors - Validation errors
 * @returns {Object} Formatted error response
 */
const formatErrorResponse = (message, errors = []) => {
  return {
    success: false,
    message,
    errors,
    timestamp: new Date().toISOString()
  };
};

/**
 * Format success response
 * @param {String} message - Success message
 * @param {Object} data - Response data
 * @returns {Object} Formatted success response
 */
const formatSuccessResponse = (message, data = null) => {
  return {
    success: true,
    message,
    data,
    timestamp: new Date().toISOString()
  };
};

/**
 * Pagination helper
 * @param {Number} page - Current page
 * @param {Number} limit - Items per page
 * @returns {Object} Pagination options
 */
const getPagination = (page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  return {
    skip,
    limit: Math.min(limit, 100) // Max 100 items per page
  };
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  hashPassword,
  comparePassword,
  generateRandomString,
  sanitizeUser,
  formatErrorResponse,
  formatSuccessResponse,
  getPagination
};