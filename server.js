/**
 * Minimal WhatsApp-like Chat Server
 *
 * How to run (from the chat-app folder):
 *   1. npm install
 *   2. npm start
 *   OR: node server.js
 *
 * Server listens on port 3000.
 * Access from phone: use your laptop's local IP (e.g., 192.168.1.x:3000)
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// In-memory message store (resets on server restart)
const messages = [];

// MIME types for static files
const MIME_TYPES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.ico': 'image/x-icon',
};

// Create HTTP server for static files
const server = http.createServer((req, res) => {
  let filePath = path.join(PUBLIC_DIR, req.url === '/' ? 'index.html' : req.url);
  const ext = path.extname(filePath);

  // Security: prevent directory traversal
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not Found');
      } else {
        res.writeHead(500);
        res.end('Server Error');
      }
      return;
    }

    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

// WebSocket server
const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  let userName = null;

  // Send message history to new client
  ws.send(JSON.stringify({ type: 'history', messages }));

  ws.on('message', (data) => {
    try {
      const payload = JSON.parse(data.toString());

      if (payload.type === 'join') {
        userName = payload.name?.trim() || 'Anonymous';
        broadcast({ type: 'user_joined', name: userName }, ws);
        return;
      }

      if (payload.type === 'message' && userName) {
        const msg = {
          id: Date.now().toString(),
          name: userName,
          text: payload.text?.trim() || '',
          time: new Date().toTimeString().slice(0, 5), // HH:MM
        };

        if (msg.text) {
          messages.push(msg);
          broadcast({ type: 'message', message: msg });
        }
      }
    } catch (err) {
      console.error('Parse error:', err.message);
    }
  });

  ws.on('close', () => {
    if (userName) {
      broadcast({ type: 'user_left', name: userName }, ws);
    }
  });

  ws.on('error', (err) => {
    console.error('WebSocket error:', err.message);
  });
});

function broadcast(data, excludeWs = null) {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1 && client !== excludeWs) {
      client.send(payload);
    }
  });
}

// Listen on 0.0.0.0 so phone can access via local IP (e.g., 192.168.x.x:3000)
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Chat server running at http://localhost:${PORT}`);
  console.log(`Access from phone: http://<your-local-ip>:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use.`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});
