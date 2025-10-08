const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const config = require('./config');

// Import services
const MessageNormalizationService = require('./services/MessageNormalizationService');
const WhatsAppService = require('./services/WhatsAppService');

// Import models
const Message = require('./models/Message');
const User = require('./models/User');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: config.socket.cors,
});

const PORT = config.port;

// Connect to MongoDB
mongoose.connect(config.mongodb.uri, config.mongodb.options)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Initialize services
const messageNormalizer = new MessageNormalizationService();
const MockMessageService = require('./services/MockMessageService');
const mockMessageService = new MockMessageService(io);

// Middleware
app.use(cors(config.cors));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, config.jwt.secret, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Socket.io authentication middleware
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  
  if (!token) {
    return next(new Error('Authentication error'));
  }

  jwt.verify(token, config.jwt.secret, (err, decoded) => {
    if (err) {
      return next(new Error('Authentication error'));
    }
    socket.userId = decoded.userId;
    next();
  });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`User ${socket.userId} connected`);
  
  // Join user-specific room
  socket.join(`user_${socket.userId}`);
  
  // Handle message sending
  socket.on('send_message', async (data) => {
    try {
      console.log('Received message from socket:', data);
      const { platform, content, threadId, recipient } = data;
      
      // Create normalized message
      const messageData = {
        id: Date.now().toString(),
        platform,
        sender: {
          name: 'You',
          id: socket.userId,
        },
        recipient,
        content,
        timestamp: new Date(),
        read: false,
        threadId: threadId || `thread_${Date.now()}`,
        parentMessageId: threadId ? threadId : null,
        isReply: !!threadId,
        replyCount: 0,
        userId: socket.userId,
      };

      // Save to database
      const message = new Message(messageData);
      await message.save();
      console.log('Message saved successfully:', message.id);

      // Emit to user's room
      socket.to(`user_${socket.userId}`).emit('new_message', message);
      socket.emit('message_sent', message);

    } catch (error) {
      socket.emit('error', { message: 'Failed to send message' });
      console.error('Socket message error:', error);
    }
  });

  // Handle typing indicators
  socket.on('typing_start', (data) => {
    socket.to(`user_${socket.userId}`).emit('user_typing', {
      userId: socket.userId,
      threadId: data.threadId,
      isTyping: true,
    });
  });

  socket.on('typing_stop', (data) => {
    socket.to(`user_${socket.userId}`).emit('user_typing', {
      userId: socket.userId,
      threadId: data.threadId,
      isTyping: false,
    });
  });

  // Handle message read status
  socket.on('mark_read', async (data) => {
    try {
      const { messageId } = data;
      await Message.findByIdAndUpdate(messageId, { 
        read: true, 
        readAt: new Date() 
      });
      
      socket.emit('message_read', { messageId });
    } catch (error) {
      socket.emit('error', { message: 'Failed to mark message as read' });
    }
  });

  socket.on('disconnect', () => {
    console.log(`User ${socket.userId} disconnected`);
  });
});

// Mock data for different platforms with conversation threading
const mockMessages = {
  whatsapp: [
    {
      id: '1',
      platform: 'whatsapp',
      sender: 'John Doe',
      message: 'Hey! How are you doing?',
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      unread: true,
      avatar: 'https://via.placeholder.com/40/25D366/FFFFFF?text=JD',
      threadId: 'thread_1',
      isReply: false,
      replies: [
        {
          id: '1_reply_1',
          platform: 'whatsapp',
          sender: 'You',
          message: 'I\'m doing great! How about you?',
          timestamp: new Date(Date.now() - 1.5 * 60 * 60 * 1000).toISOString(),
          unread: false,
          avatar: 'https://via.placeholder.com/40/25D366/FFFFFF?text=YO',
          threadId: 'thread_1',
          isReply: true
        }
      ]
    },
    {
      id: '2',
      platform: 'whatsapp',
      sender: 'Sarah Wilson',
      message: 'Can we meet tomorrow?',
      timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
      unread: false,
      avatar: 'https://via.placeholder.com/40/25D366/FFFFFF?text=SW',
      threadId: 'thread_2',
      isReply: false,
      replies: []
    },
    {
      id: '3',
      platform: 'whatsapp',
      sender: 'Mike Chen',
      message: 'Thanks for the help!',
      timestamp: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
      unread: true,
      avatar: 'https://via.placeholder.com/40/25D366/FFFFFF?text=MC',
      threadId: 'thread_3',
      isReply: false,
      replies: []
    }
  ],
  instagram: [
    {
      id: '4',
      platform: 'instagram',
      sender: 'Emma Stone',
      message: 'Love your latest post! 🔥',
      timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      unread: true,
      avatar: 'https://via.placeholder.com/40/E4405F/FFFFFF?text=ES',
      threadId: 'thread_4',
      isReply: false,
      replies: []
    },
    {
      id: '5',
      platform: 'instagram',
      sender: 'Alex Rodriguez',
      message: 'Check out this cool place I found',
      timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
      unread: false,
      avatar: 'https://via.placeholder.com/40/E4405F/FFFFFF?text=AR',
      threadId: 'thread_5',
      isReply: false,
      replies: []
    }
  ],
  email: [
    {
      id: '6',
      platform: 'email',
      sender: 'noreply@company.com',
      subject: 'Weekly Newsletter',
      message: 'Here are this week\'s updates...',
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
      unread: true,
      avatar: 'https://via.placeholder.com/40/4285F4/FFFFFF?text=NL',
      threadId: 'thread_6',
      isReply: false,
      replies: []
    },
    {
      id: '7',
      platform: 'email',
      sender: 'support@service.com',
      subject: 'Your ticket has been resolved',
      message: 'We have successfully resolved your issue.',
      timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
      unread: false,
      avatar: 'https://via.placeholder.com/40/4285F4/FFFFFF?text=SP',
      threadId: 'thread_7',
      isReply: false,
      replies: []
    },
    {
      id: '8',
      platform: 'email',
      sender: 'billing@service.com',
      subject: 'Invoice #12345',
      message: 'Your monthly invoice is ready for review.',
      timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      unread: true,
      avatar: 'https://via.placeholder.com/40/4285F4/FFFFFF?text=BL',
      threadId: 'thread_8',
      isReply: false,
      replies: []
    }
  ]
};

// Authentication routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, firstName, lastName } = req.body;
    
    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { username }] 
    });
    
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }
    
    // Create new user
    const user = new User({
      username,
      email,
      password,
      firstName,
      lastName,
    });
    
    await user.save();
    
    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    res.status(201).json({
      message: 'User created successfully',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // Find user
    const user = await User.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Check password
    const isValidPassword = await user.comparePassword(password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    
    // Update last login
    await user.updateLastLogin();
    
    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, email: user.email },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    
    res.json({
      message: 'Login successful',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get current user profile
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    res.json({ user: user.toJSON() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Protected routes
app.get('/api/messages', authenticateToken, async (req, res) => {
  try {
    const { platform, limit = 50, offset = 0 } = req.query;
    
    const query = { 
      userId: req.user.userId, 
      deleted: false 
    };
    
    if (platform) {
      query.platform = platform;
    }
    
    const messages = await Message.find(query)
      .sort({ timestamp: -1 })
      .limit(parseInt(limit))
      .skip(parseInt(offset));
    
    res.json(messages);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/messages/send', authenticateToken, async (req, res) => {
  try {
    const { platform, content, threadId, recipient } = req.body;
    
    if (!platform || !content || !content.text) {
    return res.status(400).json({ error: 'Missing required fields' });
  }
  
    const messageData = {
    id: Date.now().toString(),
    platform,
      sender: {
        name: 'You',
        id: req.user.userId,
      },
      recipient: recipient || { name: 'Unknown', id: 'unknown' },
      content,
      timestamp: new Date(),
      read: false,
    threadId: threadId || `thread_${Date.now()}`,
    isReply: !!threadId,
      userId: req.user.userId,
    };
    
    const message = new Message(messageData);
    await message.save();
    
    // Emit real-time update
    io.to(`user_${req.user.userId}`).emit('new_message', message);
    
    res.status(201).json(message);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark message as read
app.put('/api/messages/:id/read', authenticateToken, async (req, res) => {
  try {
    const message = await Message.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.userId },
      { read: true, readAt: new Date() },
      { new: true }
    );
    
    if (!message) {
      return res.status(404).json({ error: 'Message not found' });
    }
    
    res.json(message);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get unread count
app.get('/api/messages/unread-count', authenticateToken, async (req, res) => {
  try {
    const { platform } = req.query;
    const count = await Message.getUnreadCount(req.user.userId, platform);
    res.json({ count });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Platform connection routes
app.post('/api/platforms/:platform/connect', authenticateToken, async (req, res) => {
  try {
    const { platform } = req.params;
    const credentials = req.body;
    
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    // Initialize platform service
    let platformService;
    switch (platform) {
      case 'whatsapp':
        platformService = new WhatsAppService(config.platforms.whatsapp);
        break;
      default:
        return res.status(400).json({ error: 'Unsupported platform' });
    }
    
    // Connect platform
    await platformService.initialize(credentials);
    await user.connectPlatform(platform, credentials);
    
    res.json({ message: `${platform} connected successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/platforms/:platform/disconnect', authenticateToken, async (req, res) => {
  try {
    const { platform } = req.params;
    
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    await user.disconnectPlatform(platform);
    
    res.json({ message: `${platform} disconnected successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Webhook routes for platform integrations
app.post('/api/webhooks/whatsapp', async (req, res) => {
  try {
    const whatsappService = new WhatsAppService(config.platforms.whatsapp);
    const messages = await whatsappService.handleWebhook({
      body: req.body,
      signature: req.headers['x-hub-signature-256'],
    });
    
    // Process and save messages
    for (const rawMessage of messages) {
      const normalizedMessage = messageNormalizer.normalize(rawMessage, 'whatsapp', 'default-user');
      const message = new Message(normalizedMessage);
      await message.save();
      
      // Emit real-time update
      io.emit('new_message', message);
    }
    
    res.status(200).json({ status: 'success' });
  } catch (error) {
    console.error('WhatsApp webhook error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Mock data seeding endpoint
app.post('/api/admin/seed-mock-data', authenticateToken, async (req, res) => {
  try {
    const { exec } = require('child_process');
    const path = require('path');
    
    // Run the seed script
    const scriptPath = path.join(__dirname, 'scripts', 'seedMockData.js');
    
    exec(`node ${scriptPath}`, (error, stdout, stderr) => {
      if (error) {
        console.error('Error running seed script:', error);
        return res.status(500).json({ error: 'Failed to seed mock data' });
      }
      
      console.log('Seed script output:', stdout);
      if (stderr) {
        console.error('Seed script stderr:', stderr);
      }
      
      res.json({ 
        message: 'Mock data seeded successfully',
        output: stdout 
      });
    });
  } catch (error) {
    console.error('Error seeding mock data:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get mock data status
app.get('/api/admin/mock-data-status', authenticateToken, async (req, res) => {
  try {
    const messageCount = await Message.countDocuments({ userId: req.user.userId });
    const platformCounts = await Message.aggregate([
      { $match: { userId: req.user.userId } },
      { $group: { _id: '$platform', count: { $sum: 1 } } }
    ]);
    
    res.json({
      totalMessages: messageCount,
      platformCounts: platformCounts,
      hasMockData: messageCount > 0
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Send mock message endpoint
app.post('/api/admin/send-mock-message', authenticateToken, async (req, res) => {
  try {
    const { platform } = req.body;
    await mockMessageService.sendMockMessageToUser(req.user.userId, platform);
    res.json({ message: 'Mock message sent successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start/stop mock message service
app.post('/api/admin/mock-service/:action', authenticateToken, async (req, res) => {
  try {
    const { action } = req.params;
    const { intervalMinutes = 2 } = req.body;
    
    if (action === 'start') {
      await mockMessageService.startSendingMockMessages(intervalMinutes);
      res.json({ message: 'Mock message service started' });
    } else if (action === 'stop') {
      mockMessageService.stopSendingMockMessages();
      res.json({ message: 'Mock message service stopped' });
    } else {
      res.status(400).json({ error: 'Invalid action. Use "start" or "stop"' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Helper function to get platform colors
function getPlatformColor(platform) {
  const colors = {
    whatsapp: '25D366',
    instagram: 'E4405F',
    email: '4285F4'
  };
  return colors[platform] || '6B7280';
}

// Serve static files from React app in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'client/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Socket.io server ready for real-time connections`);
});
