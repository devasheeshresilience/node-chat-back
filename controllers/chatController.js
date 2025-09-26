/**
 * Chat Controller
 * Handles HTTP requests for chat management
 */

const chatService = require('../services/chatService');
const { formatSuccessResponse, getPagination } = require('../utils/helpers');
const { asyncHandler } = require('../middleware/errorHandler');

/**
 * Create a new chat
 * POST /api/chats
 */
const createChat = asyncHandler(async (req, res) => {
  const chat = await chatService.createChat(req.userId, req.body);
  
  res.status(201).json(
    formatSuccessResponse('Chat created successfully', { chat })
  );
});

/**
 * Get user's chat list
 * GET /api/chats?page=1&limit=20
 */
const getChats = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  
  const result = await chatService.getUserChats(
    req.userId, 
    parseInt(page), 
    parseInt(limit)
  );
  
  res.status(200).json(
    formatSuccessResponse('Chats retrieved successfully', result)
  );
});

/**
 * Get chat details by ID
 * GET /api/chats/:chatId
 */
const getChatById = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  const chat = await chatService.getChatById(chatId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Chat details retrieved successfully', { chat })
  );
});

/**
 * Update chat details (group chats only)
 * PUT /api/chats/:chatId
 */
const updateChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  const chat = await chatService.updateChat(chatId, req.userId, req.body);
  
  res.status(200).json(
    formatSuccessResponse('Chat updated successfully', { chat })
  );
});

/**
 * Add participant to chat
 * POST /api/chats/:chatId/participants
 */
const addParticipant = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const { participantId } = req.body;
  
  if (!participantId) {
    throw new AppError('Participant ID is required', 400);
  }
  
  const chat = await chatService.addParticipant(chatId, req.userId, participantId);
  
  res.status(200).json(
    formatSuccessResponse('Participant added successfully', { chat })
  );
});

/**
 * Remove participant from chat
 * DELETE /api/chats/:chatId/participants/:participantId
 */
const removeParticipant = asyncHandler(async (req, res) => {
  const { chatId, participantId } = req.params;
  
  const chat = await chatService.removeParticipant(chatId, req.userId, participantId);
  
  res.status(200).json(
    formatSuccessResponse('Participant removed successfully', { chat })
  );
});

/**
 * Leave/delete chat
 * DELETE /api/chats/:chatId
 */
const deleteChat = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  await chatService.deleteChat(chatId, req.userId);
  
  res.status(200).json(
    formatSuccessResponse('Chat deleted successfully')
  );
});

/**
 * Search chats
 * GET /api/chats/search?q=query&limit=10
 */
const searchChats = asyncHandler(async (req, res) => {
  const { q: query, limit = 10 } = req.query;
  
  if (!query || query.trim().length < 2) {
    throw new AppError('Search query must be at least 2 characters', 400);
  }
  
  const chats = await chatService.searchChats(req.userId, query, parseInt(limit));
  
  res.status(200).json(
    formatSuccessResponse('Chats found', {
      chats,
      count: chats.length
    })
  );
});

/**
 * Upload chat avatar (group chats only)
 * POST /api/chats/:chatId/avatar
 */
const uploadChatAvatar = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }
  
  // Get chat to verify permissions
  const Chat = require('../models/Chat');
  const chat = await Chat.findById(chatId);
  
  if (!chat || !chat.isActive) {
    throw new AppError('Chat not found', 404);
  }
  
  if (chat.type !== 'group') {
    throw new AppError('Cannot update avatar for private chats', 400);
  }
  
  if (!chat.isAdmin(req.userId)) {
    throw new AppError('Only admins can update chat avatar', 403);
  }
  
  // Update chat avatar
  chat.avatar = req.file.filename;
  chat.lastActivity = new Date();
  await chat.save();
  
  res.status(200).json(
    formatSuccessResponse('Chat avatar uploaded successfully', {
      chat: {
        _id: chat._id,
        avatar: chat.avatar,
        avatarUrl: chat.avatarUrl
      }
    })
  );
});

/**
 * Get chat participants
 * GET /api/chats/:chatId/participants
 */
const getChatParticipants = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  
  const Chat = require('../models/Chat');
  const chat = await Chat.findById(chatId)
    .populate('participants.user', 'username email profilePicture isOnline lastSeen');
  
  if (!chat || !chat.isActive) {
    throw new AppError('Chat not found', 404);
  }
  
  if (!chat.hasParticipant(req.userId)) {
    throw new AppError('Access denied', 403);
  }
  
  const activeParticipants = chat.participants
    .filter(p => p.isActive)
    .map(p => ({
      _id: p._id,
      user: p.user,
      role: p.role,
      joinedAt: p.joinedAt
    }));
  
  res.status(200).json(
    formatSuccessResponse('Chat participants retrieved successfully', {
      participants: activeParticipants,
      count: activeParticipants.length
    })
  );
});

/**
 * Update participant role (admin only)
 * PUT /api/chats/:chatId/participants/:participantId/role
 */
const updateParticipantRole = asyncHandler(async (req, res) => {
  const { chatId, participantId } = req.params;
  const { role } = req.body;
  
  if (!['admin', 'member'].includes(role)) {
    throw new AppError('Invalid role. Must be admin or member', 400);
  }
  
  const Chat = require('../models/Chat');
  const chat = await Chat.findById(chatId);
  
  if (!chat || !chat.isActive) {
    throw new AppError('Chat not found', 404);
  }
  
  if (chat.type !== 'group') {
    throw new AppError('Cannot update roles in private chats', 400);
  }
  
  if (!chat.isAdmin(req.userId)) {
    throw new AppError('Only admins can update participant roles', 403);
  }
  
  // Find participant
  const participant = chat.participants.find(p => 
    p._id.toString() === participantId && p.isActive
  );
  
  if (!participant) {
    throw new AppError('Participant not found', 404);
  }
  
  // Update role
  participant.role = role;
  chat.lastActivity = new Date();
  
  await chat.save();
  await chat.populate('participants.user', 'username email profilePicture isOnline lastSeen');
  
  res.status(200).json(
    formatSuccessResponse('Participant role updated successfully', {
      chat
    })
  );
});

module.exports = {
  createChat,
  getChats,
  getChatById,
  updateChat,
  addParticipant,
  removeParticipant,
  deleteChat,
  searchChats,
  uploadChatAvatar,
  getChatParticipants,
  updateParticipantRole
};