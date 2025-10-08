<<<<<<< HEAD
# Unified Inbox - Multi-Platform Messaging Application

A modern, professional unified inbox application that consolidates messages from WhatsApp, Instagram, and Email into a single, intuitive interface with real-time messaging capabilities and conversation threading.

## 🚀 Features

- **Multi-Platform Integration**: WhatsApp, Instagram, and Email support
- **Real-time Messaging**: Socket.io powered instant messaging
- **Conversation Threading**: Messages grouped by conversation threads
- **Professional UI**: Built with React and Ant Design
- **User Authentication**: JWT-based secure authentication
- **Mock Data System**: Complete testing environment with admin controls
- **Responsive Design**: Works on desktop and mobile devices

## 🛠️ Technology Stack

### Frontend
- **React 18** - Modern UI framework
- **Ant Design** - Professional UI components
- **Socket.io Client** - Real-time communication
- **Axios** - HTTP client

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **Socket.io** - Real-time server
- **MongoDB** - Database
- **JWT** - Authentication
- **bcryptjs** - Password hashing

## 📁 Project Structure

```
unified-inbox/
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── contexts/       # React contexts
│   │   └── services/       # API services
│   └── public/            # Static assets
├── backend/               # Node.js backend
│   ├── models/           # Database models
│   ├── services/         # Business logic
│   ├── scripts/          # Utility scripts
│   └── config/           # Configuration
└── docs/                 # Documentation
```

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- MongoDB
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd unified-inbox
   ```

2. **Install dependencies**
   ```bash
   # Backend dependencies
   cd backend && npm install
   
   # Frontend dependencies
   cd ../client && npm install
   ```

3. **Setup environment**
   ```bash
   # Copy environment template
   cd backend
   cp config.example.env .env
   
   # Edit .env with your configuration
   nano .env
   ```

4. **Start the application**
   ```bash
   # Start backend server (Terminal 1)
   cd backend && npm start
   
   # Start frontend (Terminal 2)
   cd client && npm start
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5001

## 🎯 Usage

### Getting Started
1. **Register/Login**: Create an account or login
2. **Admin Panel**: Click "Admin Panel" in the header
3. **Seed Mock Data**: Click "Seed Mock Data" to populate your inbox
4. **View Messages**: Browse conversation threads in the main inbox
5. **Reply to Messages**: Click "Reply" on any message to continue conversations

### Admin Features
- **Mock Data Seeding**: Populate inbox with sample messages
- **Individual Message Sending**: Send specific platform messages
- **Automated Service**: Start/stop automatic message generation
- **Real-time Testing**: Test Socket.io functionality

## 📚 Documentation

- **[Message Normalization Guide](MESSAGE_NORMALIZATION_GUIDE.md)** - How messages are standardized across platforms
- **[Platform Extension Guide](PLATFORM_EXTENSION_GUIDE.md)** - Adding new messaging platforms
- **[Mock Data & Socket.io Explanation](MOCK_DATA_SOCKET_IO_EXPLANATION.txt)** - Technical implementation details

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user

### Messages
- `GET /api/messages` - Get user messages
- `POST /api/messages/send` - Send message
- `PUT /api/messages/:id/read` - Mark as read
- `GET /api/messages/unread-count` - Get unread count

### Admin
- `POST /api/admin/seed-mock-data` - Seed mock data
- `GET /api/admin/mock-data-status` - Get mock data status
- `POST /api/admin/send-mock-message` - Send mock message
- `POST /api/admin/mock-service/start` - Start automated service
- `POST /api/admin/mock-service/stop` - Stop automated service

## 🔌 Socket.io Events

### Client to Server
- `send_message` - Send a message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator

### Server to Client
- `new_message` - New message received
- `message_sent` - Message sent confirmation
- `user_typing` - User typing indicator
- `error` - Error notification

## 🏗️ Architecture

The application follows a modern three-tier architecture:

1. **Frontend Layer**: React components with Ant Design UI
2. **Backend Layer**: Express.js API with Socket.io
3. **Data Layer**: MongoDB with Mongoose ODM

### Key Design Patterns
- **Message Normalization**: Unified data structure across platforms
- **Conversation Threading**: Thread-based message organization
- **Real-time Communication**: Socket.io for instant updates
- **Service Layer**: Clean separation of business logic

## 🚀 Deployment

### Production Build
```bash
# Build frontend
cd client && npm run build

# Start production server
cd backend && npm start
```

### Environment Variables
```env
# Database
MONGODB_URI=mongodb://localhost:27017/unified-inbox

# JWT
JWT_SECRET=your-secret-key

# Server
PORT=5001
NODE_ENV=production

# CORS
CORS_ORIGIN=http://localhost:3000
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions, please refer to the documentation files or create an issue in the repository.

---

**Built with ❤️ for modern communication needs**
