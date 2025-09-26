/**
 * Authentication Controller
 * Handles HTTP requests for user authentication
 */

const authService = require('../services/authService');
const { formatSuccessResponse } = require('../utils/helpers');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * Register a new user
 * POST /api/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  
  res.status(201).json(
    formatSuccessResponse('User registered successfully', result)
  );
});

/**
 * Login user
 * POST /api/auth/login
 */
const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  
  res.status(200).json(
    formatSuccessResponse('Login successful', result)
  );
});

/**
 * Refresh access token
 * POST /api/auth/refresh
 */
const refreshToken = asyncHandler(async (req, res) => {
  const result = await authService.refreshToken(req.user, req.refreshToken);
  
  res.status(200).json(
    formatSuccessResponse('Token refreshed successfully', result)
  );
});

/**
 * Logout user
 * POST /api/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  await authService.logout(req.user, refreshToken);
  
  res.status(200).json(
    formatSuccessResponse('Logout successful')
  );
});

/**
 * Logout from all devices
 * POST /api/auth/logout-all
 */
const logoutAll = asyncHandler(async (req, res) => {
  await authService.logoutAll(req.user);
  
  res.status(200).json(
    formatSuccessResponse('Logged out from all devices')
  );
});

/**
 * Change password
 * POST /api/auth/change-password
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  
  await authService.changePassword(req.userId, currentPassword, newPassword);
  
  res.status(200).json(
    formatSuccessResponse('Password changed successfully')
  );
});

/**
 * Request password reset
 * POST /api/auth/forgot-password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  
  await authService.requestPasswordReset(email);
  
  res.status(200).json(
    formatSuccessResponse('Password reset instructions sent to your email')
  );
});

/**
 * Verify email
 * POST /api/auth/verify-email
 */
const verifyEmail = asyncHandler(async (req, res) => {
  const { userId, token } = req.body;
  
  const result = await authService.verifyEmail(userId, token);
  
  res.status(200).json(
    formatSuccessResponse('Email verified successfully', result)
  );
});

/**
 * Get current user profile
 * GET /api/auth/me
 */
const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getUserProfile(req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Profile retrieved successfully', { user })
  );
});

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  logoutAll,
  changePassword,
  forgotPassword,
  verifyEmail,
  getMe
};