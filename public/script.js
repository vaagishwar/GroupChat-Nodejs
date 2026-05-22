/**
 * Chat client - Vanilla JS + WebSocket
 */

const nameScreen = document.getElementById('name-screen');
const chatScreen = document.getElementById('chat-screen');
const nameInput = document.getElementById('name-input');
const joinBtn = document.getElementById('join-btn');
const messagesArea = document.getElementById('messages-area');
const messagesEl = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');

let ws = null;
let myName = '';

// WebSocket URL (works for same host)
const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
const wsUrl = `${wsProtocol}//${location.host}`;

function showChat() {
  nameScreen.classList.add('hidden');
  chatScreen.classList.remove('hidden');
  messageInput.focus();
}

function showNameScreen() {
  chatScreen.classList.add('hidden');
  nameScreen.classList.remove('hidden');
}

function connect() {
  try {
    ws = new WebSocket(wsUrl);
  } catch (err) {
    console.error('WebSocket error:', err);
    alert('Could not connect. Is the server running?');
    return;
  }

  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'join', name: myName }));
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);

      if (data.type === 'history') {
        data.messages.forEach((msg) => appendMessage(msg, false));
        scrollToBottom();
        return;
      }

      if (data.type === 'message') {
        appendMessage(data.message, data.message.name === myName);
        scrollToBottom();
      }

      if (data.type === 'user_joined' || data.type === 'user_left') {
        appendSystemMessage(
          data.type === 'user_joined' ? `${data.name} joined` : `${data.name} left`
        );
        scrollToBottom();
      }
    } catch (err) {
      console.error('Parse error:', err);
    }
  };

  ws.onclose = () => {
    appendSystemMessage('Disconnected. Refresh to reconnect.');
  };

  ws.onerror = () => {
    appendSystemMessage('Connection error.');
  };
}

function appendMessage(msg, isMine) {
  const div = document.createElement('div');
  div.className = `msg ${isMine ? 'msg-mine' : 'msg-other'}`;
  div.innerHTML = `
    <span class="msg-text">${escapeHtml(msg.text)}</span>
    <div class="msg-meta">${msg.name} · ${msg.time}</div>
  `;
  messagesEl.appendChild(div);
}

function appendSystemMessage(text) {
  const div = document.createElement('div');
  div.className = 'msg msg-system';
  div.textContent = text;
  messagesEl.appendChild(div);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function scrollToBottom() {
  messagesArea.scrollTop = messagesArea.scrollHeight;
}

function sendMessage() {
  const text = messageInput.value.trim();
  if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;

  ws.send(JSON.stringify({ type: 'message', text }));
  messageInput.value = '';
}

// Join
joinBtn.addEventListener('click', () => {
  myName = nameInput.value.trim();
  if (!myName) {
    nameInput.focus();
    return;
  }
  showChat();
  connect();
});

nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') joinBtn.click();
});

// Send
sendBtn.addEventListener('click', sendMessage);

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    sendMessage();
  }
});
