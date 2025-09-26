/**
 * Chat Service
 * Business logic for chat management
 */

const Chat = require('../models/Chat');
const User = require('../models/User');
const Message = require('../models/Message');
const { AppError } = require('../middleware/errorHandler');
const mongoose = require('mongoose');

class ChatService {
  /**
   * Create a new chat (private or group)
   * @param {String} userId - Creator user ID
   * @param {Object} chatData - Chat creation data
   * @returns {Object} Created chat
   */
  async createChat(userId, chatData) {
    const { name, description, type, participants } = chatData;

    // Validate participants exist
    const participantUsers = await User.find({
      _id: { $in: participants },
      isActive: true
    });

    if (participantUsers.length !== participants.length) {
      throw new AppError('One or more participants not found', 400);
    }

    // For private chats, ensure only 2 participants (creator + 1 other)
    if (type === 'private') {
      if (participants.length !== 1) {
        throw new AppError('Private chats can only have 2 participants', 400);
      }

      // Check if private chat already exists between these users
      const existingChat = await Chat.findOne({
        type: 'private',
        'participants.user': { $all: [userId, participants[0]] },
        'participants.isActive': true,
        isActive: true
      });

      if (existingChat) {
        throw new AppError('Private chat already exists between these users', 409);
      }

      // Add creator to participants for private chat
      participants.push(userId);
    } else {
      // For group chats, ensure creator is in participants
      if (!participants.includes(userId.toString())) {
        participants.push(userId);
      }

      // Group chats must have at least 3 participants
      if (participants.length < 3) {
        throw new AppError('Group chats must have at least 3 participants', 400);
      }
    }

    // Create chat participants array
    const chatParticipants = participants.map(participantId => ({
      user: participantId,
      role: participantId.toString() === userId.toString() ? 'admin' : 'member',
      joinedAt: new Date(),
      isActive: true
    }));

    // Create new chat
    const chat = new Chat({
      name: type === 'group' ? name : null,
      description: type === 'group' ? description : null,
      type,
      participants: chatParticipants,
      createdBy: userId,
      lastActivity: new Date()
    });

    await chat.save();
    await chat.populate('participants.user', 'username email profilePicture isOnline lastSeen');

    return chat;
  }

  /**
   * Get user's chat list
   * @param {String} userId - User ID
   * @param {Number} page - Page number
   * @param {Number} limit - Items per page
   * @returns {Object} Chat list with pagination
   */
  async getUserChats(userId, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const chats = await Chat.find({
      'participants.user': userId,
      'participants.isActive': true,
      isActive: true
    })
    .populate('participants.user', 'username email profilePicture isOnline lastSeen')
    .populate('lastMessage', 'content type sender createdAt')
    .sort({ lastActivity: -1 })
    .skip(skip)
    .limit(limit);

    // Get total count for pagination
    const totalChats = await Chat.countDocuments({
      'participants.user': userId,
      'participants.isActive': true,
      isActive: true
    });

    // Format chats for response
    const formattedChats = chats.map(chat => {
      const chatObj = chat.toObject();
      
      // For private chats, set the chat name to the other participant's username
      if (chat.type === 'private') {
        const otherParticipant = chat.participants.find(p => 
          p.user._id.toString() !== userId.toString() && p.isActive
        );
        chatObj.name = otherParticipant ? otherParticipant.user.username : 'Unknown User';
        chatObj.avatar = otherParticipant ? otherParticipant.user.profilePicture : null;
      }

      // Get unread messages count for this user
      chatObj.unreadCount = 0; // Will be calculated separately if needed
      
      return chatObj;
    });

    return {
      chats: formattedChats,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalChats / limit),
        totalChats,
        hasNext: page < Math.ceil(totalChats / limit),
        hasPrev: page > 1
      }
    };
  }

  /**
   * Get chat details by ID
   * @param {String} chatId - Chat ID
   * @param {String} userId - Requesting user ID
   * @returns {Object} Chat details
   */
  async getChatById(chatId, userId) {
    const chat = await Chat.findById(chatId)
      .populate('participants.user', 'username email profilePicture isOnline lastSeen')
      .populate('createdBy', 'username email profilePicture');

    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    // Check if user is a participant
    if (!chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    const chatObj = chat.toObject();

    // For private chats, set the chat name to the other participant's username
    if (chat.type === 'private') {
      const otherParticipant = chat.participants.find(p => 
        p.user._id.toString() !== userId.toString() && p.isActive
      );
      chatObj.name = otherParticipant ? otherParticipant.user.username : 'Unknown User';
      chatObj.avatar = otherParticipant ? otherParticipant.user.profilePicture : null;
    }

    return chatObj;
  }

  /**
   * Update chat details (group chats only)
   * @param {String} chatId - Chat ID
   * @param {String} userId - User ID
   * @param {Object} updateData - Update data
   * @returns {Object} Updated chat
   */
  async updateChat(chatId, userId, updateData) {
    const chat = await Chat.findById(chatId);

    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    // Only allow updates for group chats
    if (chat.type !== 'group') {
      throw new AppError('Cannot update private chats', 400);
    }

    // Check if user is admin
    if (!chat.isAdmin(userId)) {
      throw new AppError('Only admins can update chat details', 403);
    }

    // Update allowed fields
    const { name, description } = updateData;
    
    if (name !== undefined) chat.name = name;
    if (description !== undefined) chat.description = description;
    
    chat.lastActivity = new Date();
    
    await chat.save();
    await chat.populate('participants.user', 'username email profilePicture isOnline lastSeen');

    return chat;
  }

  /**
   * Add participant to chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - User adding participant
   * @param {String} newParticipantId - New participant ID
   * @returns {Object} Updated chat
   */
  async addParticipant(chatId, userId, newParticipantId) {
    const chat = await Chat.findById(chatId);

    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    // Only allow for group chats
    if (chat.type !== 'group') {
      throw new AppError('Cannot add participants to private chats', 400);
    }

    // Check if user has permission to add participants
    if (!chat.isAdmin(userId) && !chat.settings.allowMemberAdd) {
      throw new AppError('Permission denied to add participants', 403);
    }

    // Check if new participant exists
    const newParticipant = await User.findById(newParticipantId);
    if (!newParticipant || !newParticipant.isActive) {
      throw new AppError('User not found', 404);
    }

    // Check if user is already a participant
    if (chat.hasParticipant(newParticipantId)) {
      throw new AppError('User is already a participant', 409);
    }

    // Add participant
    await chat.addParticipant(newParticipantId);
    await chat.populate('participants.user', 'username email profilePicture isOnline lastSeen');

    return chat;
  }

  /**
   * Remove participant from chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - User removing participant
   * @param {String} participantId - Participant to remove
   * @returns {Object} Updated chat
   */
  async removeParticipant(chatId, userId, participantId) {
    const chat = await Chat.findById(chatId);

    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    // Only allow for group chats
    if (chat.type !== 'group') {
      throw new AppError('Cannot remove participants from private chats', 400);
    }

    // Allow users to remove themselves, or admins to remove others
    if (userId.toString() !== participantId.toString()) {
      if (!chat.isAdmin(userId) && !chat.settings.allowMemberRemove) {
        throw new AppError('Permission denied to remove participants', 403);
      }
    }

    // Check if participant exists in chat
    if (!chat.hasParticipant(participantId)) {
      throw new AppError('User is not a participant', 404);
    }

    // Remove participant
    await chat.removeParticipant(participantId);
    await chat.populate('participants.user', 'username email profilePicture isOnline lastSeen');

    return chat;
  }

  /**
   * Delete/leave chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - User ID
   * @returns {Boolean} Success status
   */
  async deleteChat(chatId, userId) {
    const chat = await Chat.findById(chatId);

    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    // Check if user is participant
    if (!chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    if (chat.type === 'private') {
      // For private chats, mark the chat as inactive
      chat.isActive = false;
      await chat.save();
    } else {
      // For group chats, remove user as participant
      await chat.removeParticipant(userId);
      
      // If no active participants left, mark chat as inactive
      const activeParticipants = chat.getActiveParticipants();
      if (activeParticipants.length === 0) {
        chat.isActive = false;
        await chat.save();
      }
    }

    return true;
  }

  /**
   * Search chats by name
   * @param {String} userId - User ID
   * @param {String} query - Search query
   * @param {Number} limit - Results limit
   * @returns {Array} Matching chats
   */
  async searchChats(userId, query, limit = 10) {
    const chats = await Chat.find({
      'participants.user': userId,
      'participants.isActive': true,
      isActive: true,
      $or: [
        { name: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } }
      ]
    })
    .populate('participants.user', 'username email profilePicture')
    .limit(limit)
    .sort({ lastActivity: -1 });

    return chats;
  }
}

module.exports = new ChatService();