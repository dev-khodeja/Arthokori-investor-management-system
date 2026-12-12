import { Server as SocketIOServer } from 'socket.io';
import { User } from '../models/User.js';
import { Admin } from '../models/Admin.js';
import { verifyToken } from '../utils/tokens.js';

let io = null;

export const initSockets = (httpServer, allowedOrigins) => {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) callback(null, true);
        else callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const decoded = verifyToken(token);
      if (decoded.role === 'user') {
        const u = await User.findById(decoded.id).select('fullName accountNo isActive');
        if (!u || !u.isActive) return next(new Error('User not found'));
        socket.userId   = u.accountNo;
        socket.userName = u.fullName;
        socket.userRole = 'user';
      } else {
        const a = await Admin.findById(decoded.id).select('name email role isActive');
        if (!a || !a.isActive) return next(new Error('Admin not found'));
        socket.userId   = a.email;
        socket.userName = a.name;
        socket.userRole = a.role;
      }
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.join('group:all');
    if (['admin', 'accountant'].includes(socket.userRole)) {
      socket.join('room:admins');
    }
    io.to('group:all').emit('user_online', { userId: socket.userId, online: true });

    socket.on('join_conversation', ({ conversationId } = {}) => {
      if (typeof conversationId !== 'string') return;
      if (conversationId.split('__').includes(String(socket.userId))) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('typing_start', ({ conversationId } = {}) => {
      if (!conversationId) return;
      socket.to(`conv:${conversationId}`).emit('typing', {
        userId: socket.userId, name: socket.userName, conversationId,
      });
    });

    socket.on('typing_stop', ({ conversationId } = {}) => {
      if (!conversationId) return;
      socket.to(`conv:${conversationId}`).emit('stop_typing', {
        userId: socket.userId, conversationId,
      });
    });

    socket.on('disconnect', () => {
      io.to('group:all').emit('user_online', { userId: socket.userId, online: false });
    });
  });

  return io;
};

export const getIO = () => io;

export const emitToUser = (userId, event, data) => {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, data);
};

export const emitToGroup = (event, data) => {
  if (!io) return;
  io.to('group:all').emit(event, data);
};

export const emitToConv = (convId, event, data) => {
  if (!io) return;
  io.to(`conv:${convId}`).emit(event, data);
};

export const emitToAdmins = (event, data) => {
  if (!io) return;
  io.to('room:admins').emit(event, data);
};

export default initSockets;
