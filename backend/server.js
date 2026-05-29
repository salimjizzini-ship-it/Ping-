const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);

// Setup Socket.io with permissive CORS for global client connections
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// In-memory store for active users: Map of socketId -> userObject
const activeUsers = new Map();

// Diagnostics HTML dashboard on GET /
app.get('/', (req, res) => {
  const usersArray = Array.from(activeUsers.values());
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Ping! Backend Status Dashboard</title>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;800&display=swap" rel="stylesheet">
      <style>
        body {
          background-color: #070709;
          color: #f8fafc;
          font-family: 'Outfit', sans-serif;
          margin: 0;
          padding: 24px;
          display: flex;
          flex-direction: column;
          align-items: center;
          min-height: 100vh;
        }
        .container {
          max-width: 800px;
          width: 100%;
        }
        .header {
          text-align: center;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }
        h1 {
          font-size: 2.5rem;
          font-weight: 800;
          background: linear-gradient(135deg, #a78bfa 0%, #22d3ee 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          margin: 0 0 8px 0;
        }
        .badge {
          background: rgba(16, 185, 129, 0.15);
          color: #34d399;
          border: 1px solid rgba(16, 185, 129, 0.3);
          padding: 6px 14px;
          border-radius: 99px;
          font-size: 0.85rem;
          font-weight: 600;
          display: inline-block;
        }
        .grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-top: 20px;
        }
        @media (max-width: 600px) {
          .grid { grid-template-columns: 1fr; }
        }
        .card {
          background: rgba(18, 18, 24, 0.65);
          backdrop-filter: blur(20px);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 20px;
          padding: 20px;
          box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
        }
        .card h2 {
          font-size: 1.1rem;
          margin-top: 0;
          margin-bottom: 15px;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .stat-value {
          font-size: 3rem;
          font-weight: 800;
          color: #22d3ee;
        }
        .user-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          max-height: 300px;
          overflow-y: auto;
        }
        .user-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          background: rgba(255, 255, 255, 0.03);
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.05);
        }
        .user-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .avatar {
          font-size: 1.4rem;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .info {
          display: flex;
          flex-direction: column;
        }
        .name { font-weight: 600; font-size: 0.9rem; }
        .tag { font-size: 0.72rem; color: #94a3b8; }
        .status { font-size: 0.78rem; color: #34d399; }
        .empty {
          text-align: center;
          color: #64748b;
          font-size: 0.9rem;
          padding: 20px 0;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>Ping! Backend Active ⚡</h1>
          <span class="badge">Online & Ready</span>
        </div>
        
        <div class="grid">
          <div class="card">
            <h2>Connections Summary</h2>
            <div class="stat-value">${usersArray.length}</div>
            <p style="margin: 10px 0 0 0; color: #94a3b8; font-size: 0.88rem;">
              Active WebSocket clients connected.
            </p>
          </div>

          <div class="card">
            <h2>Active Registries</h2>
            <div class="user-list">
              ${usersArray.length === 0 
                ? '<div class="empty">No mobile users active right now. Connect using Expo!</div>' 
                : usersArray.map(u => `
                  <div class="user-item">
                    <div class="user-left">
                      <div class="avatar" style="background: ${u.color}22; border: 1.5px solid ${u.color};">${u.avatar}</div>
                      <div class="info">
                        <span class="name">${u.nickname}</span>
                        <span class="tag">@${u.username}</span>
                      </div>
                    </div>
                    <span class="status">${u.status}</span>
                  </div>
                `).join('')
              }
            </div>
          </div>
        </div>
        
        <div class="card" style="margin-top: 20px;">
          <h2>Railway Server Diagnostics</h2>
          <div style="font-size: 0.85rem; color: #94a3b8; line-height: 1.6;">
            <strong>Port Listening:</strong> ${process.env.PORT || 3000}<br>
            <strong>Node Version:</strong> ${process.version}<br>
            <strong>System Time:</strong> ${new Date().toISOString()}<br>
            <strong>Sockets Active:</strong> ${io.engine.clientsCount}
          </div>
        </div>
      </div>
    </body>
    </html>
  `);
});

// Socket.io routing logic
io.on('connection', (socket) => {
  console.log(`[Socket] New connection established: ${socket.id}`);

  // 1. User Registration
  socket.on('register-user', (user) => {
    // Add to active users directory
    const userProfile = {
      socketId: socket.id,
      username: user.username.toLowerCase(),
      nickname: user.nickname,
      avatar: user.avatar,
      color: user.color,
      status: user.status || 'Available',
      joinedAt: Date.now()
    };
    
    activeUsers.set(socket.id, userProfile);
    console.log(`[Register] User @${userProfile.username} registered on socket ${socket.id}`);
    
    // Broadcast active user list to all connected clients
    broadcastUserList();
  });

  // 2. Relay Pings
  socket.on('send-ping', (pingData) => {
    const sender = activeUsers.get(socket.id);
    if (!sender) return;

    console.log(`[Ping] From @${sender.username} to @${pingData.receiverUsername.toLowerCase()} type: ${pingData.pingType}`);

    const receiverUsernameLower = pingData.receiverUsername.toLowerCase();
    
    // Find matching socket for receiver
    let receiverFound = false;
    for (const [sid, profile] of activeUsers.entries()) {
      if (profile.username === receiverUsernameLower) {
        // Forward ping message directly
        io.to(sid).emit('receive-ping', {
          id: pingData.id || Math.random().toString(36).substr(2, 9),
          pingType: pingData.pingType,
          senderUsername: sender.username,
          senderName: sender.nickname,
          senderAvatar: sender.avatar,
          senderColor: sender.color,
          timestamp: Date.now()
        });
        receiverFound = true;
      }
    }

    if (!receiverFound) {
      console.log(`[Ping] Target @${pingData.receiverUsername} not online. Saving for legacy or ignoring.`);
    }
  });

  // 3. Status changes
  socket.on('update-status', (newStatus) => {
    const user = activeUsers.get(socket.id);
    if (user) {
      user.status = newStatus;
      console.log(`[Status] User @${user.username} changed status to: "${newStatus}"`);
      broadcastUserList();
    }
  });

  // 4. Handle Disconnections
  socket.on('disconnect', () => {
    const user = activeUsers.get(socket.id);
    if (user) {
      console.log(`[Disconnect] User @${user.username} logged off.`);
      activeUsers.delete(socket.id);
      broadcastUserList();
    } else {
      console.log(`[Disconnect] Unregistered connection closed: ${socket.id}`);
    }
  });
});

// Helper to broadcast active list
function broadcastUserList() {
  const usersArray = Array.from(activeUsers.values()).map(u => ({
    username: u.username,
    nickname: u.nickname,
    avatar: u.avatar,
    color: u.color,
    status: u.status
  }));
  
  io.emit('user-list', usersArray);
}

// Open HTTP Server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`[Server] Ping! Realtime backend listening on port ${PORT}`);
});
