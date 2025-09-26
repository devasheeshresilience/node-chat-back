/**
 * Message Service
 * Business logic for message management
 */

const Message = require('../models/Message');
const Chat = require('../models/Chat');
const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');
const mongoose = require('mongoose');

class MessageService {
  /**
   * Send a new message
   * @param {String} userId - Sender user ID
   * @param {Object} messageData - Message data
   * @returns {Object} Created message
   */
  async sendMessage(userId, messageData) {
    const { chatId, content, type, replyTo } = messageData;

    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    if (!chat.hasParticipant(userId)) {
      throw new AppError('You are not a participant in this chat', 403);
    }

    // If replying to a message, verify it exists in the same chat
    if (replyTo) {
      const replyMessage = await Message.findOne({
        _id: replyTo,
        chat: chatId,
        isDeleted: false
      });
      
      if (!replyMessage) {
        throw new AppError('Reply message not found', 404);
      }
    }

    // Create new message
    const message = new Message({
      sender: userId,
      chat: chatId,
      content,
      type: type || 'text',
      replyTo
    });

    await message.save();

    // Update chat's last message and activity
    chat.lastMessage = message._id;
    chat.lastActivity = new Date();
    await chat.save();

    // Mark message as delivered to all active participants (except sender)
    const activeParticipants = chat.getActiveParticipants();
    const deliveredTo = activeParticipants
      .filter(p => p.user.toString() !== userId.toString())
      .map(p => ({
        user: p.user,
        deliveredAt: new Date()
      }));

    if (deliveredTo.length > 0) {
      message.deliveredTo = deliveredTo;
      await message.save();
    }

    // Populate sender and reply message data
    await message.populate([
      { path: 'sender', select: 'username profilePicture' },
      { 
        path: 'replyTo', 
        select: 'content type sender createdAt',
        populate: {
          path: 'sender',
          select: 'username'
        }
      }
    ]);

    return message;
  }

  /**
   * Get messages for a chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - Requesting user ID
   * @param {Number} page - Page number
   * @param {Number} limit - Messages per page
   * @param {Date} before - Get messages before this date
   * @returns {Object} Messages with pagination
   */
  async getChatMessages(chatId, userId, page = 1, limit = 50, before = null) {
    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    if (!chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    const skip = (page - 1) * limit;
    
    // Build query
    const query = {
      chat: chatId,
      isDeleted: false
    };

    // If 'before' timestamp is provided, get messages before that time
    if (before) {
      query.createdAt = { $lt: new Date(before) };
    }

    // Get messages
    const messages = await Message.find(query)
      .populate('sender', 'username profilePicture')
      .populate({
        path: 'replyTo',
        select: 'content type sender createdAt isDeleted',
        populate: {
          path: 'sender',
          select: 'username'
        }
      })
      .sort({ createdAt: -1 }) // Most recent first
      .skip(skip)
      .limit(limit);

    // Get total count
    const totalMessages = await Message.countDocuments(query);

    // Mark messages as read by the requesting user
    const messageIds = messages
      .filter(msg => !msg.isReadByUser(userId))
      .map(msg => msg._id);

    if (messageIds.length > 0) {
      await Message.updateMany(
        {
          _id: { $in: messageIds },
          'readBy.user': { $ne: userId }
        },
        {
          $push: {
            readBy: {
              user: userId,
              readAt: new Date()
            }
          }
        }
      );
    }

    // Reverse to show oldest first in the response
    messages.reverse();

    return {
      messages,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalMessages / limit),
        totalMessages,
        hasNext: page < Math.ceil(totalMessages / limit),
        hasPrev: page > 1
      }
    };
  }

  /**
   * Mark message as read
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @returns {Object} Updated message
   */
  async markAsRead(messageId, userId) {
    const message = await Message.findById(messageId);
    
    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Verify user is participant in the chat
    const chat = await Chat.findById(message.chat);
    if (!chat || !chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    // Don't mark own messages as read
    if (message.sender.toString() === userId.toString()) {
      return message;
    }

    await message.markAsRead(userId);
    
    return message;
  }

  /**
   * Mark multiple messages as read
   * @param {String} chatId - Chat ID
   * @param {String} userId - User ID
   * @param {Array} messageIds - Array of message IDs (optional)
   * @returns {Number} Number of messages marked as read
   */
  async markMessagesAsRead(chatId, userId, messageIds = null) {
    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    if (!chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    // Build query
    const query = {
      chat: chatId,
      sender: { $ne: userId }, // Don't mark own messages
      'readBy.user': { $ne: userId }, // Not already read by user
      isDeleted: false
    };

    if (messageIds && messageIds.length > 0) {
      query._id = { $in: messageIds };
    }

    // Mark messages as read
    const result = await Message.updateMany(
      query,
      {
        $push: {
          readBy: {
            user: userId,
            readAt: new Date()
          }
        }
      }
    );

    return result.modifiedCount;
  }

  /**
   * Edit a message
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @param {String} newContent - New message content
   * @returns {Object} Updated message
   */
  async editMessage(messageId, userId, newContent) {
    const message = await Message.findById(messageId);
    
    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Only sender can edit their own messages
    if (message.sender.toString() !== userId.toString()) {
      throw new AppError('You can only edit your own messages', 403);
    }

    // Only text messages can be edited
    if (message.type !== 'text') {
      throw new AppError('Only text messages can be edited', 400);
    }

    // Check if message is not too old (e.g., 15 minutes)
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
    if (message.createdAt < fifteenMinutesAgo) {
      throw new AppError('Message is too old to edit', 400);
    }

    await message.editContent(newContent);
    
    await message.populate([
      { path: 'sender', select: 'username profilePicture' },
      { 
        path: 'replyTo', 
        select: 'content type sender createdAt',
        populate: {
          path: 'sender',
          select: 'username'
        }
      }
    ]);

    return message;
  }

  /**
   * Delete a message
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @returns {Object} Updated message
   */
  async deleteMessage(messageId, userId) {
    const message = await Message.findById(messageId);
    
    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Check if user has permission to delete
    // User can delete their own messages, or admins can delete any message in group chats
    let canDelete = message.sender.toString() === userId.toString();
    
    if (!canDelete) {
      const chat = await Chat.findById(message.chat);
      canDelete = chat && chat.type === 'group' && chat.isAdmin(userId);
    }

    if (!canDelete) {
      throw new AppError('Permission denied', 403);
    }

    await message.softDelete(userId);
    
    return message;
  }

  /**
   * Add reaction to message
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @param {String} emoji - Emoji reaction
   * @returns {Object} Updated message
   */
  async addReaction(messageId, userId, emoji) {
    const message = await Message.findById(messageId);
    
    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Verify user is participant in the chat
    const chat = await Chat.findById(message.chat);
    if (!chat || !chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    await message.addReaction(userId, emoji);
    
    return message;
  }

  /**
   * Remove reaction from message
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @returns {Object} Updated message
   */
  async removeReaction(messageId, userId) {
    const message = await Message.findById(messageId);
    
    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Verify user is participant in the chat
    const chat = await Chat.findById(message.chat);
    if (!chat || !chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    await message.removeReaction(userId);
    
    return message;
  }

  /**
   * Search messages in a chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - User ID
   * @param {String} query - Search query
   * @param {Number} limit - Results limit
   * @returns {Array} Matching messages
   */
  async searchMessages(chatId, userId, query, limit = 50) {
    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isActive) {
      throw new AppError('Chat not found', 404);
    }

    if (!chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    const messages = await Message.find({
      chat: chatId,
      content: { $regex: query, $options: 'i' },
      isDeleted: false
    })
    .populate('sender', 'username profilePicture')
    .sort({ createdAt: -1 })
    .limit(limit);

    return messages;
  }

  /**
   * Get unread messages count for a chat
   * @param {String} chatId - Chat ID
   * @param {String} userId - User ID
   * @returns {Number} Unread messages count
   */
  async getUnreadCount(chatId, userId) {
    const count = await Message.countDocuments({
      chat: chatId,
      sender: { $ne: userId },
      'readBy.user': { $ne: userId },
      isDeleted: false
    });

    return count;
  }

  /**
   * Get message by ID
   * @param {String} messageId - Message ID
   * @param {String} userId - User ID
   * @returns {Object} Message details
   */
  async getMessageById(messageId, userId) {
    const message = await Message.findById(messageId)
      .populate('sender', 'username profilePicture')
      .populate({
        path: 'replyTo',
        select: 'content type sender createdAt',
        populate: {
          path: 'sender',
          select: 'username'
        }
      });

    if (!message || message.isDeleted) {
      throw new AppError('Message not found', 404);
    }

    // Verify user is participant in the chat
    const chat = await Chat.findById(message.chat);
    if (!chat || !chat.hasParticipant(userId)) {
      throw new AppError('Access denied', 403);
    }

    return message;
  }
}

module.exports = new MessageService();