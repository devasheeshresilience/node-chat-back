/**
 * Authentication Service
 * Business logic for user authentication
 */

const User = require('../models/User');
const { 
  hashPassword, 
  comparePassword, 
  generateAccessToken, 
  generateRefreshToken,
  sanitizeUser 
} = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');

class AuthService {
  /**
   * Register a new user
   * @param {Object} userData - User registration data
   * @returns {Object} Created user and tokens
   */
  async register(userData) {
    const { username, email, phone, password, bio } = userData;

    // Check if user already exists
    const existingUser = await User.findOne({
      $or: [
        { email: email.toLowerCase() },
        { username: username.toLowerCase() }
      ]
    });

    if (existingUser) {
      if (existingUser.email === email.toLowerCase()) {
        throw new AppError('Email already registered', 409);
      }
      if (existingUser.username === username.toLowerCase()) {
        throw new AppError('Username already taken', 409);
      }
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create new user
    const user = new User({
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      phone,
      password: hashedPassword,
      bio
    });

    await user.save();

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user._id });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Save refresh token to user
    user.addRefreshToken(refreshToken);
    await user.save();

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
  }

  /**
   * Login user
   * @param {Object} loginData - Login credentials
   * @returns {Object} User and tokens
   */
  async login(loginData) {
    const { email, password } = loginData;

    // Find user by email
    const user = await User.findOne({ 
      email: email.toLowerCase(),
      isActive: true 
    });

    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    // Check password
    const isPasswordValid = await comparePassword(password, user.password);
    if (!isPasswordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    // Generate tokens
    const accessToken = generateAccessToken({ userId: user._id });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Save refresh token to user
    user.addRefreshToken(refreshToken);
    
    // Update online status and last seen
    user.isOnline = true;
    user.lastSeen = new Date();
    
    await user.save();

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
  }

  /**
   * Refresh access token
   * @param {Object} user - User object from middleware
   * @param {String} oldRefreshToken - Current refresh token
   * @returns {Object} New tokens
   */
  async refreshToken(user, oldRefreshToken) {
    // Generate new tokens
    const accessToken = generateAccessToken({ userId: user._id });
    const refreshToken = generateRefreshToken({ userId: user._id });

    // Remove old refresh token and add new one
    user.removeRefreshToken(oldRefreshToken);
    user.addRefreshToken(refreshToken);
    
    // Update last seen
    user.lastSeen = new Date();
    
    await user.save();

    return {
      user: sanitizeUser(user),
      accessToken,
      refreshToken
    };
  }

  /**
   * Logout user
   * @param {Object} user - User object from middleware
   * @param {String} refreshToken - Refresh token to invalidate
   * @returns {Boolean} Success status
   */
  async logout(user, refreshToken) {
    // Remove refresh token
    user.removeRefreshToken(refreshToken);
    
    // Update online status
    user.isOnline = false;
    user.lastSeen = new Date();
    
    await user.save();

    return true;
  }

  /**
   * Logout from all devices
   * @param {Object} user - User object from middleware
   * @returns {Boolean} Success status
   */
  async logoutAll(user) {
    // Clear all refresh tokens
    user.refreshTokens = [];
    
    // Update online status
    user.isOnline = false;
    user.lastSeen = new Date();
    
    await user.save();

    return true;
  }

  /**
   * Change password
   * @param {String} userId - User ID
   * @param {String} currentPassword - Current password
   * @param {String} newPassword - New password
   * @returns {Boolean} Success status
   */
  async changePassword(userId, currentPassword, newPassword) {
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    // Verify current password
    const isCurrentPasswordValid = await comparePassword(currentPassword, user.password);
    if (!isCurrentPasswordValid) {
      throw new AppError('Current password is incorrect', 401);
    }

    // Hash new password
    const hashedNewPassword = await hashPassword(newPassword);
    
    // Update password and clear all refresh tokens (logout from all devices)
    user.password = hashedNewPassword;
    user.refreshTokens = [];
    
    await user.save();

    return true;
  }

  /**
   * Request password reset (placeholder for email implementation)
   * @param {String} email - User email
   * @returns {Boolean} Success status
   */
  async requestPasswordReset(email) {
    const user = await User.findOne({ 
      email: email.toLowerCase(),
      isActive: true 
    });

    if (!user) {
      // Don't reveal if email exists or not
      return true;
    }

    // TODO: Implement email sending for password reset
    // For now, just return success
    console.log(`Password reset requested for: ${email}`);
    
    return true;
  }

  /**
   * Verify user account (placeholder for email verification)
   * @param {String} userId - User ID
   * @param {String} token - Verification token
   * @returns {Object} User data
   */
  async verifyEmail(userId, token) {
    // TODO: Implement email verification logic
    const user = await User.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }

    user.emailVerified = true;
    await user.save();

    return sanitizeUser(user);
  }

  /**
   * Get user profile by ID
   * @param {String} userId - User ID
   * @returns {Object} User profile
   */
  async getUserProfile(userId) {
    const user = await User.findById(userId).select('-password -refreshTokens');
    if (!user || !user.isActive) {
      throw new AppError('User not found', 404);
    }

    return sanitizeUser(user);
  }
}

module.exports = new AuthService();