/**
 * Chat Model
 * Mongoose schema for chat rooms (1:1 and group chats)
 */

const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  name: {
    type: String,
    trim: true,
    maxlength: [50, 'Chat name cannot exceed 50 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [200, 'Chat description cannot exceed 200 characters']
  },
  type: {
    type: String,
    enum: ['private', 'group'],
    required: true,
    default: 'private'
  },
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    leftAt: {
      type: Date,
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  avatar: {
    type: String,
    default: null
  },
  lastMessage: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Message',
    default: null
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  isActive: {
    type: Boolean,
    default: true
  },
  settings: {
    allowMemberAdd: {
      type: Boolean,
      default: false // Only admins can add members by default
    },
    allowMemberRemove: {
      type: Boolean,
      default: false // Only admins can remove members by default
    },
    muteNotifications: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      mutedUntil: {
        type: Date,
        default: null // null means muted indefinitely
      }
    }]
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
chatSchema.index({ participants: 1 });
chatSchema.index({ lastActivity: -1 });
chatSchema.index({ type: 1 });
chatSchema.index({ 'participants.user': 1, isActive: 1 });

// Virtual for active participants count
chatSchema.virtual('activeParticipantsCount').get(function() {
  return this.participants.filter(p => p.isActive).length;
});

// Virtual for chat avatar URL
chatSchema.virtual('avatarUrl').get(function() {
  if (this.avatar) {
    return `${process.env.BASE_URL || 'http://localhost:3000'}/uploads/chats/${this.avatar}`;
  }
  return null;
});

// Method to check if user is participant
chatSchema.methods.hasParticipant = function(userId) {
  return this.participants.some(p => 
    p.user.toString() === userId.toString() && p.isActive
  );
};

// Method to check if user is admin
chatSchema.methods.isAdmin = function(userId) {
  const participant = this.participants.find(p => 
    p.user.toString() === userId.toString() && p.isActive
  );
  return participant && participant.role === 'admin';
};

// Method to add participant
chatSchema.methods.addParticipant = function(userId, role = 'member') {
  // Check if user is already a participant
  const existingParticipant = this.participants.find(p => 
    p.user.toString() === userId.toString()
  );

  if (existingParticipant) {
    // Reactivate if was inactive
    existingParticipant.isActive = true;
    existingParticipant.leftAt = null;
    existingParticipant.joinedAt = new Date();
    existingParticipant.role = role;
  } else {
    // Add new participant
    this.participants.push({
      user: userId,
      role: role,
      joinedAt: new Date(),
      isActive: true
    });
  }

  this.lastActivity = new Date();
  return this.save();
};

// Method to remove participant
chatSchema.methods.removeParticipant = function(userId) {
  const participant = this.participants.find(p => 
    p.user.toString() === userId.toString()
  );

  if (participant) {
    participant.isActive = false;
    participant.leftAt = new Date();
    this.lastActivity = new Date();
  }

  return this.save();
};

// Method to update last activity
chatSchema.methods.updateLastActivity = function() {
  this.lastActivity = new Date();
  return this.save();
};

// Method to get active participants
chatSchema.methods.getActiveParticipants = function() {
  return this.participants.filter(p => p.isActive);
};

// Method to check if chat is muted for user
chatSchema.methods.isMutedForUser = function(userId) {
  const muteSettings = this.settings.muteNotifications.find(m => 
    m.user.toString() === userId.toString()
  );

  if (!muteSettings) return false;

  // If mutedUntil is null, it's muted indefinitely
  if (!muteSettings.mutedUntil) return true;

  // Check if mute period has expired
  return muteSettings.mutedUntil > new Date();
};

// Pre-save middleware to set chat name for private chats
chatSchema.pre('save', function(next) {
  if (this.type === 'private' && !this.name) {
    // For private chats, name is not set (will be dynamically generated in frontend)
    this.name = null;
  }
  next();
});

module.exports = mongoose.model('Chat', chatSchema);