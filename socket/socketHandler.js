/**
 * Socket.IO Handler
 * Real-time messaging and events handling
 */

const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Chat = require('../models/Chat');
const Message = require('../models/Message');
const messageService = require('../services/messageService');

// Store connected users
const connectedUsers = new Map();

/**
 * Authenticate socket connection
 * @param {Object} socket - Socket.IO socket object
 * @param {Function} next - Next middleware function
 */
const authenticateSocket = async (socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    
    if (!token) {
      return next(new Error('Authentication token required'));
    }

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select('-password -refreshTokens');

    if (!user || !user.isActive) {
      return next(new Error('Invalid token or user not found'));
    }

    socket.userId = user._id.toString();
    socket.user = user;
    next();
  } catch (error) {
    next(new Error('Authentication failed'));
  }
};

/**
 * Handle user connection
 * @param {Object} socket - Socket.IO socket object
 */
const handleConnection = async (socket) => {
  const userId = socket.userId;
  const user = socket.user;

  console.log(`🔌 User connected: ${user.username} (${userId})`);

  // Store connected user
  connectedUsers.set(userId, {
    socketId: socket.id,
    user: user,
    connectedAt: new Date()
  });

  // Update user online status
  await user.setOnlineStatus(true);

  // Join user to their personal room
  socket.join(`user_${userId}`);

  // Join user to their chat rooms
  const userChats = await Chat.find({
    'participants.user': userId,
    'participants.isActive': true,
    isActive: true
  }).select('_id');

  userChats.forEach(chat => {
    socket.join(`chat_${chat._id}`);
  });

  // Notify other users that this user is online
  socket.broadcast.emit('user_online', {
    userId: userId,
    username: user.username,
    lastSeen: user.lastSeen
  });

  // Send user their unread messages count
  // (Implementation would depend on your specific requirements)

  console.log(`✅ User ${user.username} joined ${userChats.length} chat rooms`);
};

/**
 * Handle user disconnection
 * @param {Object} socket - Socket.IO socket object
 */
const handleDisconnection = async (socket) => {
  const userId = socket.userId;
  const user = socket.user;

  if (!userId || !user) return;

  console.log(`🔌 User disconnected: ${user.username} (${userId})`);

  // Remove from connected users
  connectedUsers.delete(userId);

  // Update user offline status
  await user.setOnlineStatus(false);

  // Notify other users that this user is offline
  socket.broadcast.emit('user_offline', {
    userId: userId,
    username: user.username,
    lastSeen: new Date()
  });

  console.log(`❌ User ${user.username} disconnected`);
};

/**
 * Handle joining a chat room
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Chat data
 */
const handleJoinChat = async (socket, data) => {
  try {
    const { chatId } = data;
    const userId = socket.userId;

    // Verify chat exists and user is participant
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isActive || !chat.hasParticipant(userId)) {
      socket.emit('error', { message: 'Access denied or chat not found' });
      return;
    }

    // Join the chat room
    socket.join(`chat_${chatId}`);

    // Notify user they joined the chat
    socket.emit('joined_chat', {
      chatId: chatId,
      message: 'Successfully joined chat'
    });

    // Notify other participants that user joined (optional)
    socket.to(`chat_${chatId}`).emit('user_joined_chat', {
      chatId: chatId,
      userId: userId,
      username: socket.user.username
    });

    console.log(`📝 User ${socket.user.username} joined chat ${chatId}`);
  } catch (error) {
    console.error('Error joining chat:', error);
    socket.emit('error', { message: 'Failed to join chat' });
  }
};

/**
 * Handle leaving a chat room
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Chat data
 */
const handleLeaveChat = async (socket, data) => {
  try {
    const { chatId } = data;
    const userId = socket.userId;

    // Leave the chat room
    socket.leave(`chat_${chatId}`);

    // Notify user they left the chat
    socket.emit('left_chat', {
      chatId: chatId,
      message: 'Successfully left chat'
    });

    // Notify other participants that user left (optional)
    socket.to(`chat_${chatId}`).emit('user_left_chat', {
      chatId: chatId,
      userId: userId,
      username: socket.user.username
    });

    console.log(`📝 User ${socket.user.username} left chat ${chatId}`);
  } catch (error) {
    console.error('Error leaving chat:', error);
    socket.emit('error', { message: 'Failed to leave chat' });
  }
};

/**
 * Handle sending a message
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Message data
 */
const handleSendMessage = async (socket, data) => {
  try {
    const userId = socket.userId;

    // Send message using the service
    const message = await messageService.sendMessage(userId, data);

    // Emit to all participants in the chat
    socket.to(`chat_${data.chatId}`).emit('new_message', {
      message: message,
      chatId: data.chatId
    });

    // Confirm to sender
    socket.emit('message_sent', {
      message: message,
      chatId: data.chatId
    });

    // Update chat's last activity
    const chat = await Chat.findById(data.chatId);
    if (chat) {
      chat.lastActivity = new Date();
      await chat.save();

      // Notify all participants about chat update
      socket.to(`chat_${data.chatId}`).emit('chat_updated', {
        chatId: data.chatId,
        lastActivity: chat.lastActivity,
        lastMessage: message._id
      });
    }

    console.log(`💬 Message sent in chat ${data.chatId} by ${socket.user.username}`);
  } catch (error) {
    console.error('Error sending message:', error);
    socket.emit('message_error', {
      error: error.message,
      originalData: data
    });
  }
};

/**
 * Handle marking messages as read
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Read data
 */
const handleMarkAsRead = async (socket, data) => {
  try {
    const { chatId, messageIds } = data;
    const userId = socket.userId;

    // Mark messages as read
    const count = await messageService.markMessagesAsRead(chatId, userId, messageIds);

    // Notify sender(s) that their messages were read
    socket.to(`chat_${chatId}`).emit('messages_read', {
      chatId: chatId,
      readBy: userId,
      username: socket.user.username,
      messageIds: messageIds,
      readAt: new Date()
    });

    // Confirm to the user
    socket.emit('messages_marked_read', {
      chatId: chatId,
      count: count
    });

    console.log(`📖 ${count} messages marked as read in chat ${chatId} by ${socket.user.username}`);
  } catch (error) {
    console.error('Error marking messages as read:', error);
    socket.emit('error', { message: 'Failed to mark messages as read' });
  }
};

/**
 * Handle typing indicator
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Typing data
 */
const handleTyping = (socket, data) => {
  const { chatId } = data;
  
  socket.to(`chat_${chatId}`).emit('user_typing', {
    chatId: chatId,
    userId: socket.userId,
    username: socket.user.username
  });
};

/**
 * Handle stop typing indicator
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Typing data
 */
const handleStopTyping = (socket, data) => {
  const { chatId } = data;
  
  socket.to(`chat_${chatId}`).emit('user_stopped_typing', {
    chatId: chatId,
    userId: socket.userId,
    username: socket.user.username
  });
};

/**
 * Handle message reactions
 * @param {Object} socket - Socket.IO socket object
 * @param {Object} data - Reaction data
 */
const handleMessageReaction = async (socket, data) => {
  try {
    const { messageId, emoji, action } = data; // action: 'add' or 'remove'
    const userId = socket.userId;

    let message;
    if (action === 'add') {
      message = await messageService.addReaction(messageId, userId, emoji);
    } else {
      message = await messageService.removeReaction(messageId, userId);
    }

    // Notify all participants in the chat
    socket.to(`chat_${message.chat}`).emit('message_reaction', {
      messageId: messageId,
      chatId: message.chat,
      userId: userId,
      username: socket.user.username,
      emoji: emoji,
      action: action,
      reactions: message.reactions
    });

    // Confirm to sender
    socket.emit('reaction_updated', {
      messageId: messageId,
      reactions: message.reactions
    });

    console.log(`😀 Reaction ${action} on message ${messageId} by ${socket.user.username}`);
  } catch (error) {
    console.error('Error handling reaction:', error);
    socket.emit('error', { message: 'Failed to update reaction' });
  }
};

/**
 * Main Socket.IO handler
 * @param {Object} io - Socket.IO instance
 */
const socketHandler = (io) => {
  // Authentication middleware
  io.use(authenticateSocket);

  // Handle connections
  io.on('connection', (socket) => {
    // Handle initial connection
    handleConnection(socket);

    // Chat room events
    socket.on('join_chat', (data) => handleJoinChat(socket, data));
    socket.on('leave_chat', (data) => handleLeaveChat(socket, data));

    // Message events
    socket.on('send_message', (data) => handleSendMessage(socket, data));
    socket.on('mark_read', (data) => handleMarkAsRead(socket, data));

    // Typing events
    socket.on('typing', (data) => handleTyping(socket, data));
    socket.on('stop_typing', (data) => handleStopTyping(socket, data));

    // Reaction events
    socket.on('message_reaction', (data) => handleMessageReaction(socket, data));

    // Handle disconnection
    socket.on('disconnect', () => handleDisconnection(socket));

    // Handle errors
    socket.on('error', (error) => {
      console.error('Socket error:', error);
    });
  });

  console.log('🚀 Socket.IO handler initialized');
};

module.exports = socketHandler;