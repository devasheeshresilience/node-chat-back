/**
 * Message Routes
 * Routes for message operations and file uploads
 */

const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');

// Import controllers and middleware
const messageController = require('../controllers/messageController');
const { authenticateToken } = require('../middleware/auth');
const {
  validateSendMessage,
  validateChatId,
  validateMessageId,
  validatePagination
} = require('../middleware/validation');

// Multer configuration for message file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/messages/');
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
    fileSize: 10 * 1024 * 1024, // 10MB limit for messages
  },
  fileFilter: function (req, file, cb) {
    // Allow images, videos, audio, and documents
    const allowedMimes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed!'), false);
    }
  }
});

// All routes require authentication
router.use(authenticateToken);

/**
 * @route   POST /api/messages/upload
 * @desc    Upload file for message
 * @access  Private
 */
router.post('/upload',
  upload.single('file'),
  messageController.uploadFile
);

/**
 * @route   POST /api/messages
 * @desc    Send a new message
 * @access  Private
 */
router.post('/',
  validateSendMessage,
  messageController.sendMessage
);

/**
 * @route   PUT /api/messages/read
 * @desc    Mark multiple messages as read
 * @access  Private
 */
router.put('/read',
  messageController.markMessagesAsRead
);

/**
 * @route   GET /api/messages/details/:messageId
 * @desc    Get message by ID
 * @access  Private
 */
router.get('/details/:messageId',
  validateMessageId,
  messageController.getMessageById
);

/**
 * @route   GET /api/messages/:chatId
 * @desc    Get messages for a chat
 * @access  Private
 */
router.get('/:chatId',
  validateChatId,
  validatePagination,
  messageController.getChatMessages
);

/**
 * @route   GET /api/messages/:chatId/search
 * @desc    Search messages in a chat
 * @access  Private
 */
router.get('/:chatId/search',
  validateChatId,
  messageController.searchMessages
);

/**
 * @route   GET /api/messages/:chatId/unread-count
 * @desc    Get unread messages count for a chat
 * @access  Private
 */
router.get('/:chatId/unread-count',
  validateChatId,
  messageController.getUnreadCount
);

/**
 * @route   PUT /api/messages/:messageId
 * @desc    Edit a message
 * @access  Private
 */
router.put('/:messageId',
  validateMessageId,
  messageController.editMessage
);

/**
 * @route   DELETE /api/messages/:messageId
 * @desc    Delete a message
 * @access  Private
 */
router.delete('/:messageId',
  validateMessageId,
  messageController.deleteMessage
);

/**
 * @route   PUT /api/messages/:messageId/read
 * @desc    Mark message as read
 * @access  Private
 */
router.put('/:messageId/read',
  validateMessageId,
  messageController.markAsRead
);

/**
 * @route   GET /api/messages/:messageId/delivery-status
 * @desc    Get message delivery status
 * @access  Private
 */
router.get('/:messageId/delivery-status',
  validateMessageId,
  messageController.getDeliveryStatus
);

/**
 * @route   POST /api/messages/:messageId/reactions
 * @desc    Add reaction to message
 * @access  Private
 */
router.post('/:messageId/reactions',
  validateMessageId,
  messageController.addReaction
);

/**
 * @route   DELETE /api/messages/:messageId/reactions
 * @desc    Remove reaction from message
 * @access  Private
 */
router.delete('/:messageId/reactions',
  validateMessageId,
  messageController.removeReaction
);

module.exports = router;