# Chat Backend API

A production-ready real-time chat application backend built with Node.js, Express, Socket.IO, and MongoDB.

## Features

- 🔐 JWT Authentication with refresh tokens
- 💬 Real-time messaging with Socket.IO
- 👥 Group and 1:1 chats
- 📱 RESTful API design
- 🔒 Security middleware and input validation
- 📊 MongoDB with Mongoose ODM
- 🚀 Production-ready architecture

## Tech Stack

- **Runtime**: Node.js (Latest LTS)
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose
- **Real-time**: Socket.IO
- **Authentication**: JWT with refresh tokens
- **Validation**: Joi
- **Security**: Helmet, CORS, Rate limiting
- **File Upload**: Multer

## Project Structure

```
chat-backend/
├── controllers/          # Request handlers
│   ├── authController.js
│   ├── chatController.js
│   ├── messageController.js
│   └── userController.js
├── middleware/           # Custom middleware
│   ├── auth.js
│   ├── validation.js
│   └── errorHandler.js
├── models/              # Mongoose schemas
│   ├── User.js
│   ├── Chat.js
│   └── Message.js
├── routes/              # Express routes
│   ├── auth.js
│   ├── chats.js
│   ├── messages.js
│   └── users.js
├── services/            # Business logic
│   ├── authService.js
│   ├── chatService.js
│   └── messageService.js
├── socket/              # Socket.IO events
│   └── socketHandler.js
├── utils/               # Utilities
│   ├── database.js
│   └── helpers.js
├── uploads/             # File uploads
├── .env.example         # Environment variables template
├── .gitignore
├── server.js            # Entry point
└── package.json
```

## Installation

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy environment variables:
   ```bash
   cp .env.example .env
   ```

4. Update `.env` with your configuration:
   ```
   PORT=3000
   MONGODB_URI=mongodb://localhost:27017/chatapp
   JWT_SECRET=your-super-secure-jwt-secret
   JWT_REFRESH_SECRET=your-super-secure-refresh-secret
   JWT_EXPIRES_IN=15m
   JWT_REFRESH_EXPIRES_IN=7d
   ```

## Running the Application

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:3000`

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh JWT token
- `POST /api/auth/logout` - User logout

### Users
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update user profile
- `POST /api/users/profile/avatar` - Upload profile picture

### Chats
- `GET /api/chats` - Get user's chat list
- `POST /api/chats` - Create new chat
- `GET /api/chats/:chatId` - Get chat details
- `PUT /api/chats/:chatId` - Update chat (group name, etc.)
- `DELETE /api/chats/:chatId` - Delete chat

### Messages
- `GET /api/messages/:chatId` - Get messages for a chat
- `POST /api/messages` - Send a message
- `PUT /api/messages/:messageId/read` - Mark message as read

## Socket.IO Events

### Client to Server
- `join_chat` - Join a chat room
- `leave_chat` - Leave a chat room
- `send_message` - Send a new message
- `mark_read` - Mark messages as read
- `typing` - User is typing
- `stop_typing` - User stopped typing

### Server to Client
- `new_message` - New message received
- `message_read` - Message marked as read
- `user_typing` - Another user is typing
- `user_stopped_typing` - User stopped typing
- `chat_updated` - Chat information updated

## Security Features

- JWT authentication with refresh tokens
- Password hashing with bcrypt
- Input validation with Joi
- CORS protection
- Rate limiting
- Security headers with Helmet
- File upload restrictions

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `MONGODB_URI` | MongoDB connection string | - |
| `JWT_SECRET` | JWT secret key | - |
| `JWT_REFRESH_SECRET` | JWT refresh secret key | - |
| `JWT_EXPIRES_IN` | JWT expiration time | 15m |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token expiration | 7d |

## Testing

```bash
npm test
```

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License.