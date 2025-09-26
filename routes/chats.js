/**
 * Chat Routes
 * Routes for chat management and operations
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// Import controllers and middleware
const chatController = require('../controllers/chatController');
const { authenticateToken } = require('../middleware/auth');
const {
  validateCreateChat,
  validateUpdateChat,
  validateChatId,
  validatePagination
} = require('../middleware/validation');

// Multer configuration for chat avatar uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/chats/');
  },
  filename: function (req, file, cb) {
    // Create unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'chat-' + uniqueSuffix + path.extname(file.originalname));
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
 * @route   GET /api/chats/search
 * @desc    Search chats by name
 * @access  Private
 */
router.get('/search', chatController.searchChats);

/**
 * @route   POST /api/chats
 * @desc    Create a new chat (private or group)
 * @access  Private
 */
router.post('/',
  validateCreateChat,
  chatController.createChat
);

/**
 * @route   GET /api/chats
 * @desc    Get user's chat list
 * @access  Private
 */
router.get('/',
  validatePagination,
  chatController.getChats
);

/**
 * @route   GET /api/chats/:chatId
 * @desc    Get chat details by ID
 * @access  Private
 */
router.get('/:chatId',
  validateChatId,
  chatController.getChatById
);

/**
 * @route   PUT /api/chats/:chatId
 * @desc    Update chat details (group chats only)
 * @access  Private
 */
router.put('/:chatId',
  validateChatId,
  validateUpdateChat,
  chatController.updateChat
);

/**
 * @route   DELETE /api/chats/:chatId
 * @desc    Leave/delete chat
 * @access  Private
 */
router.delete('/:chatId',
  validateChatId,
  chatController.deleteChat
);

/**
 * @route   POST /api/chats/:chatId/avatar
 * @desc    Upload chat avatar (group chats only)
 * @access  Private
 */
router.post('/:chatId/avatar',
  validateChatId,
  upload.single('avatar'),
  chatController.uploadChatAvatar
);

/**
 * @route   GET /api/chats/:chatId/participants
 * @desc    Get chat participants
 * @access  Private
 */
router.get('/:chatId/participants',
  validateChatId,
  chatController.getChatParticipants
);

/**
 * @route   POST /api/chats/:chatId/participants
 * @desc    Add participant to chat
 * @access  Private
 */
router.post('/:chatId/participants',
  validateChatId,
  chatController.addParticipant
);

/**
 * @route   DELETE /api/chats/:chatId/participants/:participantId
 * @desc    Remove participant from chat
 * @access  Private
 */
router.delete('/:chatId/participants/:participantId',
  validateChatId,
  chatController.removeParticipant
);

/**
 * @route   PUT /api/chats/:chatId/participants/:participantId/role
 * @desc    Update participant role (admin only)
 * @access  Private
 */
router.put('/:chatId/participants/:participantId/role',
  validateChatId,
  chatController.updateParticipantRole
);

module.exports = router;