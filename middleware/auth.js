/**
 * Authentication Middleware
 * JWT token verification and user authentication
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { formatErrorResponse } = require('../utils/helpers');

/**
 * Verify JWT access token
 */
const authenticateToken = async (req, res, next) => {
  try {
    // Get token from header
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json(
        formatErrorResponse('Access token is required')
      );
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database
    const user = await User.findById(decoded.userId).select('-password -refreshTokens');
    
    if (!user || !user.isActive) {
      return res.status(401).json(
        formatErrorResponse('Invalid token or user not found')
      );
    }

    // Update last seen
    user.updateLastSeen();

    // Add user to request object
    req.user = user;
    req.userId = user._id;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json(
        formatErrorResponse('Invalid token')
      );
    } else if (error.name === 'TokenExpiredError') {
      return res.status(401).json(
        formatErrorResponse('Token expired')
      );
    }

    console.error('Auth middleware error:', error);
    return res.status(500).json(
      formatErrorResponse('Server error during authentication')
    );
  }
};

/**
 * Verify JWT refresh token
 */
const authenticateRefreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(401).json(
        formatErrorResponse('Refresh token is required')
      );
    }

    // Verify refresh token
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    
    // Get user from database
    const user = await User.findById(decoded.userId);
    
    if (!user || !user.isActive) {
      return res.status(401).json(
        formatErrorResponse('Invalid refresh token or user not found')
      );
    }

    // Check if refresh token exists in user's token list
    if (!user.hasValidRefreshToken(refreshToken)) {
      return res.status(401).json(
        formatErrorResponse('Invalid refresh token')
      );
    }

    // Add user to request object
    req.user = user;
    req.userId = user._id;
    req.refreshToken = refreshToken;

    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json(
        formatErrorResponse('Invalid refresh token')
      );
    } else if (error.name === 'TokenExpiredError') {
      return res.status(401).json(
        formatErrorResponse('Refresh token expired')
      );
    }

    console.error('Refresh token middleware error:', error);
    return res.status(500).json(
      formatErrorResponse('Server error during token refresh')
    );
  }
};

/**
 * Optional authentication - doesn't fail if no token provided
 */
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return next(); // No token provided, continue without user
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password -refreshTokens');
    
    if (user && user.isActive) {
      req.user = user;
      req.userId = user._id;
      user.updateLastSeen();
    }

    next();
  } catch (error) {
    // Continue without user if token is invalid
    next();
  }
};

/**
 * Check if user is admin (for future admin features)
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json(
      formatErrorResponse('Admin access required')
    );
  }
  next();
};

/**
 * Rate limiting middleware for auth routes
 */
const authRateLimit = require('express-rate-limit')({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 auth requests per windowMs
  message: formatErrorResponse('Too many authentication attempts, please try again later'),
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  authenticateToken,
  authenticateRefreshToken,
  optionalAuth,
  requireAdmin,
  authRateLimit
};