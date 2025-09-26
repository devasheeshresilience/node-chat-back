/**
 * Authentication Routes
 * Routes for user authentication and account management
 */

const express = require('express');
const router = express.Router();

// Import controllers and middleware
const authController = require('../controllers/authController');
const { requireDatabase } = require('../middleware/database');
const { 
  authenticateToken, 
  authenticateRefreshToken,
  authRateLimit 
} = require('../middleware/auth');
const {
  validateRegister,
  validateLogin,
  validateRefreshToken,
  validateUpdateProfile
} = require('../middleware/validation');

// Public routes (no authentication required)

/**
 * @route   POST /api/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', 
  authRateLimit,
  requireDatabase,
  validateRegister, 
  authController.register
);

/**
 * @route   POST /api/auth/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', 
  authRateLimit,
  requireDatabase,
  validateLogin, 
  authController.login
);

/**
 * @route   POST /api/auth/refresh
 * @desc    Refresh access token
 * @access  Public (but requires valid refresh token)
 */
router.post('/refresh', 
  validateRefreshToken,
  authenticateRefreshToken,
  authController.refreshToken
);

/**
 * @route   POST /api/auth/forgot-password
 * @desc    Request password reset
 * @access  Public
 */
router.post('/forgot-password',
  authRateLimit,
  authController.forgotPassword
);

/**
 * @route   POST /api/auth/verify-email
 * @desc    Verify email address
 * @access  Public
 */
router.post('/verify-email',
  authController.verifyEmail
);

// Protected routes (authentication required)

/**
 * @route   GET /api/auth/me
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/me', 
  authenticateToken, 
  authController.getMe
);

/**
 * @route   POST /api/auth/logout
 * @desc    Logout user (invalidate refresh token)
 * @access  Private
 */
router.post('/logout', 
  authenticateToken,
  validateRefreshToken,
  authController.logout
);

/**
 * @route   POST /api/auth/logout-all
 * @desc    Logout from all devices (invalidate all refresh tokens)
 * @access  Private
 */
router.post('/logout-all', 
  authenticateToken, 
  authController.logoutAll
);

/**
 * @route   POST /api/auth/change-password
 * @desc    Change user password
 * @access  Private
 */
router.post('/change-password', 
  authenticateToken,
  authController.changePassword
);

module.exports = router;