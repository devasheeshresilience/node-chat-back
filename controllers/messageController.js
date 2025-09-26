/**
 * Message Controller
 * Handles HTTP requests for message management
 */

const messageService = require('../services/messageService');
const { formatSuccessResponse } = require('../utils/helpers');
const { asyncHandler, AppError } = require('../middleware/errorHandler');

/**
 * Send a new message
 * POST /api/messages
 */
const sendMessage = asyncHandler(async (req, res) => {
  const message = await messageService.sendMessage(req.userId, req.body);
  
  res.status(201).json(
    formatSuccessResponse('Message sent successfully', { message })
  );
});

/**
 * Get messages for a chat
 * GET /api/messages/:chatId?page=1&limit=50&before=timestamp
 */
const getChatMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { page = 1, limit = 50, before } = req.query;
  
  const result = await messageService.getChatMessages(
    chatId,
    req.userId,
    parseInt(page),
    parseInt(limit),
    before
  );
  
  res.status(200).json(
    formatSuccessResponse('Messages retrieved successfully', result)
  );
});

/**
 * Mark message as read
 * PUT /api/messages/:messageId/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  
  const message = await messageService.markAsRead(messageId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Message marked as read', { message })
  );
});

/**
 * Mark multiple messages as read
 * PUT /api/messages/read
 */
const markMessagesAsRead = asyncHandler(async (req, res) => {
  const { chatId, messageIds } = req.body;
  
  if (!chatId) {
    throw new AppError('Chat ID is required', 400);
  }
  
  const count = await messageService.markMessagesAsRead(
    chatId,
    req.userId,
    messageIds
  );
  
  res.status(200).json(
    formatSuccessResponse(`${count} messages marked as read`, { count })
  );
});

/**
 * Edit a message
 * PUT /api/messages/:messageId
 */
const editMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { content } = req.body;
  
  if (!content || content.trim().length === 0) {
    throw new AppError('Message content cannot be empty', 400);
  }
  
  const message = await messageService.editMessage(messageId, req.userId, content.trim());
  
  res.status(200).json(
    formatSuccessResponse('Message edited successfully', { message })
  );
});

/**
 * Delete a message
 * DELETE /api/messages/:messageId
 */
const deleteMessage = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  
  await messageService.deleteMessage(messageId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Message deleted successfully')
  );
});

/**
 * Add reaction to message
 * POST /api/messages/:messageId/reactions
 */
const addReaction = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  const { emoji } = req.body;
  
  if (!emoji || emoji.trim().length === 0) {
    throw new AppError('Emoji is required', 400);
  }
  
  const message = await messageService.addReaction(messageId, req.userId, emoji.trim());
  
  res.status(200).json(
    formatSuccessResponse('Reaction added successfully', {
      message: {
        _id: message._id,
        reactions: message.reactions,
        reactionSummary: message.getReactionSummary()
      }
    })
  );
});

/**
 * Remove reaction from message
 * DELETE /api/messages/:messageId/reactions
 */
const removeReaction = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  
  const message = await messageService.removeReaction(messageId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Reaction removed successfully', {
      message: {
        _id: message._id,
        reactions: message.reactions,
        reactionSummary: message.getReactionSummary()
      }
    })
  );
});

/**
 * Search messages in a chat
 * GET /api/messages/:chatId/search?q=query&limit=50
 */
const searchMessages = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { q: query, limit = 50 } = req.query;
  
  if (!query || query.trim().length < 2) {
    throw new AppError('Search query must be at least 2 characters', 400);
  }
  
  const messages = await messageService.searchMessages(
    chatId,
    req.userId,
    query.trim(),
    parseInt(limit)
  );
  
  res.status(200).json(
    formatSuccessResponse('Messages found', {
      messages,
      count: messages.length
    })
  );
});

/**
 * Get unread messages count for a chat
 * GET /api/messages/:chatId/unread-count
 */
const getUnreadCount = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  const count = await messageService.getUnreadCount(chatId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Unread count retrieved', { 
      chatId,
      unreadCount: count 
    })
  );
});

/**
 * Get message by ID
 * GET /api/messages/details/:messageId
 */
const getMessageById = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  
  const message = await messageService.getMessageById(messageId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Message retrieved successfully', { message })
  );
});

/**
 * Upload file for message
 * POST /api/messages/upload
 */
const uploadFile = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }
  
  const fileInfo = {
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    url: `/uploads/messages/${req.file.filename}`
  };
  
  res.status(200).json(
    formatSuccessResponse('File uploaded successfully', { file: fileInfo })
  );
});

/**
 * Get message delivery status
 * GET /api/messages/:messageId/delivery-status
 */
const getDeliveryStatus = asyncHandler(async (req, res) => {
  const { messageId } = req.params;
  
  const Message = require('../models/Message');
  const message = await Message.findById(messageId)
    .populate('deliveredTo.user', 'username profilePicture')
    .populate('readBy.user', 'username profilePicture');
  
  if (!message || message.isDeleted) {
    throw new AppError('Message not found', 404);
  }
  
  // Verify user has access to this message
  const Chat = require('../models/Chat');
  const chat = await Chat.findById(message.chat);
  if (!chat || !chat.hasParticipant(req.userId)) {
    throw new AppError('Access denied', 403);
  }
  
  // Only sender can see delivery status
  if (message.sender.toString() !== req.userId.toString()) {
    throw new AppError('Access denied', 403);
  }
  
  res.status(200).json(
    formatSuccessResponse('Delivery status retrieved', {
      messageId: message._id,
      deliveredTo: message.deliveredTo,
      readBy: message.readBy,
      deliveryCount: message.deliveredTo.length,
      readCount: message.readBy.length
    })
  );
});

module.exports = {
  sendMessage,
  getChatMessages,
  markAsRead,
  markMessagesAsRead,
  editMessage,
  deleteMessage,
  addReaction,
  removeReaction,
  searchMessages,
  getUnreadCount,
  getMessageById,
  uploadFile,
  getDeliveryStatus
};