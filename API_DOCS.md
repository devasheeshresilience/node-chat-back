# Chat Backend API Documentation

## Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Set Environment Variables**
   Copy `.env.example` to `.env` and update the values:
   ```bash
   cp .env.example .env
   ```

3. **Start MongoDB**
   Make sure MongoDB is running on your system or use a cloud MongoDB service like MongoDB Atlas.

4. **Start Development Server**
   ```bash
   npm run dev
   ```

5. **Test API**
   The server will be available at `http://localhost:3000`
   
   Health check: `GET http://localhost:3000/health`

## API Overview

### Authentication Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/logout` - Logout user
- `GET /api/auth/me` - Get current user info

### User Management
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile
- `POST /api/users/profile/avatar` - Upload profile picture
- `GET /api/users/search?q=query` - Search users

### Chat Management
- `POST /api/chats` - Create new chat
- `GET /api/chats` - Get user's chats
- `GET /api/chats/:chatId` - Get chat details
- `PUT /api/chats/:chatId` - Update chat (group only)
- `DELETE /api/chats/:chatId` - Leave/delete chat

### Messaging
- `POST /api/messages` - Send message
- `GET /api/messages/:chatId` - Get chat messages
- `PUT /api/messages/:messageId/read` - Mark as read
- `PUT /api/messages/:messageId` - Edit message
- `DELETE /api/messages/:messageId` - Delete message

## Socket.IO Events

### Client → Server
- `join_chat` - Join chat room
- `send_message` - Send message
- `mark_read` - Mark messages as read
- `typing` - User is typing
- `stop_typing` - User stopped typing

### Server → Client
- `new_message` - New message received
- `messages_read` - Messages marked as read
- `user_typing` - User is typing
- `user_online`/`user_offline` - User status

## Sample Requests

### Register User
```javascript
POST /api/auth/register
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "password123",
  "bio": "Hello, I'm John!"
}
```

### Login
```javascript
POST /api/auth/login
{
  "email": "john@example.com",
  "password": "password123"
}
```

### Create Private Chat
```javascript
POST /api/chats
{
  "type": "private",
  "participants": ["user_id_here"]
}
```

### Create Group Chat
```javascript
POST /api/chats
{
  "name": "My Group",
  "type": "group",
  "participants": ["user1_id", "user2_id", "user3_id"]
}
```

### Send Message
```javascript
POST /api/messages
{
  "chatId": "chat_id_here",
  "content": "Hello everyone!",
  "type": "text"
}
```

## Socket.IO Client Example

```javascript
import io from 'socket.io-client';

const socket = io('http://localhost:3000', {
  auth: {
    token: 'your_jwt_token_here'
  }
});

// Join a chat
socket.emit('join_chat', { chatId: 'chat_id_here' });

// Send a message
socket.emit('send_message', {
  chatId: 'chat_id_here',
  content: 'Hello!',
  type: 'text'
});

// Listen for new messages
socket.on('new_message', (data) => {
  console.log('New message:', data.message);
});

// Listen for typing indicators
socket.on('user_typing', (data) => {
  console.log(`${data.username} is typing in chat ${data.chatId}`);
});
```

## Production Deployment

1. Set `NODE_ENV=production` in your environment
2. Use a process manager like PM2
3. Set up proper MongoDB connection
4. Configure reverse proxy (nginx)
5. Set up SSL certificates
6. Configure CORS for your frontend domain

## Security Features

- JWT authentication with refresh tokens
- Password hashing with bcrypt
- Input validation with Joi
- Rate limiting
- CORS protection
- Security headers with Helmet
- File upload restrictions

This backend provides a solid foundation for a WhatsApp-like chat application with real-time messaging, user management, and all essential features!