/**
 * Message Model
 * Mongoose schema for chat messages
 */

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Sender is required']
  },
  chat: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat',
    required: [true, 'Chat is required']
  },
  content: {
    type: String,
    required: [true, 'Message content is required'],
    maxlength: [1000, 'Message cannot exceed 1000 characters'],
    trim: true
  },
  type: {
    type: String,
    enum: ['text', 'image', 'file', 'audio', 'video', 'system'],
    default: 'text'
  },
  fileUrl: {
    type: String,
    default: null
  },
  fileName: {
    type: String,
    default: null
  },
  fileSize: {
    type: Number,
    default: null
  },
  mimeType: {
    type: String,
    default: null
  },
  readBy: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    readAt: {
      type: Date,
      default: Date.now
    }
  }],
  deliveredTo: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    deliveredAt: {
      type: Date,
      default: Date.now
    }
  }],
  replyTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null
  },
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: {
    type: Date,
    default: null
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  deletedAt: {
    type: Date,
    default: null
  },
  deletedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  reactions: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    emoji: {
      type: String,
      required: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
messageSchema.index({ chat: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ 'readBy.user': 1 });
messageSchema.index({ isDeleted: 1 });

// Virtual for file URL
messageSchema.virtual('fileFullUrl').get(function() {
  if (this.fileUrl) {
    return `${process.env.BASE_URL || 'http://localhost:3000'}/uploads/messages/${this.fileUrl}`;
  }
  return null;
});

// Virtual for read status
messageSchema.virtual('isRead').get(function() {
  return this.readBy && this.readBy.length > 0;
});

// Virtual for delivered status
messageSchema.virtual('isDelivered').get(function() {
  return this.deliveredTo && this.deliveredTo.length > 0;
});

// Method to mark as read by user
messageSchema.methods.markAsRead = function(userId) {
  // Check if already read by this user
  const alreadyRead = this.readBy.some(r => 
    r.user.toString() === userId.toString()
  );

  if (!alreadyRead) {
    this.readBy.push({
      user: userId,
      readAt: new Date()
    });
  }

  return this.save();
};

// Method to mark as delivered to user
messageSchema.methods.markAsDelivered = function(userId) {
  // Check if already delivered to this user
  const alreadyDelivered = this.deliveredTo.some(d => 
    d.user.toString() === userId.toString()
  );

  if (!alreadyDelivered) {
    this.deliveredTo.push({
      user: userId,
      deliveredAt: new Date()
    });
  }

  return this.save();
};

// Method to check if message is read by specific user
messageSchema.methods.isReadByUser = function(userId) {
  return this.readBy.some(r => 
    r.user.toString() === userId.toString()
  );
};

// Method to check if message is delivered to specific user
messageSchema.methods.isDeliveredToUser = function(userId) {
  return this.deliveredTo.some(d => 
    d.user.toString() === userId.toString()
  );
};

// Method to add reaction
messageSchema.methods.addReaction = function(userId, emoji) {
  // Remove existing reaction from this user
  this.reactions = this.reactions.filter(r => 
    r.user.toString() !== userId.toString()
  );

  // Add new reaction
  this.reactions.push({
    user: userId,
    emoji: emoji
  });

  return this.save();
};

// Method to remove reaction
messageSchema.methods.removeReaction = function(userId) {
  this.reactions = this.reactions.filter(r => 
    r.user.toString() !== userId.toString()
  );

  return this.save();
};

// Method to edit message
messageSchema.methods.editContent = function(newContent) {
  this.content = newContent;
  this.isEdited = true;
  this.editedAt = new Date();

  return this.save();
};

// Method to soft delete message
messageSchema.methods.softDelete = function(deletedBy) {
  this.isDeleted = true;
  this.deletedAt = new Date();
  this.deletedBy = deletedBy;

  return this.save();
};

// Method to get reaction summary
messageSchema.methods.getReactionSummary = function() {
  const summary = {};
  
  this.reactions.forEach(reaction => {
    if (summary[reaction.emoji]) {
      summary[reaction.emoji].count++;
      summary[reaction.emoji].users.push(reaction.user);
    } else {
      summary[reaction.emoji] = {
        count: 1,
        users: [reaction.user]
      };
    }
  });

  return summary;
};

// Pre-save middleware to validate file messages
messageSchema.pre('save', function(next) {
  if (this.type !== 'text' && this.type !== 'system' && !this.fileUrl) {
    return next(new Error('File URL is required for non-text messages'));
  }
  next();
});

module.exports = mongoose.model('Message', messageSchema);