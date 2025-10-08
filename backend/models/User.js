const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Basic user information
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
    minlength: 6,
  },
  firstName: {
    type: String,
    required: true,
    trim: true,
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
  },
  avatar: {
    type: String,
    sparse: true,
  },
  
  // User preferences
  preferences: {
    theme: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'light',
    },
    notifications: {
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: true,
      },
      desktop: {
        type: Boolean,
        default: true,
      },
    },
    language: {
      type: String,
      default: 'en',
    },
    timezone: {
      type: String,
      default: 'UTC',
    },
  },
  
  // Platform connections
  platformConnections: {
    whatsapp: {
      connected: {
        type: Boolean,
        default: false,
      },
      accessToken: {
        type: String,
        sparse: true,
      },
      phoneNumberId: {
        type: String,
        sparse: true,
      },
      webhookUrl: {
        type: String,
        sparse: true,
      },
      connectedAt: {
        type: Date,
        sparse: true,
      },
      lastSyncAt: {
        type: Date,
        sparse: true,
      },
    },
    instagram: {
      connected: {
        type: Boolean,
        default: false,
      },
      accessToken: {
        type: String,
        sparse: true,
      },
      instagramId: {
        type: String,
        sparse: true,
      },
      username: {
        type: String,
        sparse: true,
      },
      connectedAt: {
        type: Date,
        sparse: true,
      },
      lastSyncAt: {
        type: Date,
        sparse: true,
      },
    },
    gmail: {
      connected: {
        type: Boolean,
        default: false,
      },
      accessToken: {
        type: String,
        sparse: true,
      },
      refreshToken: {
        type: String,
        sparse: true,
      },
      email: {
        type: String,
        sparse: true,
      },
      connectedAt: {
        type: Date,
        sparse: true,
      },
      lastSyncAt: {
        type: Date,
        sparse: true,
      },
    },
    microsoft: {
      connected: {
        type: Boolean,
        default: false,
      },
      accessToken: {
        type: String,
        sparse: true,
      },
      refreshToken: {
        type: String,
        sparse: true,
      },
      email: {
        type: String,
        sparse: true,
      },
      connectedAt: {
        type: Date,
        sparse: true,
      },
      lastSyncAt: {
        type: Date,
        sparse: true,
      },
    },
  },
  
  // Account status
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended', 'pending'],
    default: 'active',
  },
  emailVerified: {
    type: Boolean,
    default: false,
  },
  emailVerificationToken: {
    type: String,
    sparse: true,
  },
  passwordResetToken: {
    type: String,
    sparse: true,
  },
  passwordResetExpires: {
    type: Date,
    sparse: true,
  },
  
  // Activity tracking
  lastLoginAt: {
    type: Date,
    sparse: true,
  },
  lastActivityAt: {
    type: Date,
    default: Date.now,
  },
  loginCount: {
    type: Number,
    default: 0,
  },
  
  // Subscription/Plan information
  subscription: {
    plan: {
      type: String,
      enum: ['free', 'basic', 'premium', 'enterprise'],
      default: 'free',
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired', 'trial'],
      default: 'active',
    },
    expiresAt: {
      type: Date,
      sparse: true,
    },
    features: {
      maxMessages: {
        type: Number,
        default: 1000,
      },
      maxPlatforms: {
        type: Number,
        default: 2,
      },
      realTimeSync: {
        type: Boolean,
        default: false,
      },
      advancedSearch: {
        type: Boolean,
        default: false,
      },
    },
  },
}, {
  timestamps: true,
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ status: 1 });
userSchema.index({ 'platformConnections.whatsapp.connected': 1 });
userSchema.index({ 'platformConnections.instagram.connected': 1 });
userSchema.index({ 'platformConnections.gmail.connected': 1 });
userSchema.index({ 'platformConnections.microsoft.connected': 1 });

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for connected platforms count
userSchema.virtual('connectedPlatformsCount').get(function() {
  let count = 0;
  if (this.platformConnections.whatsapp.connected) count++;
  if (this.platformConnections.instagram.connected) count++;
  if (this.platformConnections.gmail.connected) count++;
  if (this.platformConnections.microsoft.connected) count++;
  return count;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Instance methods
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.updateLastActivity = function() {
  this.lastActivityAt = new Date();
  return this.save();
};

userSchema.methods.updateLastLogin = function() {
  this.lastLoginAt = new Date();
  this.loginCount += 1;
  return this.save();
};

userSchema.methods.connectPlatform = function(platform, connectionData) {
  if (!this.platformConnections[platform]) {
    throw new Error(`Invalid platform: ${platform}`);
  }
  
  this.platformConnections[platform] = {
    ...this.platformConnections[platform],
    ...connectionData,
    connected: true,
    connectedAt: new Date(),
  };
  
  return this.save();
};

userSchema.methods.disconnectPlatform = function(platform) {
  if (!this.platformConnections[platform]) {
    throw new Error(`Invalid platform: ${platform}`);
  }
  
  this.platformConnections[platform] = {
    connected: false,
    accessToken: undefined,
    refreshToken: undefined,
    connectedAt: undefined,
    lastSyncAt: undefined,
  };
  
  return this.save();
};

userSchema.methods.isPlatformConnected = function(platform) {
  return this.platformConnections[platform]?.connected || false;
};

userSchema.methods.getConnectedPlatforms = function() {
  const platforms = [];
  Object.keys(this.platformConnections).forEach(platform => {
    if (this.platformConnections[platform].connected) {
      platforms.push(platform);
    }
  });
  return platforms;
};

// Static methods
userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase() });
};

userSchema.statics.findByUsername = function(username) {
  return this.findOne({ username: username.toLowerCase() });
};

userSchema.statics.findActiveUsers = function() {
  return this.find({ status: 'active' });
};

// JSON transformation
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.emailVerificationToken;
  delete userObject.passwordResetToken;
  delete userObject.passwordResetExpires;
  
  // Remove sensitive platform connection data
  Object.keys(userObject.platformConnections).forEach(platform => {
    delete userObject.platformConnections[platform].accessToken;
    delete userObject.platformConnections[platform].refreshToken;
  });
  
  return userObject;
};

module.exports = mongoose.model('User', userSchema);
