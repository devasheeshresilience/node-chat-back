# Chat Application Development Guide

This workspace contains a **full-stack real-time chat application** with Node.js/Express backend and Next.js/TypeScript frontend.

## Architecture Overview

### Backend (chat-back/)
- **Express.js** server with Socket.IO for real-time messaging
- **MongoDB/Mongoose** with schema-based models (`User`, `Chat`, `Message`)
- **JWT authentication** with access/refresh token pattern
- **Service layer** pattern: Controllers → Services → Models
- **Socket.IO rooms** for chat-based message routing

### Frontend (chat-frontend/)
- **Next.js 15** with App Router, TypeScript, and Tailwind CSS
- **Zustand** stores: `useAuthStore`, `useChatStore`, `useUIStore` with persistence
- **Socket.IO client** with typed events via `useSocket` hook
- **SWR** for API data fetching with automatic revalidation
- **File upload** with preview, drag-drop, and progress indicators
- **Real-time features**: typing indicators, reactions, online status

## Key Patterns & Conventions

### Authentication Flow
```javascript
// Backend: JWT middleware pattern in auth.js
const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
const decoded = jwt.verify(token, process.env.JWT_SECRET);
```
- Access tokens (15min) + Refresh tokens (7 days)
- Socket authentication via `socket.handshake.auth.token`
- Frontend auto-refresh in `api.ts` interceptors with fallback to login

### Real-time Messaging Architecture
- **Socket rooms**: `chat_${chatId}` and `user_${userId}`
- **Event flow**: Client → `socketHandler.js` → Service layer → Database → Broadcast
- **Typing indicators**: Temporary room-based events with 3-second timeout
- **Message delivery**: Optimistic UI updates + server confirmation
- **Reactions**: Real-time emoji reactions with optimistic updates

### Frontend State Management
```typescript
// Zustand pattern with persistence and optimistic updates
const { addMessage, updateMessage } = useChatStore();
// Optimistic update first, then reconcile with server
addMessage(chatId, optimisticMessage);
```
- **Auth state**: Persisted user data and tokens
- **Chat state**: Messages, typing indicators, online users
- **UI state**: Mobile/desktop layouts, modal visibility

### File Upload System
- **Backend**: Multer middleware with size/type restrictions
- **Frontend**: File preview, drag-drop, progress indicators
- **Flow**: Upload file → Get URL → Send message with file metadata

## Development Commands

### Backend Development
```bash
cd chat-back
npm run dev          # Nodemon with auto-reload
npm start            # Production mode
```

### Frontend Development  
```bash
cd chat-frontend
npm run dev          # Next.js with Turbopack
npm run build        # Production build with TypeScript checking
```

## Essential Files for AI Context

### Backend Architecture
- `server.js` - Main entry point with middleware setup
- `socket/socketHandler.js` - Real-time event orchestration
- `middleware/auth.js` - JWT authentication patterns
- `services/` - Business logic layer (don't put logic in controllers)

### Frontend Architecture
- `src/store/index.ts` - Zustand state management patterns  
- `src/hooks/useSocket.ts` - Socket.IO integration with React
- `src/lib/api.ts` - Axios setup with auth interceptors
- `src/types/index.ts` - Comprehensive TypeScript definitions
- `src/components/ChatInterface.tsx` - Main chat UI with file upload
- `src/utils/helpers.ts` - Common utilities and formatting

## Critical Implementation Details

### Socket.IO Integration
- **Authentication**: Required on connection via JWT token
- **Room management**: Auto-join user chats on connection
- **Error handling**: Always emit error events for failed operations
- **Typing debouncing**: Frontend handles timing, backend just broadcasts
- **Connection resilience**: Auto-reconnect with status indicators

### State Management (Frontend)
- **Auth persistence**: Zustand persisted store for tokens
- **Real-time sync**: Socket events update Zustand stores directly
- **Optimistic updates**: Add messages immediately, reconcile on confirmation
- **Mobile responsive**: UI store manages sidebar visibility and mobile layout

### Database Patterns
- **Soft deletes**: `isActive: false` instead of actual deletion
- **Populate strategy**: Always exclude passwords, include necessary user data
- **Indexing**: Critical for `participants.user`, `chat`, and `sender` fields
- **Message pagination**: Cursor-based with `before` parameter

### File Upload Handling
- **Size limits**: 10MB for files, 5MB for avatars
- **Type validation**: Client and server-side MIME type checking
- **Storage**: Files stored in `uploads/` with organized folder structure
- **Preview**: Client-side preview for images before upload

## UI/UX Patterns

### Component Architecture
- **Modal system**: Overlay modals for user profile, new chat creation
- **Mobile-first**: Responsive sidebar that becomes full-screen on mobile
- **Loading states**: Skeleton screens and loading spinners throughout
- **Error boundaries**: Toast notifications for user-friendly error handling

### Message Rendering
- **Date dividers**: Automatic insertion between different days
- **Message grouping**: Consecutive messages from same user
- **Reactions**: Hover-triggered emoji picker with real-time updates
- **File previews**: Inline image display with download links for files

## Security Considerations
- **Rate limiting**: Separate limits for auth (10/15min) vs general (100/15min)  
- **Input validation**: Joi schemas in `middleware/validation.js`
- **File uploads**: Multer with size/type restrictions, stored outside web root
- **CORS**: Configured for specific CLIENT_URL in production
- **XSS prevention**: All user content properly escaped in React