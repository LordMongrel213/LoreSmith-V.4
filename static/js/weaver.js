let currentTone = 'casual';
let pendingNotionContent = '';

// === Auto-resize textarea ===
function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 160) + 'px';
}

// === Keyboard handler ===
function handleKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
}

// === Set tone ===
async function setTone(tone) {
  const res = await fetch('/tone', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tone })
  });
  const data = await res.json();
  currentTone = data.tone;
  document.getElementById('btn-casual').classList.toggle('active', tone === 'casual');
  document.getElementById('btn-mystic').classList.toggle('active', tone === 'mystic');
  showToast(tone === 'mystic' ? '🔮 The oracle awakens…' : '😊 Speaking plainly now');
}

// === Chip suggestions ===
function sendChip(btn) {
  document.getElementById('prompt-input').value = btn.textContent;
  sendMessage();
}

// === Send message ===
async function sendMessage() {
  const input = document.getElementById('prompt-input');
  const prompt = input.value.trim();
  if (!prompt) return;

  hideEmpty();
  addMessage('user', prompt);
  input.value = '';
  input.style.height = 'auto';

  const typingEl = addTyping();
  setSending(true);

  try {
    const res = await fetch('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt })
    });
    const data = await res.json();
    typingEl.remove();

    if (data.error) {
      addMessage('weaver', '⚠ ' + data.error);
    } else {
      addMessage('weaver', data.reply, true);
    }
  } catch (err) {
    typingEl.remove();
    addMessage('weaver', '⚠ Could not reach Weaver. Check your connection.');
  }

  setSending(false);
  scrollBottom();
}

// === Add message to DOM ===
function addMessage(role, text, withNotion = false) {
  const msgs = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = `message ${role}`;

  const avatar = role === 'user' ? '🧑' : '🜲';
  const label  = role === 'user' ? 'You' : 'Weaver';

  let notionBtn = '';
  if (withNotion) {
    notionBtn = `<br/><button class="save-notion-btn" onclick="openModal(this)">📜 Save to Notion</button>`;
  }

  div.innerHTML = `
    <div class="avatar">${avatar}</div>
    <div class="bubble">
      <div class="bubble-meta">${label}</div>
      <div class="bubble-text">${escHtml(text)}</div>
      ${notionBtn}
    </div>
  `;

  if (withNotion) {
    div.querySelector('.save-notion-btn').dataset.content = text;
  }

  msgs.appendChild(div);
  scrollBottom();
}

// === Typing indicator ===
function addTyping() {
  const msgs = document.getElementById('messages');
  const div = document.createElement('div');
  div.className = 'typing-indicator';
  div.innerHTML = `
    <div class="avatar" style="background:radial-gradient(circle at 40% 40%,#2a1f3d,#110f18);border:1px solid #7b5ea7;font-size:17px;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;">🜲</div>
    <div class="typing-dots"><span></span><span></span><span></span></div>
  `;
  msgs.appendChild(div);
  scrollBottom();
  return div;
}

// === Notion modal ===
function openModal(btn) {
  pendingNotionContent = btn.dataset.content;
  document.getElementById('notion-title').value = '';
  document.getElementById('notion-modal').style.display = 'flex';
  setTimeout(() => document.getElementById('notion-title').focus(), 50);
}

function closeModal() {
  document.getElementById('notion-modal').style.display = 'none';
  pendingNotionContent = '';
}

document.getElementById('notion-modal').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

document.getElementById('notion-title').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') confirmNotionSave();
  if (e.key === 'Escape') closeModal();
});

async function confirmNotionSave() {
  const title = document.getElementById('notion-title').value.trim();
  if (!title) { document.getElementById('notion-title').focus(); return; }
  closeModal();

  const res = await fetch('/notion', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, content: pendingNotionContent })
  });
  const data = await res.json();
  showToast(data.success ? '✅ Saved to Notion!' : '❌ ' + data.message);
}

// === Clear history ===
async function clearHistory() {
  await fetch('/clear', { method: 'POST' });
  const msgs = document.getElementById('messages');
  msgs.innerHTML = '';
  showEmpty();
  showToast('🜲 The loom is cleared');
}

// === Helpers ===
function hideEmpty() {
  const e = document.getElementById('empty-state');
  if (e) e.style.display = 'none';
}

function showEmpty() {
  const msgs = document.getElementById('messages');
  const existing = document.getElementById('empty-state');
  if (!existing) {
    const e = document.createElement('div');
    e.id = 'empty-state';
    e.className = 'empty-state';
    e.innerHTML = `
      <span class="empty-rune">🧙</span>
      <div class="empty-title">The Loom Awaits</div>
      <div class="empty-sub">Ask about your world, your campaign,<br/>your characters, your myths.</div>
      <div class="suggestion-chips">
        <button class="chip" onclick="sendChip(this)">Help me name a mysterious guild</button>
        <button class="chip" onclick="sendChip(this)">What secrets might a cursed village hold?</button>
        <button class="chip" onclick="sendChip(this)">Describe a haunted forest encounter</button>
        <button class="chip" onclick="sendChip(this)">Create a morally grey antagonist</button>
      </div>
    `;
    msgs.appendChild(e);
  } else {
    existing.style.display = '';
  }
}

function setSending(val) {
  document.getElementById('send-btn').disabled = val;
  document.getElementById('prompt-input').disabled = val;
}

function scrollBottom() {
  const main = document.getElementById('chat-main');
  main.scrollTop = main.scrollHeight;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br/>');
}

function showToast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}