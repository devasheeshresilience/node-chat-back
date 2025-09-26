/**
 * User Controller
 * Handles HTTP requests for user management
 */

const User = require('../models/User');
const { formatSuccessResponse, sanitizeUser } = require('../utils/helpers');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

/**
 * Get user profile
 * GET /api/users/profile
 */
const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.userId).select('-password -refreshTokens');
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  res.status(200).json(
    formatSuccessResponse('Profile retrieved successfully', {
      user: sanitizeUser(user)
    })
  );
});

/**
 * Update user profile
 * PUT /api/users/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const { username, phone, bio } = req.body;
  
  const user = await User.findById(req.userId);
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  // Check if username is taken (if changed)
  if (username && username !== user.username) {
    const existingUser = await User.findOne({
      username: username.toLowerCase(),
      _id: { $ne: req.userId }
    });
    
    if (existingUser) {
      throw new AppError('Username already taken', 409);
    }
    
    user.username = username.toLowerCase();
  }
  
  // Update other fields
  if (phone !== undefined) user.phone = phone;
  if (bio !== undefined) user.bio = bio;
  
  await user.save();
  
  res.status(200).json(
    formatSuccessResponse('Profile updated successfully', {
      user: sanitizeUser(user)
    })
  );
});

/**
 * Upload profile picture
 * POST /api/users/profile/avatar
 */
const uploadAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }
  
  const user = await User.findById(req.userId);
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  // Update profile picture path
  user.profilePicture = req.file.filename;
  await user.save();
  
  res.status(200).json(
    formatSuccessResponse('Profile picture uploaded successfully', {
      user: sanitizeUser(user)
    })
  );
});

/**
 * Get user by ID
 * GET /api/users/:id
 */
const getUserById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  
  const user = await User.findById(id).select('username email profilePicture bio isOnline lastSeen createdAt');
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  res.status(200).json(
    formatSuccessResponse('User retrieved successfully', {
      user: sanitizeUser(user)
    })
  );
});

/**
 * Search users
 * GET /api/users/search?q=query&limit=10
 */
const searchUsers = asyncHandler(async (req, res) => {
  const { q: query, limit = 10 } = req.query;
  
  if (!query || query.trim().length < 2) {
    throw new AppError('Search query must be at least 2 characters', 400);
  }
  
  const users = await User.find({
    $and: [
      { _id: { $ne: req.userId } }, // Exclude current user
      { isActive: true },
      {
        $or: [
          { username: { $regex: query, $options: 'i' } },
          { email: { $regex: query, $options: 'i' } }
        ]
      }
    ]
  })
  .select('username email profilePicture bio isOnline lastSeen')
  .limit(parseInt(limit))
  .sort({ username: 1 });
  
  res.status(200).json(
    formatSuccessResponse('Users found', {
      users: users.map(user => sanitizeUser(user)),
      count: users.length
    })
  );
});

/**
 * Set online status
 * PUT /api/users/status
 */
const setOnlineStatus = asyncHandler(async (req, res) => {
  const { isOnline } = req.body;
  
  if (typeof isOnline !== 'boolean') {
    throw new AppError('isOnline must be a boolean', 400);
  }
  
  const user = await User.findById(req.userId);
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  await user.setOnlineStatus(isOnline);
  
  res.status(200).json(
    formatSuccessResponse('Status updated successfully', {
      isOnline: user.isOnline,
      lastSeen: user.lastSeen
    })
  );
});

/**
 * Get online users
 * GET /api/users/online
 */
const getOnlineUsers = asyncHandler(async (req, res) => {
  const users = await User.find({
    isOnline: true,
    isActive: true,
    _id: { $ne: req.userId }
  })
  .select('username email profilePicture lastSeen')
  .sort({ lastSeen: -1 });
  
  res.status(200).json(
    formatSuccessResponse('Online users retrieved', {
      users: users.map(user => sanitizeUser(user)),
      count: users.length
    })
  );
});

/**
 * Block user (placeholder for future implementation)
 * POST /api/users/:id/block
 */
const blockUser = asyncHandler(async (req, res) => {
  // TODO: Implement user blocking functionality
  res.status(501).json(
    formatSuccessResponse('User blocking not implemented yet')
  );
});

/**
 * Unblock user (placeholder for future implementation)
 * DELETE /api/users/:id/block
 */
const unblockUser = asyncHandler(async (req, res) => {
  // TODO: Implement user unblocking functionality
  res.status(501).json(
    formatSuccessResponse('User unblocking not implemented yet')
  );
});

/**
 * Delete user account
 * DELETE /api/users/account
 */
const deleteAccount = asyncHandler(async (req, res) => {
  const { password } = req.body;
  
  if (!password) {
    throw new AppError('Password is required to delete account', 400);
  }
  
  const user = await User.findById(req.userId);
  
  if (!user || !user.isActive) {
    throw new AppError('User not found', 404);
  }
  
  const { comparePassword } = require('../utils/helpers');
  const isPasswordValid = await comparePassword(password, user.password);
  
  if (!isPasswordValid) {
    throw new AppError('Invalid password', 401);
  }
  
  // Soft delete the user account
  user.isActive = false;
  user.isOnline = false;
  user.refreshTokens = [];
  await user.save();
  
  res.status(200).json(
    formatSuccessResponse('Account deleted successfully')
  );
});

module.exports = {
  getProfile,
  updateProfile,
  uploadAvatar,
  getUserById,
  searchUsers,
  setOnlineStatus,
  getOnlineUsers,
  blockUser,
  unblockUser,
  deleteAccount
};