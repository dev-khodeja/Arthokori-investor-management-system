import { io } from 'socket.io-client';

const getRawBase = () => {
  const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api';
  return base.replace(/\/api\/?$/, '');
};

let socket = null;

const AUTH_ERROR_MESSAGES = new Set(['No token', 'Invalid token', 'User not found', 'Admin not found']);

export const initSocket = (token, onAuthError) => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }

  socket = io(getRawBase(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1500,
    timeout: 20000,
  });

  socket.on('connect', () => {
    console.log('✅ Socket connected:', socket.id);
  });

  socket.on('connect_error', (err) => {
    console.error('❌ Socket error:', err.message);
    if (onAuthError && AUTH_ERROR_MESSAGES.has(err.message)) {
      socket.disconnect();
      onAuthError();
    }
  });

  socket.on('disconnect', (reason) => {
    console.warn('⚠️ Socket disconnected:', reason);
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
};
