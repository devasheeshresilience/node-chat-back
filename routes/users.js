/**
 * User Routes
 * Routes for user management and profile operations
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// Import controllers and middleware
const userController = require('../controllers/userController');
const { authenticateToken } = require('../middleware/auth');
const {
  validateUpdateProfile,
  validateMongoId,
  validatePagination
} = require('../middleware/validation');

// Multer configuration for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/profiles/');
  },
  filename: function (req, file, cb) {
    // Create unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: function (req, file, cb) {
    // Check file type
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// All routes require authentication
router.use(authenticateToken);

/**
 * @route   GET /api/users/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', userController.getProfile);

/**
 * @route   PUT /api/users/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/profile', 
  validateUpdateProfile,
  userController.updateProfile
);

/**
 * @route   POST /api/users/profile/avatar
 * @desc    Upload profile picture
 * @access  Private
 */
router.post('/profile/avatar',
  upload.single('avatar'),
  userController.uploadAvatar
);

/**
 * @route   GET /api/users/search
 * @desc    Search users by username or email
 * @access  Private
 */
router.get('/search', userController.searchUsers);

/**
 * @route   GET /api/users/online
 * @desc    Get list of online users
 * @access  Private
 */
router.get('/online', userController.getOnlineUsers);

/**
 * @route   PUT /api/users/status
 * @desc    Set user online/offline status
 * @access  Private
 */
router.put('/status', userController.setOnlineStatus);

/**
 * @route   GET /api/users/:id
 * @desc    Get user by ID
 * @access  Private
 */
router.get('/:id', 
  validateMongoId,
  userController.getUserById
);

/**
 * @route   POST /api/users/:id/block
 * @desc    Block a user
 * @access  Private
 */
router.post('/:id/block', 
  validateMongoId,
  userController.blockUser
);

/**
 * @route   DELETE /api/users/:id/block
 * @desc    Unblock a user
 * @access  Private
 */
router.delete('/:id/block', 
  validateMongoId,
  userController.unblockUser
);

/**
 * @route   DELETE /api/users/account
 * @desc    Delete user account
 * @access  Private
 */
router.delete('/account', userController.deleteAccount);

module.exports = router;