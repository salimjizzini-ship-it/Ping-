import { io } from 'socket.io-client';

let socket = null;

export const getSocket = () => socket;

export const connectSocket = (profile, backendUrl) => {
  // If socket is already connected, disconnect it first
  if (socket) {
    socket.disconnect();
  }

  // Sanitize the backend URL. Default to local dev server if blank
  const url = backendUrl || 'http://localhost:3000';
  console.log(`[Socket] Connecting to: ${url}`);

  socket = io(url, {
    transports: ['websocket'],
    forceNew: true,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10
  });

  socket.on('connect', () => {
    console.log(`[Socket] Connected with ID: ${socket.id}`);
    
    // Register our mobile client profile on connection
    socket.emit('register-user', {
      username: profile.username,
      nickname: profile.nickname,
      avatar: profile.avatar,
      color: profile.color,
      status: profile.status || 'Available'
    });
  });

  socket.on('connect_error', (err) => {
    console.warn(`[Socket] Connection error:`, err.message);
  });

  socket.on('disconnect', (reason) => {
    console.log(`[Socket] Disconnected: ${reason}`);
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

export const sendPing = (receiverUsername, pingType) => {
  if (socket && socket.connected) {
    const pingData = {
      id: Math.random().toString(36).substr(2, 9),
      pingType,
      receiverUsername: receiverUsername.toLowerCase(),
      timestamp: Date.now()
    };
    
    socket.emit('send-ping', pingData);
    return pingData;
  } else {
    console.warn('[Socket] Attempted send-ping while socket is disconnected.');
    return null;
  }
};

export const updateSocketStatus = (newStatus) => {
  if (socket && socket.connected) {
    socket.emit('update-status', newStatus);
  }
};
