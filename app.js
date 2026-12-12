const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const API_BASE = String(window.AI_DESKTOP_CONFIG?.apiBase || '').replace(/\/$/, '');
const apiUrl = path => `${API_BASE}${path}`;

function getStoredApiToken() {
  return localStorage.getItem('ai2000.apiToken') || sessionStorage.getItem('ai2000.apiToken');
}
function saveApiToken(token, rememberMe) {
  localStorage.removeItem('ai2000.apiToken');
  sessionStorage.removeItem('ai2000.apiToken');
  if (!API_BASE || !token) return;
  (rememberMe ? localStorage : sessionStorage).setItem('ai2000.apiToken', token);
}
function clearApiToken() {
  localStorage.removeItem('ai2000.apiToken');
  sessionStorage.removeItem('ai2000.apiToken');
}

const providers = {
  deepseek: { name: 'DeepSeek', model: 'deepseek-flash', hint: 'sk-…', url: 'https://platform.deepseek.com/' },
  openai: { name: 'ChatGPT / OpenAI', model: 'gpt-6-luna', hint: 'sk-…', url: 'https://platform.openai.com/api-keys' },
  grok: { name: 'Grok / xAI', model: 'grok-4.7', hint: 'xai-…', url: 'https://console.x.ai/' },
  gemini: { name: 'Gemini', model: 'gemini-3.8-flash', hint: 'AIza…', url: 'https://aistudio.google.com/apikey' },
  custom: { name: 'Универсальный API', model: 'gpt-4o-mini', hint: 'API-ключ', url: '' }
};

// Remember the last used provider/model separately for each signed-in account.
function lastChatConfigKey() {
  const username = String(currentUser?.username || 'default').trim().toLowerCase();
  return `ai2000.lastChatConfig.${encodeURIComponent(username)}`;
}
function getLastChatConfig() {
  try {
    const value = JSON.parse(localStorage.getItem(lastChatConfigKey()) || 'null');
    if (!value || !providers[value.provider] || typeof value.model !== 'string') return null;
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(value.model)) return null;
    return { provider: value.provider, model: value.model };
  } catch { return null; }
}
function rememberLastChatConfig(provider, model) {
  if (!providers[provider] || typeof model !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(model)) return;
  try { localStorage.setItem(lastChatConfigKey(), JSON.stringify({ provider, model })); } catch { /* Storage may be disabled by the browser. */ }
}

let authMode = 'login';
let currentUser = null;
let keyStatus = {};
let customApiConfig = null;
let chats = [];
let zTop = 20;
let toastTimer;
let windowOffset = 0;
const MAX_DESKTOP_WINDOWS = 5;
const appMeta = { chat: ['✧','Новый чат'], history: ['◷','История'], settings: ['⌘','API-подключения'], people: ['♡','Чаты с людьми'], music: ['♫','Музыка'], python: ['⌘','Python'], notifications: ['♢','Уведомления'], appearance: ['✺','Темы и обои'], about: ['ⓘ','О программе'] };
function addLog() {}

async function api(url, options = {}) {
  const response = await fetch(apiUrl(url), {
    cache: 'no-store',
    credentials: API_BASE ? 'omit' : 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(API_BASE && getStoredApiToken() ? { Authorization: `Bearer ${getStoredApiToken()}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Ошибка сервера (${response.status})`);
  return data;
}

function showToast(message, type = 'info') {
  const toast = $('#toast');
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'ai-reply') showToast(`Новый ответ: ${event.data.title || 'ИИ завершил сообщение'}`, 'success');
  });
}

function confirmDialog({ title = 'Подтверждение', message = 'Продолжить?', confirmText = 'Подтвердить', danger = true } = {}) {
  const layer = $('#dialogLayer');
  $('#dialogTitle').textContent = title;
  $('#dialogMessage').textContent = message;
  $('#dialogConfirm').textContent = confirmText;
  $('#dialogIcon').textContent = danger ? '!' : '?';
  $('#dialogConfirm').classList.toggle('danger-button', danger);
  layer.classList.remove('hidden');
  const cancelButton = $('#dialogCancel');
  const confirmButton = $('#dialogConfirm');
  cancelButton.focus();

  return new Promise(resolve => {
    const finish = value => {
      layer.classList.add('hidden');
      cancelButton.removeEventListener('click', onCancel);
      confirmButton.removeEventListener('click', onConfirm);
      layer.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKeydown);
      resolve(value);
    };
    const onCancel = () => finish(false);
    const onConfirm = () => finish(true);
    const onBackdrop = event => { if (event.target === layer) finish(false); };
    const onKeydown = event => {
      if (event.key === 'Escape') finish(false);
    };
    cancelButton.addEventListener('click', onCancel);
    confirmButton.addEventListener('click', onConfirm);
    layer.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKeydown);
  });
}

function setAuthMode(mode) {
  authMode = mode;
  $$('.tab').forEach(button => button.classList.toggle('active', button.dataset.mode === mode));
  $('#authSubmit').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
  $('#authForm [name="password"]').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#authError').textContent = mode === 'register'
    ? 'Новый аккаунт будет храниться только в этой локальной базе данных.'
    : '';
}

$$('.tab').forEach(button => button.addEventListener('click', () => setAuthMode(button.dataset.mode)));
$('#authForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (API_BASE.includes('YOUR-BACKEND-DOMAIN')) {
    $('#authError').textContent = 'Сначала укажи настоящий HTTPS-адрес backend в github-pages/config.js.';
    return;
  }
  const form = new FormData(event.currentTarget);
  const submit = $('#authSubmit');
  submit.disabled = true;
  $('#authError').textContent = 'Проверка данных…';
  try {
    const result = await api(`/api/${authMode}`, {
      method: 'POST',
      body: JSON.stringify({ username: form.get('username'), password: form.get('password'), rememberMe: $('#rememberMe').checked })
    });
    currentUser = result.user;
    saveApiToken(result.token, $('#rememberMe').checked);
    addLog('success', `${authMode === 'login' ? 'Вход' : 'Регистрация'}: ${currentUser.username}`);
    $('#currentUser').textContent = currentUser.username;
    $('#userAvatar').textContent = currentUser.username.slice(0, 1).toUpperCase();
    await showDesktop();
  } catch (error) {
    addLog('error', `Авторизация: ${error.message}`);
    $('#authError').textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

async function showDesktop() {
  $('#authScreen').classList.add('hidden');
  $('#desktop').classList.remove('hidden');
  applyAppearance();
  try {
    await Promise.all([refreshKeys(), refreshChats()]);
    addLog('success', `Рабочий стол загружен для ${currentUser?.username || 'пользователя'}`);
    // The workspace opens empty. A chat is opened only when an explicit
    // notification/deep link includes ?chat=<id>.
    const requestedChat = new URLSearchParams(location.search).get('chat');
    if (requestedChat) {
      openWindow('chat', { id: requestedChat });
      history.replaceState({}, '', location.pathname + location.hash);
    }
    registerServiceWorkerSilently();
    tickClock();
    if (!Object.values(keyStatus).some(Boolean)) {
      setTimeout(() => showToast('Сначала добавь API-ключ в окне «Настройки API».', 'warning'), 400);
    }
  } catch (error) {
    addLog('error', `Не удалось загрузить рабочий стол: ${error.message}`);
    $('#desktop').classList.add('hidden');
    $('#authScreen').classList.remove('hidden');
    $('#authError').textContent = error.message;
  }
}

async function refreshKeys() {
  const data = await api('/api/keys');
  keyStatus = data.keys;
  customApiConfig = data.custom || null;
}
async function refreshChats() {
  chats = (await api('/api/chats')).chats;
}

function openWindow(type, data = {}) {
  const selector = type === 'chat' && data.id
    ? `.window[data-type="chat"][data-chat-id="${CSS.escape(data.id)}"]`
    : null;
  const existing = selector ? $(selector) : null;
  if (existing) { focusWindow(existing); return existing; }

  const activeWindows = $$('.window').filter(item => !item.classList.contains('is-closing'));
  if (activeWindows.length >= MAX_DESKTOP_WINDOWS) {
    showToast(`Можно открыть не более ${MAX_DESKTOP_WINDOWS} окон одновременно.`, 'warning');
    const first = activeWindows[0]; focusWindow(first); return first;
  }

  const titles = {
    chat: data.id ? 'AI Chat — Диалог' : 'AI Chat — Новый диалог',
    settings: 'Настройки API', history: 'Мои чаты', people: 'Чаты с людьми',
    music: 'Музыка', python: 'Python', notifications: 'Уведомления', appearance: 'Темы и обои', about: 'О программе'
  };
  const win = document.createElement('section');
  win.className = 'window is-entering';
    win.addEventListener('animationend', event => { if (event.target === win) win.classList.remove('is-entering'); }, { once: true });
  win.dataset.type = type;
  if (data.id) win.dataset.chatId = data.id;
  win.style.zIndex = String(++zTop);
  const icons = { chat: '✧', settings: '⌘', history: '◷', people: '♡', music: '♫', python: '⌘', notifications: '♢', appearance: '✺', about: 'ⓘ' };
  win.innerHTML = `
    <div class="window-header">
      <div class="window-heading"><span class="window-app-icon">${icons[type] || '◈'}</span><div class="window-title-wrap"><div class="window-title">${escapeHTML(titles[type] || 'Окно')}</div></div></div>
      <div class="window-controls">
        <button type="button" data-min title="Свернуть" aria-label="Свернуть">−</button>
        <button type="button" data-close title="Закрыть" aria-label="Закрыть">×</button>
      </div>
    </div>
    <div class="window-body"></div>`;
  $('#windows').append(win);

  $('[data-close]', win).addEventListener('click', () => {
    win._cleanup?.(); win.classList.add('is-closing');
    setTimeout(() => { win.remove(); layoutWindows(); renderTaskItems(); }, 150);
  });
  $('[data-min]', win).addEventListener('click', () => {
    win.classList.add('minimized'); layoutWindows(); renderTaskItems();
  });
  win.addEventListener('pointerdown', () => focusWindow(win));

  if (type === 'chat') renderChatWindow(win, data);
  if (type === 'settings') renderSettings(win);
  if (type === 'history') renderHistory(win);
  if (type === 'people') renderPeople(win);
  if (type === 'music') renderMusic(win);
  if (type === 'python') renderPython(win);
  if (type === 'notifications') renderNotifications(win);
  if (type === 'appearance') renderAppearance(win);
  if (type === 'about') renderAbout(win);
  focusWindow(win);
  return win;
}

function layoutWindows() {
  const area = $('#windows');
  if (!area) return;
  const visible = $$('.window', area).filter(win => !win.classList.contains('minimized') && !win.classList.contains('is-closing'));
  const active = visible.reduce((best, win) => !best || Number(win.style.zIndex || 0) > Number(best.style.zIndex || 0) ? win : best, null);
  visible.forEach((win, index) => {
    win.style.setProperty('--window-index', index);
    win.classList.toggle('mobile-active', win === active);
  });
  area.style.setProperty('--window-count', String(Math.max(1, visible.length)));
}

function focusWindow(win) {
  if (!win?.isConnected) return;
  win.classList.remove('minimized');
  win.style.zIndex = String(++zTop);
  $$('.window').forEach(item => item.classList.remove('mobile-active'));
  win.classList.add('mobile-active');
  layoutWindows();
  renderTaskItems();
}

function renderTaskItems() {
  const area = $('#taskItems');
  area.replaceChildren();
  $$('.window').forEach(win => {
    const button = document.createElement('button');
    button.className = `task-item${!win.classList.contains('minimized') ? ' active' : ''}`;
    button.type = 'button';
    const meta = appMeta[win.dataset.type] || ['◈', 'Приложение'];
    button.innerHTML = `<span class="task-icon">${meta[0]}</span><span class="task-label"></span>`;
    $('.task-label', button).textContent = $('.window-title', win).textContent;
    button.title = $('.window-title', win).textContent;
    button.addEventListener('click', () => {
      if (!win.classList.contains('minimized') && win.classList.contains('mobile-active')) win.classList.add('minimized');
      else focusWindow(win);
      layoutWindows(); renderTaskItems();
    });
    area.append(button);
  });
}

function addMessageActions(message, { editable = false, deletable = false } = {}) {
  if (message.querySelector('.message-actions')) return;
  const actions = document.createElement('div');
  actions.className = 'message-actions';
  const add = (action, label, title) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'message-action';
    button.dataset.action = action;
    button.title = title;
    button.textContent = label;
    actions.append(button);
  };
  add('copy', '⧉', 'Копировать сообщение');
  if (editable && message.dataset.messageId) add('edit', 'Изменить', 'Изменить сообщение');
  if (deletable && message.dataset.messageId) add('delete', 'Удалить', 'Удалить сообщение');
  message.append(actions);
}

function renderMarkdown(source) {
  const text = String(source ?? '').replace(/\r\n?/g, '\n');
  const codeBlocks = [];
  const withTokens = text.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
    const token = `\u0000CODE${codeBlocks.length}\u0000`;
    codeBlocks.push(`<pre class="md-code"><code>${escapeHTML(code.replace(/\n$/, ''))}</code></pre>`);
    return token;
  });
  const inline = value => {
    let out = escapeHTML(value);
    out = out.replace(/`([^`\n]+)`/g, '<code class="md-inline-code">$1</code>');
    out = out.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    out = out.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
    out = out.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>');
    out = out.replace(/(?<!_)_([^_\n]+)_(?!_)/g, '<em>$1</em>');
    return out;
  };
  const lines = withTokens.split('\n');
  const out=[]; let paragraph=[], listType=null;
  const flushP=()=>{if(paragraph.length){out.push(`<p>${paragraph.map(inline).join('<br>')}</p>`);paragraph=[];}};
  const flushL=()=>{if(listType){out.push(`</${listType}>`);listType=null;}};
  for(const line of lines){
    const tokenMatch=line.match(/^\u0000CODE(\d+)\u0000$/);
    if(tokenMatch){flushP();flushL();out.push(codeBlocks[Number(tokenMatch[1])]);continue;}
    const h=line.match(/^(#{1,3})\s+(.+)$/);
    const li=line.match(/^\s*([-*+] |\d+\. )(.+)$/);
    if(h){flushP();flushL();const n=h[1].length;out.push(`<h${n}>${inline(h[2])}</h${n}>`);continue;}
    if(li){flushP();const type=/^\s*\d/.test(line)?'ol':'ul';if(listType!==type){flushL();listType=type;out.push(`<${type}>`);}out.push(`<li>${inline(li[2])}</li>`);continue;}
    if(!line.trim()){flushP();flushL();continue;}
    flushL();paragraph.push(line);
  }
  flushP();flushL();
  return out.join('');
}

function createMessage(messagesElement, role, content, providerId, options = {}) {
  const message = document.createElement('article');
  message.className = `message ${role}`;
  if (options.id != null) message.dataset.messageId = String(options.id);
  const who = document.createElement('div');
  who.className = 'who';
  who.textContent = role === 'user' ? 'ВЫ' : providers[providerId]?.name || 'AI';
  const body = document.createElement('div');
  body.className = 'content';
  body.innerHTML = renderMarkdown(content);
  message.append(who, body);
  if (options.actions) addMessageActions(message, options.actions);
  messagesElement.append(message);
  messagesElement.scrollTop = messagesElement.scrollHeight;
  return message;
}

async function copyMessageText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Сообщение скопировано.', 'success');
  } catch {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.position = 'fixed'; field.style.opacity = '0';
    document.body.append(field); field.select();
    const copied = document.execCommand('copy'); field.remove();
    showToast(copied ? 'Сообщение скопировано.' : 'Не удалось скопировать сообщение.', copied ? 'success' : 'error');
  }
}

async function readEventStream(response, onEvent) {
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Ошибка сервера (${response.status})`);
  }
  if (!response.body) throw new Error('Браузер не поддерживает потоковый ответ.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '', eventName = 'message', dataLines = [];
  const dispatch = () => {
    if (!dataLines.length) { eventName = 'message'; return; }
    const raw = dataLines.join('\n'); dataLines = [];
    try { onEvent(eventName, JSON.parse(raw)); } catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    eventName = 'message';
  };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n'); buffer = lines.pop() || '';
    for (const rawLine of lines) {
      const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;
      if (!line) dispatch();
      else if (line.startsWith('event:')) eventName = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    }
  }
  buffer += decoder.decode();
  if (buffer.startsWith('data:')) dataLines.push(buffer.slice(5).trimStart());
  dispatch();
}

function renderChatWindow(win, initial = {}) {
  const body = $('.window-body', win);
  const providerOptions = Object.entries(providers)
    .map(([id, info]) => `<option value="${id}">${escapeHTML(info.name)}</option>`).join('');
  body.innerHTML = `
    <div class="chat-layout">
      <div class="chat-top">
        <label class="inline-label">Провайдер
          <select class="provider-select">${providerOptions}</select>
        </label>
        <label class="inline-label model-label">Модель ID
          <input class="model-input" maxlength="120" autocomplete="off" spellcheck="false">
        </label>
        <button class="secondary new-chat" type="button">＋ Новый</button>
      </div>
      <div class="messages" aria-live="polite"></div>
      <div class="chat-status" role="status">Выбери провайдера и напиши сообщение.</div>
      <div class="composer">
        <textarea maxlength="12000" placeholder="Напиши сообщение… (Enter — отправить, Shift+Enter — новая строка)"></textarea>
        <button class="secondary stop-generation" type="button" hidden>Остановить</button>
        <button class="primary send" type="button">Отправить</button>
      </div>
    </div>`;

  const providerSelect = $('.provider-select', body);
  const modelInput = $('.model-input', body);
  const messages = $('.messages', body);
  const status = $('.chat-status', body);
  const input = $('textarea', body);
  const sendButton = $('.send', body);
  const stopButton = $('.stop-generation', body);
  let chatId = initial.id || null;
  const rememberedConfig = getLastChatConfig();
  let currentProvider = initial.provider || rememberedConfig?.provider || 'deepseek';
  let currentModel = initial.model || (rememberedConfig?.provider === currentProvider
    ? rememberedConfig.model
    : (currentProvider === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[currentProvider].model));
  let busy = false;
  let generationController = null;
  let activeClientId = null;
  providerSelect.value = currentProvider;
  modelInput.value = currentModel;

  async function saveChatConfig() {
    const nextProvider = providerSelect.value;
    const nextModel = modelInput.value.trim();
    if (!/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(nextModel)) {
      status.textContent = 'Укажи корректный ID модели (латиница, цифры, точка, дефис или двоеточие).';
      return false;
    }
    if (chatId) {
      try {
        await api(`/api/chats/${chatId}`, {
          method: 'PATCH',
          body: JSON.stringify({ provider: nextProvider, model: nextModel })
        });
        await refreshChats();
      } catch (error) {
        providerSelect.value = currentProvider;
        modelInput.value = currentModel;
        status.textContent = error.message;
        return false;
      }
    }
    currentProvider = nextProvider;
    currentModel = nextModel;
    rememberLastChatConfig(currentProvider, currentModel);
    return true;
  }

  async function loadChat() {
    try {
      const result = await api(`/api/chats/${encodeURIComponent(chatId)}`);
      if (!result.chat || result.chat.id !== chatId) throw new Error('Сервер не вернул выбранный диалог.');
      currentProvider = result.chat.provider;
      currentModel = result.chat.model;
      rememberLastChatConfig(currentProvider, currentModel);
      providerSelect.value = currentProvider;
      modelInput.value = currentModel;
      messages.replaceChildren();
      const savedMessages = Array.isArray(result.chat.messages) ? result.chat.messages : [];
      for (const item of savedMessages) {
        if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') continue;
        const node = createMessage(messages, item.role, item.content, currentProvider, { id: item.id, actions: { editable: true, deletable: true } });
      }
      $('.window-title', win).textContent = result.chat.title || 'Сохранённый диалог';
      status.textContent = savedMessages.length
        ? `История загружена: ${savedMessages.length} сообщ.`
        : 'В этом диалоге пока нет сохранённых сообщений.';
      addLog('success', `Загружен диалог: ${result.chat.title} (${savedMessages.length} сообщений)`);
      renderTaskItems();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  async function sendMessage() {
    const content = input.value.trim();
    if (!content || busy) return;
    if (!await saveChatConfig()) return;
    input.value = '';
    busy = true;
    generationController = new AbortController();
    input.disabled = true;
    sendButton.disabled = true;
    stopButton.hidden = false;
    status.textContent = 'ИИ анализирует запрос';
    status.classList.add('busy');
    addLog('info', `Отправка сообщения → ${providers[currentProvider].name} / ${currentModel}`);
    let userNode = null;
    let assistantNode = null;
    let gotError = false;
    const clientId = crypto.randomUUID();
    activeClientId = clientId;
    try {
      if (!chatId) {
        const created = await api('/api/chats', {
          method: 'POST',
          body: JSON.stringify({ provider: currentProvider, model: currentModel })
        });
        chatId = created.chat.id;
        win.dataset.chatId = chatId;
      }
      const response = await fetch(apiUrl(`/api/chats/${encodeURIComponent(chatId)}/message`), {
        method: 'POST',
        cache: 'no-store',
        credentials: API_BASE ? 'omit' : 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          ...(API_BASE && getStoredApiToken() ? { Authorization: `Bearer ${getStoredApiToken()}` } : {})
        },
        body: JSON.stringify({ content, clientId }),
        signal: generationController.signal
      });
      await readEventStream(response, (event, data) => {
        if (event === 'user') {
          if (!userNode) userNode = createMessage(messages, 'user', data.message.content, currentProvider, { id: data.message.id, actions: { editable: true, deletable: true } });
        } else if (event === 'status') {
          status.textContent = data.text || 'ИИ работает…';
        } else if (event === 'delta') {
          if (!assistantNode) {
            assistantNode = createMessage(messages, 'assistant', '', currentProvider);
            assistantNode.classList.add('is-streaming');
          }
          const fragment = document.createElement('span');
          fragment.className = 'stream-fragment';
          fragment.textContent = data.text || '';
          $('.content', assistantNode).append(fragment);
          messages.scrollTop = messages.scrollHeight;
          status.textContent = 'ИИ печатает ответ…';
        } else if (event === 'done') {
          if (!assistantNode) assistantNode = createMessage(messages, 'assistant', data.message.content, currentProvider);
          assistantNode.dataset.messageId = String(data.message.id);
          $('.content', assistantNode).innerHTML = renderMarkdown(data.message.content);
          assistantNode.classList.remove('is-streaming');
          addMessageActions(assistantNode, { editable: true, deletable: true });
          status.textContent = 'Ответ получен и сохранён.';
          addLog('success', `Получен ответ от ${providers[currentProvider].name}`);
        } else if (event === 'stopped') {
          assistantNode?.classList.remove('is-streaming');
          status.textContent = data.partial ? 'Генерация остановлена. Частичный ответ сохранён.' : 'Генерация остановлена.';
          if (assistantNode && !assistantNode.dataset.messageId && data.partial) {
            // The partial response is saved server-side; refresh the conversation to obtain its ID.
            loadChat();
          }
        } else if (event === 'error') {
          assistantNode?.classList.remove('is-streaming');
          gotError = true;
          status.textContent = `Ошибка: ${data.error || 'Не удалось получить ответ.'}`;
          createMessage(messages, 'assistant error-message', status.textContent, currentProvider);
        }
      });
      if (!gotError) {
        await refreshChats();
        const saved = chats.find(chat => chat.id === chatId);
        if (saved) $('.window-title', win).textContent = saved.title;
        renderTaskItems();
      }
    } catch (error) {
      if (error.name === 'AbortError' || generationController?.signal.aborted) {
        status.textContent = 'Генерация остановлена.';
        await new Promise(resolve => setTimeout(resolve, 250));
        await loadChat();
        status.textContent = 'Генерация остановлена.';
      } else {
        addLog('error', `Ошибка запроса к ${providers[currentProvider].name}: ${error.message}`);
        createMessage(messages, 'assistant error-message', `Не удалось получить ответ: ${error.message}`, currentProvider);
        status.textContent = 'Произошла ошибка. Проверь API-ключ, ID модели и баланс провайдера.';
      }
    } finally {
      busy = false;
      generationController = null;
      activeClientId = null;
      input.disabled = false;
      sendButton.disabled = false;
      stopButton.hidden = true;
      status.classList.remove('busy');
      input.focus();
    }
  }

  stopButton.addEventListener('click', async () => {
    if (!busy || !chatId || !activeClientId) return;
    status.textContent = 'Останавливаю генерацию…';
    stopButton.disabled = true;
    try {
      await api(`/api/chats/${encodeURIComponent(chatId)}/message/${encodeURIComponent(activeClientId)}/stop`, { method: 'POST' });
    } catch (error) {
      showToast(`Не удалось остановить генерацию: ${error.message}`, 'error');
    } finally {
      stopButton.disabled = false;
    }
  });

  messages.addEventListener('click', async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const article = button.closest('.message');
    const messageId = article?.dataset.messageId;
    const content = $('.content', article);
    const action = button.dataset.action;
    if (action === 'copy') return copyMessageText(content.textContent);
    if (!messageId || !chatId) return;
    if (action === 'edit') {
      const next = window.prompt('Изменить сообщение:', content.textContent);
      if (next === null || !next.trim() || next.trim() === content.textContent) return;
      try {
        const data = await api(`/api/chats/${encodeURIComponent(chatId)}/messages/${messageId}`, { method: 'PATCH', body: JSON.stringify({ content: next.trim() }) });
        content.innerHTML = renderMarkdown(data.message.content);
        showToast('Сообщение изменено.', 'success');
      } catch (error) { showToast(error.message, 'error'); }
    } else if (action === 'delete') {
      const accepted = await confirmDialog({ title: 'Удалить сообщение?', message: 'Сообщение будет удалено из истории этого чата.', confirmText: 'Удалить' });
      if (!accepted) return;
      try {
        await api(`/api/chats/${encodeURIComponent(chatId)}/messages/${messageId}`, { method: 'DELETE' });
        article.remove();
        status.textContent = 'Сообщение удалено.';
      } catch (error) { showToast(error.message, 'error'); }
    }
  });

  providerSelect.addEventListener('change', () => {
    modelInput.value = providerSelect.value === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[providerSelect.value].model;
    saveChatConfig().then(ok => {
      if (ok) status.textContent = keyStatus[providerSelect.value]
        ? 'Провайдер изменён. Модель можно поменять вручную.'
        : 'Для этого провайдера ещё не сохранён API-ключ.';
    });
  });
  modelInput.addEventListener('change', () => saveChatConfig());
  modelInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); modelInput.blur(); }
  });
  sendButton.addEventListener('click', sendMessage);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  $('.new-chat', body).addEventListener('click', () => openWindow('chat'));

  if (chatId) loadChat();
  else status.textContent = keyStatus[currentProvider]
    ? 'API-ключ подключён. Можно начинать.'
    : 'Сначала добавь API-ключ в окне «Настройки API».';

  // Reconcile history after returning to the site while a server-side reply
  // was finishing in the background. This does not fake/animate completed text.
  const chatSyncTimer = setInterval(async () => {
    if (!win.isConnected || busy || !chatId || document.hidden) return;
    try {
      const result = await api(`/api/chats/${encodeURIComponent(chatId)}`);
      const knownIds = new Set([...messages.querySelectorAll('.message[data-message-id]')].map(node => node.dataset.messageId));
      let added = false;
      for (const item of (result.chat?.messages || [])) {
        if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') continue;
        if (knownIds.has(String(item.id))) continue;
        createMessage(messages, item.role, item.content, currentProvider, { id: item.id, actions: { editable: true, deletable: true } });
        added = true;
      }
      if (added) {
        status.textContent = 'История обновлена — новый ответ ИИ сохранён.';
        messages.scrollTop = messages.scrollHeight;
      }
    } catch { /* Offline or expired session; normal API handling remains available. */ }
  }, 3500);
  const previousCleanup = win._cleanup;
  win._cleanup = () => { clearInterval(chatSyncTimer); previousCleanup?.(); };
}

function renderSettings(win) {
  const body = $('.window-body', win);
  const custom = customApiConfig || {};
  body.innerHTML = `
    <div class="settings-intro">
      <h2>Подключение ИИ-провайдеров</h2>
      <p>Ключи шифруются на сервере и привязываются к аккаунту. После сохранения сайт не показывает полный ключ повторно.</p>
    </div>
    <div class="settings-grid">${Object.entries(providers).filter(([id]) => id !== 'custom').map(([id, info]) => `
      <section class="provider-card" data-provider="${id}">
        <div class="provider-heading"><h3>${escapeHTML(info.name)}</h3><span class="provider-mark">${providerStatusMark(id)}</span></div>
        <div class="key-status">${keyStatus[id] ? '● Ключ сохранён' : '○ Ключ не добавлен'}</div>
        <input class="key-input" type="password" autocomplete="new-password" placeholder="${escapeHTML(info.hint)}" aria-label="API-ключ ${escapeHTML(info.name)}">
        <div class="provider-actions">
          <button class="primary save-key" type="button">Сохранить</button>
          <button class="secondary test-key" type="button" ${keyStatus[id] ? '' : 'disabled'}>Проверить</button>
          <button class="secondary delete-key" type="button" ${keyStatus[id] ? '' : 'disabled'}>Удалить</button>
        </div>
        <a class="key-help" href="${info.url}" target="_blank" rel="noopener noreferrer">Где получить ключ ↗</a>
        <div class="provider-result" role="status"></div>
      </section>`).join('')}</div>
    <section class="provider-card custom-api-card" data-provider="custom">
      <div class="provider-heading"><h3>Универсальный API</h3><span class="provider-mark">${providerStatusMark('custom')}</span></div>
      <p class="custom-api-description">Подключай любой сервис с OpenAI-совместимым API: например, OpenRouter, Groq, Together AI или другой endpoint с методом <code>/chat/completions</code>.</p>
      <div class="key-status custom-key-status">${keyStatus.custom ? '● Подключение сохранено' : '○ Подключение не настроено'}</div>
      <div class="custom-api-fields">
        <label>Base URL API
          <input class="custom-base-url" type="url" inputmode="url" maxlength="1000" placeholder="https://api.example.com/v1" value="${escapeHTML(custom.baseUrl || '')}">
        </label>
        <label>ID модели
          <input class="custom-model" type="text" maxlength="120" spellcheck="false" placeholder="например, openai/gpt-4o-mini" value="${escapeHTML(custom.model || '')}">
        </label>
        <div class="custom-auth-fields">
          <label>HTTP-заголовок ключа
            <input class="custom-auth-header" type="text" maxlength="80" value="${escapeHTML(custom.authHeader || 'Authorization')}" placeholder="Authorization">
          </label>
          <label>Префикс
            <input class="custom-auth-prefix" type="text" maxlength="30" value="${escapeHTML(custom.authPrefix ?? 'Bearer')}" placeholder="Bearer">
          </label>
        </div>
        <label>API-ключ
          <input class="custom-key-input" type="password" autocomplete="new-password" placeholder="${keyStatus.custom ? 'Оставь пустым, чтобы не менять ключ' : 'Вставь API-ключ'}">
        </label>
      </div>
      <div class="provider-actions custom-api-actions">
        <button class="primary custom-save" type="button">Сохранить подключение</button>
        <button class="secondary custom-test" type="button" ${keyStatus.custom ? '' : 'disabled'}>Проверить</button>
        <button class="secondary custom-delete" type="button" ${keyStatus.custom ? '' : 'disabled'}>Удалить</button>
      </div>
      <div class="provider-result custom-result" role="status"></div>
    </section>
    <div class="settings-note">Универсальный режим поддерживает OpenAI-совместимый REST API: POST на <code>/chat/completions</code> с полями <code>model</code> и <code>messages</code>. Используй публичный HTTPS-адрес. API-ключ хранится зашифрованным на сервере и не отправляется браузером напрямую.</div>`;

  $$('.provider-card[data-provider]:not([data-provider="custom"])', body).forEach(card => {
    const provider = card.dataset.provider;
    const keyInput = $('.key-input', card);
    const keyStatusNode = $('.key-status', card);
    const result = $('.provider-result', card);
    const testButton = $('.test-key', card);
    const deleteButton = $('.delete-key', card);

    $('.save-key', card).addEventListener('click', async () => {
      const key = keyInput.value.trim();
      if (!key) { result.textContent = 'Сначала вставь API-ключ.'; return; }
      const saveButton = $('.save-key', card);
      saveButton.disabled = true;
      result.textContent = 'Сохраняю…';
      try {
        await api(`/api/keys/${provider}`, { method: 'PUT', body: JSON.stringify({ key }) });
        keyInput.value = '';
        keyStatus[provider] = true;
        addLog('success', `API-ключ ${providers[provider].name} сохранён (значение скрыто)`);
        keyStatusNode.textContent = '● Ключ сохранён';
        result.textContent = 'Сохранено. Можно проверить подключение.';
        testButton.disabled = false;
        deleteButton.disabled = false;
      } catch (error) {
        addLog('error', `Не удалось сохранить ключ ${providers[provider].name}: ${error.message}`);
        result.textContent = error.message;
      } finally {
        saveButton.disabled = false;
      }
    });

    testButton.addEventListener('click', async () => {
      testButton.disabled = true;
      result.textContent = 'Проверяю API…';
      try {
        const response = await api(`/api/keys/${provider}/test`, { method: 'POST' });
        result.textContent = `✓ ${response.message}`;
        addLog('success', `Проверка API ${providers[provider].name}: ${response.message}`);
        result.classList.add('success');
      } catch (error) {
        addLog('error', `Проверка API ${providers[provider].name}: ${error.message}`);
        result.textContent = `Ошибка: ${error.message}`;
        result.classList.remove('success');
      } finally {
        testButton.disabled = false;
      }
    });

    deleteButton.addEventListener('click', async () => {
      const accepted = await confirmDialog({ title: 'Удалить API-ключ?', message: `Ключ ${providers[provider].name} будет удалён из хранилища. Это действие нельзя отменить.`, confirmText: 'Удалить' });
      if (!accepted) return;
      try {
        await api(`/api/keys/${provider}`, { method: 'DELETE' });
        keyStatus[provider] = false;
        addLog('warn', `API-ключ ${providers[provider].name} удалён`);
        keyStatusNode.textContent = '○ Ключ не добавлен';
        result.textContent = 'Ключ удалён.';
        testButton.disabled = true;
        deleteButton.disabled = true;
      } catch (error) {
        addLog('error', `Не удалось удалить ключ ${providers[provider].name}: ${error.message}`);
        result.textContent = error.message;
      }
    });
  });

  const customCard = $('.custom-api-card', body);
  const customResult = $('.custom-result', customCard);
  const customSave = $('.custom-save', customCard);
  const customTest = $('.custom-test', customCard);
  const customDelete = $('.custom-delete', customCard);
  customSave.addEventListener('click', async () => {
    const payload = {
      baseUrl: $('.custom-base-url', customCard).value.trim(),
      model: $('.custom-model', customCard).value.trim(),
      authHeader: $('.custom-auth-header', customCard).value.trim() || 'Authorization',
      authPrefix: $('.custom-auth-prefix', customCard).value.trim(),
      key: $('.custom-key-input', customCard).value.trim()
    };
    if (!payload.baseUrl || !payload.model) { customResult.textContent = 'Укажи Base URL и ID модели.'; return; }
    customSave.disabled = true;
    customResult.textContent = 'Сохраняю настройки…';
    try {
      await api('/api/keys/custom', { method: 'PUT', body: JSON.stringify(payload) });
      $('.custom-key-input', customCard).value = '';
      await refreshKeys();
      $('.custom-key-status', customCard).textContent = '● Подключение сохранено';
      customResult.textContent = 'Сохранено. Теперь проверь подключение.';
      customTest.disabled = false;
      customDelete.disabled = false;
      showToast('Универсальный API сохранён.', 'success');
    } catch (error) {
      customResult.textContent = error.message;
    } finally {
      customSave.disabled = false;
    }
  });
  customTest.addEventListener('click', async () => {
    customTest.disabled = true;
    customResult.textContent = 'Отправляю тестовый запрос…';
    try {
      const response = await api('/api/keys/custom/test', { method: 'POST' });
      customResult.textContent = `✓ ${response.message}`;
      customResult.classList.add('success');
    } catch (error) {
      customResult.textContent = `Ошибка: ${error.message}`;
      customResult.classList.remove('success');
    } finally {
      customTest.disabled = false;
    }
  });
  customDelete.addEventListener('click', async () => {
    const accepted = await confirmDialog({ title: 'Удалить универсальный API?', message: 'Настройки endpoint и зашифрованный API-ключ будут удалены. Сохранённые диалоги останутся в истории.', confirmText: 'Удалить' });
    if (!accepted) return;
    try {
      await api('/api/keys/custom', { method: 'DELETE' });
      keyStatus.custom = false;
      customApiConfig = null;
      $('.custom-key-status', customCard).textContent = '○ Подключение не настроено';
      customResult.textContent = 'Подключение удалено.';
      customTest.disabled = true;
      customDelete.disabled = true;
      showToast('Универсальный API удалён.');
    } catch (error) {
      customResult.textContent = error.message;
    }
  });
}

function providerStatusMark(id) {
  return keyStatus[id] ? '●' : '○';
}

async function renderHistory(win) {
  const body = $('.window-body', win);
  async function draw() {
    body.innerHTML = '<div class="history-toolbar"><strong>Сохранённые диалоги</strong><button class="primary create-chat" type="button">＋ Новый чат</button></div><div class="chat-list"><p class="muted">Загружаю список…</p></div>';
    try {
      await refreshChats();
      const list = $('.chat-list', body);
      if (!chats.length) {
        list.innerHTML = '<div class="empty-state">Здесь появятся твои сохранённые диалоги.</div>';
      } else {
        list.innerHTML = chats.map(chat => `
          <div class="chat-row" data-id="${escapeHTML(chat.id)}">
            <div class="chat-row-info"><strong>${escapeHTML(chat.title)}</strong><span>${escapeHTML(providers[chat.provider]?.name || chat.provider)} · ${escapeHTML(chat.model)}</span></div>
            <div class="chat-row-actions"><button class="secondary open-chat" type="button">Открыть</button><button class="secondary delete-chat" type="button">Удалить</button></div>
          </div>`).join('');
        $$('.chat-row', list).forEach(row => {
          $('.open-chat', row).addEventListener('click', () => openWindow('chat', { id: row.dataset.id }));
          $('.delete-chat', row).addEventListener('click', async () => {
            const accepted = await confirmDialog({ title: 'Удалить диалог?', message: 'Переписка и все сохранённые сообщения будут удалены без возможности восстановления.', confirmText: 'Удалить' });
            if (!accepted) return;
            try {
              await api(`/api/chats/${row.dataset.id}`, { method: 'DELETE' });
              addLog('warn', `Удалён диалог ${row.dataset.id.slice(0, 8)}`);
              await draw();
            } catch (error) { showToast(error.message, 'error'); }
          });
        });
      }
      $('.create-chat', body).addEventListener('click', () => openWindow('chat'));
    } catch (error) {
      $('.chat-list', body).textContent = error.message;
    }
  }
  await draw();
}

const appearancePresets = {
  lavender: { label: 'Lavender', accent: '#b7a6ff', accent2: '#8b9dff', bg: '#171626', glow: 'rgba(153,125,255,.34)' },
  ocean: { label: 'Ocean', accent: '#83cfff', accent2: '#66b8c8', bg: '#101d29', glow: 'rgba(67,170,220,.34)' },
  mint: { label: 'Mint', accent: '#8be2c1', accent2: '#65c8a8', bg: '#10221f', glow: 'rgba(76,194,154,.30)' },
  rose: { label: 'Rose', accent: '#ffabc5', accent2: '#d994c8', bg: '#251722', glow: 'rgba(225,112,163,.30)' },
  amber: { label: 'Amber', accent: '#ffd18a', accent2: '#e7a96a', bg: '#241d16', glow: 'rgba(225,164,87,.30)' }
};
function getAppearance() {
  try { return JSON.parse(localStorage.getItem('ai2000.appearance') || '{}'); } catch { return {}; }
}
function applyAppearance(settings = getAppearance()) {
  const preset = appearancePresets[settings.preset] || appearancePresets.lavender;
  document.documentElement.dataset.theme = settings.mode || 'dark';
  document.documentElement.style.setProperty('--accent', preset.accent);
  document.documentElement.style.setProperty('--accent-2', preset.accent2);
  document.documentElement.style.setProperty('--wallpaper-glow', preset.glow);
  document.documentElement.style.setProperty('--desktop-base', preset.bg);
  const desktop = $('#desktop');
  if (desktop) {
    if (settings.customWallpaper) desktop.style.setProperty('--custom-wallpaper', `url("${settings.customWallpaper}")`);
    else desktop.style.removeProperty('--custom-wallpaper');
    desktop.dataset.wallpaper = settings.wallpaper || 'aurora';
  }
}
applyAppearance();

function renderAppearance(win) {
  const body = $('.window-body', win);
  const settings = getAppearance();
  const preset = settings.preset || 'lavender';
  body.innerHTML = `
    <div class="appearance-page">
      <div class="appearance-heading"><div><h2>Персонализация</h2><p>Настрой цвета интерфейса и фон рабочего стола.</p></div><span class="appearance-preview-mark">✺</span></div>
      <section class="appearance-section"><h3>Цветовая тема</h3><div class="theme-options">${Object.entries(appearancePresets).map(([id,p])=>`<button type="button" class="theme-swatch ${id===preset?'selected':''}" data-preset="${id}" style="--swatch:${p.accent};--swatch-bg:${p.bg}"><span></span><b>${p.label}</b></button>`).join('')}</div></section>
      <section class="appearance-section"><h3>Режим</h3><div class="segmented"><button type="button" data-mode="dark" class="${(settings.mode||'dark')==='dark'?'selected':''}">Тёмный</button><button type="button" data-mode="light" class="${settings.mode==='light'?'selected':''}">Светлый</button></div></section>
      <section class="appearance-section"><h3>Обои рабочего стола</h3><div class="wallpaper-options">
        <button type="button" data-wallpaper="aurora" class="wallpaper-card wallpaper-aurora ${(settings.wallpaper||'aurora')==='aurora'?'selected':''}"><span>Северное сияние</span></button>
        <button type="button" data-wallpaper="dusk" class="wallpaper-card wallpaper-dusk ${settings.wallpaper==='dusk'?'selected':''}"><span>Сумерки</span></button>
        <button type="button" data-wallpaper="waves" class="wallpaper-card wallpaper-waves ${settings.wallpaper==='waves'?'selected':''}"><span>Волны</span></button>
        <button type="button" data-wallpaper="mesh" class="wallpaper-card wallpaper-mesh ${settings.wallpaper==='mesh'?'selected':''}"><span>Мягкая сетка</span></button>
      </div>
      <label class="wallpaper-upload">Загрузить свои обои <input class="custom-wallpaper-input" type="file" accept="image/png,image/jpeg,image/webp"></label>
      <button class="secondary reset-wallpaper" type="button">Сбросить свои обои</button><p class="appearance-hint">Свои обои сохраняются только в этом браузере (до 2 МБ).</p></section>
    </div>`;
  const save = patch => { const next={...getAppearance(),...patch}; localStorage.setItem('ai2000.appearance',JSON.stringify(next)); applyAppearance(next); };
  $$('[data-preset]',body).forEach(btn=>btn.addEventListener('click',()=>{ save({preset:btn.dataset.preset}); $$('[data-preset]',body).forEach(x=>x.classList.toggle('selected',x===btn)); }));
  $$('[data-mode]',body).forEach(btn=>btn.addEventListener('click',()=>{save({mode:btn.dataset.mode});$$('[data-mode]',body).forEach(x=>x.classList.toggle('selected',x===btn));}));
  $$('[data-wallpaper]',body).forEach(btn=>btn.addEventListener('click',()=>{save({wallpaper:btn.dataset.wallpaper,customWallpaper:null});$$('[data-wallpaper]',body).forEach(x=>x.classList.toggle('selected',x===btn));}));
  $('.custom-wallpaper-input',body).addEventListener('change',event=>{const file=event.target.files?.[0];if(!file)return;if(file.size>2*1024*1024){showToast('Файл обоев должен быть меньше 2 МБ.','warning');return;}const reader=new FileReader();reader.onload=()=>{save({customWallpaper:reader.result});showToast('Свои обои применены.','success');};reader.readAsDataURL(file);});
  $('.reset-wallpaper',body).addEventListener('click',()=>{save({customWallpaper:null,wallpaper:'aurora'});showToast('Обои сброшены.');});
}

function renderPeople(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<div class="people-layout"><aside class="people-sidebar"><div class="people-sidebar-head"><div><h2>Люди</h2><p>Личные сообщения между аккаунтами</p></div><button class="secondary people-refresh" type="button" title="Обновить">↻</button></div><label class="people-search-label">Найти пользователя<input class="people-search" placeholder="Введи логин…" maxlength="24" autocomplete="off"></label><div class="people-search-results"></div><div class="people-divider"></div><strong class="people-list-title">Недавние диалоги</strong><div class="people-conversations"><p class="muted">Загружаю…</p></div></aside><section class="people-chat"><div class="people-chat-empty"><span>♡</span><b>Выбери собеседника</b><small>Найди пользователя по логину или открой недавний диалог.</small></div></section></div>`;
  const search=$('.people-search',body), results=$('.people-search-results',body), conversations=$('.people-conversations',body), chatPane=$('.people-chat',body);
  let peer=null, lastId=0, poll=null, conversationPoll=null, searchTimer=null, pendingSend=null;
  const stop=()=>{if(poll)clearInterval(poll);if(conversationPoll)clearInterval(conversationPoll);clearTimeout(searchTimer);poll=null;conversationPoll=null;};
  win._cleanup=stop;
  async function drawConversations(){try{const data=await api('/api/people/conversations');conversations.replaceChildren();if(!data.conversations.length){conversations.innerHTML='<p class="muted people-empty">Пока нет переписок.</p>';return;}for(const item of data.conversations){const b=document.createElement('button');b.className='people-contact';b.type='button';b.innerHTML=`<span class="people-avatar">${escapeHTML(item.username[0].toUpperCase())}</span><span><b>${escapeHTML(item.username)}</b><small>${escapeHTML(item.last_message.slice(0,48))}</small></span>`;b.addEventListener('click',()=>openPeer(item.username));conversations.append(b);}}catch(e){conversations.textContent=e.message;}}
  async function searchUsers(){const q=search.value.trim();results.replaceChildren();if(q.length<2)return;try{const data=await api(`/api/people/search?q=${encodeURIComponent(q)}`);if(!data.users.length){results.innerHTML='<small class="muted">Никого не найдено.</small>';return;}data.users.forEach(user=>{const b=document.createElement('button');b.type='button';b.className='people-result';b.textContent=user.username;b.addEventListener('click',()=>openPeer(user.username));results.append(b);});}catch(e){results.textContent=e.message;}}
  function appendMessage(item){const list=$('.people-message-list',chatPane);if(!list)return null;const existing=list.querySelector(`[data-message-id="${item.id}"]`);if(existing){$('.people-bubble',existing).innerHTML=renderMarkdown(item.content);lastId=Math.max(lastId,Number(item.id)||0);return existing;}const own=item.sender_id===currentUser?.id||item.sender===currentUser?.username;const row=document.createElement('div');row.className=`people-message ${own?'mine':''}`;row.dataset.messageId=String(item.id);const bubble=document.createElement('div');bubble.className='people-bubble';bubble.innerHTML=renderMarkdown(item.content);const meta=document.createElement('small');meta.textContent=`${own?'Вы':item.sender} · ${new Date(item.created_at+'Z').toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`;row.append(bubble,meta);const actions=document.createElement('div');actions.className='message-actions people-message-actions';const addAction=(action,label,title)=>{const b=document.createElement('button');b.type='button';b.className='message-action';b.dataset.action=action;b.title=title;b.textContent=label;actions.append(b);};addAction('copy','⧉','Копировать сообщение');if(own){addAction('edit','Изменить','Изменить сообщение');addAction('delete','Удалить','Удалить сообщение');}row.append(actions);list.append(row);lastId=Math.max(lastId,Number(item.id)||0);return row;}
  let loadingMessages=false;
  async function loadMessages(initial=false){if(!peer||loadingMessages)return;const requestedPeer=peer;const previousLastId=lastId;loadingMessages=true;try{const data=await api(`/api/people/messages/${encodeURIComponent(requestedPeer)}?after=0`);if(peer!==requestedPeer)return;const list=$('.people-message-list',chatPane);if(initial){list.replaceChildren();lastId=0;}const received=new Set(data.messages.map(item=>String(item.id)));const hasNew=data.messages.some(item=>Number(item.id)>previousLastId);for(const item of data.messages)appendMessage(item);for(const row of [...list.querySelectorAll('.people-message')])if(!received.has(row.dataset.messageId))row.remove();if(initial||hasNew)list.scrollTop=list.scrollHeight;}catch(e){$('.people-chat-status',chatPane).textContent=e.message;}finally{loadingMessages=false;}}
  async function openPeer(username){peer=username;stop();lastId=0;chatPane.innerHTML=`<div class="people-chat-head"><span class="people-avatar large">${escapeHTML(username[0].toUpperCase())}</span><div><b>${escapeHTML(username)}</b><small>Личный диалог</small></div></div><div class="people-message-list"></div><div class="people-chat-status">Сообщения обновляются автоматически.</div><form class="people-composer"><textarea maxlength="4000" placeholder="Сообщение… (Enter — отправить)" required></textarea><button class="primary" type="submit">Отправить</button></form>`;await loadMessages(true);const list=$('.people-message-list',chatPane);list.addEventListener('click',async event=>{const button=event.target.closest('[data-action]');if(!button)return;const row=button.closest('.people-message');const id=row?.dataset.messageId;const bubble=$('.people-bubble',row);const action=button.dataset.action;if(action==='copy')return copyMessageText(bubble.textContent);if(!id||!row.classList.contains('mine'))return;if(action==='edit'){const next=window.prompt('Изменить сообщение:',bubble.textContent);if(next===null||!next.trim()||next.trim()===bubble.textContent)return;try{const data=await api(`/api/people/messages/${encodeURIComponent(peer)}/${id}`,{method:'PATCH',body:JSON.stringify({content:next.trim()})});bubble.innerHTML=renderMarkdown(data.message.content);showToast('Сообщение изменено.','success');await drawConversations();}catch(error){showToast(error.message,'error');}}else if(action==='delete'){const accepted=await confirmDialog({title:'Удалить сообщение?',message:'Сообщение будет удалено у обоих участников переписки.',confirmText:'Удалить'});if(!accepted)return;try{await api(`/api/people/messages/${encodeURIComponent(peer)}/${id}`,{method:'DELETE'});row.remove();showToast('Сообщение удалено.','success');await drawConversations();}catch(error){showToast(error.message,'error');}}});const form=$('.people-composer',chatPane),field=$('textarea',form);form.addEventListener('submit',async e=>{e.preventDefault();const content=field.value.trim();if(!content)return;const destination=peer;const clientId=pendingSend?.destination===destination&&pendingSend.content===content?pendingSend.clientId:crypto.randomUUID();const sendRecord={destination,content,clientId};pendingSend=sendRecord;field.disabled=true;try{const data=await api(`/api/people/messages/${encodeURIComponent(destination)}`,{method:'POST',body:JSON.stringify({content,clientId})});if(pendingSend===sendRecord)pendingSend=null;if(peer===destination){appendMessage(data.message);lastId=Math.max(lastId,data.message.id);field.value='';$('.people-message-list',chatPane).scrollTop=$('.people-message-list',chatPane).scrollHeight;}await drawConversations();}catch(err){showToast(err.message,'error');}finally{field.disabled=false;field.focus();}});field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});poll=setInterval(()=>{if(!win.isConnected){stop();return;}loadMessages(false);},2500);conversationPoll=setInterval(()=>{if(!win.isConnected){stop();return;}drawConversations();},10000);await drawConversations();}
  search.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(searchUsers,250);});$('.people-refresh',body).addEventListener('click',drawConversations);drawConversations();
}


function renderMusic(win) {
  const body = $('.window-body', win);
  body.innerHTML = `
    <section class="music-app">
      <div class="music-heading"><div><h2>Музыка</h2><p>Spotify и SoundCloud — через официальные плееры.</p></div><span class="music-note">♫</span></div>
      <form class="music-search-form"><label>Поиск музыки<input class="music-search-query" type="search" placeholder="Название трека или исполнителя" maxlength="180" required></label><label>Сервис<select class="music-search-service"><option value="spotify">Spotify</option><option value="soundcloud">SoundCloud</option></select></label><button class="primary" type="submit">Найти</button></form>
      <p class="music-search-note">Поиск откроется в выбранном сервисе. Выбери трек и вставь его ссылку ниже для встроенного воспроизведения.</p>
      <form class="music-link-form"><label>Ссылка на трек, альбом или плейлист<input class="music-url" type="url" placeholder="Вставь ссылку Spotify или SoundCloud" required></label><button class="primary" type="submit">Открыть</button></form>
      <div class="music-error" role="status"></div>
      <div class="music-embed-wrap"><div class="music-empty"><span>♫</span><b>Выбери музыку</b><small>Вставь ссылку Spotify / SoundCloud или открой свой аудиофайл ниже.</small></div></div>
      <div class="music-source-row"><a class="secondary music-original hidden" target="_blank" rel="noopener noreferrer">Открыть оригинал ↗</a></div>
      <section class="local-audio-card"><div><strong>Локальные аудиофайлы</strong><p>Воспроизведение файлов с устройства. Можно скачать выбранный собственный файл обратно.</p></div><label class="secondary music-file-label">Выбрать файл<input class="music-file" type="file" accept="audio/*" hidden></label><div class="local-track-name">Файл не выбран</div><audio class="local-audio" controls preload="metadata"></audio><a class="secondary local-download hidden" download>Скачать свой файл</a></section>
      <p class="music-legal">Spotify не разрешает скачивать музыку из веб-плеера. В SoundCloud скачивание доступно только для треков, где автор включил официальную загрузку — используй кнопку Download на странице трека. Здесь нет обхода DRM или ограничений авторов.</p>
    </section>`;
  const searchForm = $('.music-search-form', body);
  searchForm.addEventListener('submit', event => { event.preventDefault(); const q=$('.music-search-query',body).value.trim(); if(!q)return; const service=$('.music-search-service',body).value; const target=service==='spotify'?`https://open.spotify.com/search/${encodeURIComponent(q)}`:`https://soundcloud.com/search?q=${encodeURIComponent(q)}`; window.open(target,'_blank','noopener,noreferrer'); });
  const form = $('.music-link-form', body), input = $('.music-url', body), frameWrap = $('.music-embed-wrap', body), error = $('.music-error', body), original = $('.music-original', body);
  const audio = $('.local-audio', body), fileInput = $('.music-file', body), fileName = $('.local-track-name', body), download = $('.local-download', body);
  let localObjectUrl = null;
  win._cleanup = () => { if (localObjectUrl) URL.revokeObjectURL(localObjectUrl); };
  form.addEventListener('submit', event => {
    event.preventDefault(); error.textContent = '';
    let url;
    try { url = new URL(input.value.trim()); } catch { error.textContent = 'Вставь корректную ссылку.'; return; }
    let embedUrl = '';
    if (url.hostname === 'open.spotify.com' || url.hostname === 'www.spotify.com') {
      const match = url.pathname.match(/\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
      if (!match) { error.textContent = 'Не удалось распознать ссылку Spotify.'; return; }
      embedUrl = `https://open.spotify.com/embed/${match[1]}/${match[2]}`;
    } else if (url.hostname === 'soundcloud.com' || url.hostname === 'www.soundcloud.com' || url.hostname === 'm.soundcloud.com') {
      if (url.pathname === '/' || url.pathname.startsWith('/discover')) { error.textContent = 'Нужна ссылка на конкретный трек или плейлист SoundCloud.'; return; }
      embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(url.href)}&color=%23a99cff&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&visual=true`;
    } else { error.textContent = 'Поддерживаются только ссылки open.spotify.com и soundcloud.com.'; return; }
    const iframe = document.createElement('iframe');
    iframe.className = 'music-embed'; iframe.src = embedUrl; iframe.title = 'Музыкальный плеер';
    iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
    iframe.loading = 'lazy'; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    frameWrap.replaceChildren(iframe);
    original.href = url.href; original.classList.remove('hidden');
  });
  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]; if (!file) return;
    if (!file.type.startsWith('audio/')) { showToast('Выбери аудиофайл.', 'warning'); return; }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    localObjectUrl = URL.createObjectURL(file); audio.src = localObjectUrl;
    fileName.textContent = file.name; download.href = localObjectUrl; download.download = file.name;
    download.classList.remove('hidden'); audio.load();
  });
}

function renderPython(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<section class="python-app"><div class="python-heading"><div><h2>Python</h2><p>Код выполняется локально в браузере через WebAssembly — не на сервере сайта.</p></div><span class="python-mark">Py</span></div><div class="python-toolbar"><span class="python-runtime-status">Среда Python ещё не загружена</span><button class="secondary python-load" type="button">Загрузить Python</button><button class="primary python-run" type="button" disabled>▶ Запустить</button><button class="secondary python-stop" type="button" disabled>Остановить</button></div><textarea class="python-editor" spellcheck="false" autocapitalize="off" autocomplete="off">print("Привет из Python!")

for i in range(5):
    print("Число:", i)</textarea><div class="python-output-head"><b>Вывод</b><button class="secondary python-clear" type="button">Очистить</button></div><pre class="python-output" aria-live="polite">Нажми «Загрузить Python», затем запусти код.</pre><p class="python-footnote">Первый запуск загружает Pyodide с официального CDN и может занять некоторое время. Код работает в отдельном Web Worker. Не вводи в редактор секретные ключи и пароли.</p></section>`;
  const status=$('.python-runtime-status',body), editor=$('.python-editor',body), output=$('.python-output',body), load=$('.python-load',body), run=$('.python-run',body), stop=$('.python-stop',body);
  let worker=null, ready=false, running=false, workerUrl=null;
  const setOutput=t=>{output.textContent+=t;output.scrollTop=output.scrollHeight;};
  function terminate(){if(worker){worker.terminate();worker=null;}if(workerUrl){URL.revokeObjectURL(workerUrl);workerUrl=null;}running=false;stop.disabled=true;run.disabled=!ready;}
  win._cleanup=terminate;
  load.addEventListener('click',()=>{
    if(ready||worker)return;
    status.textContent='Загружаю среду Python…';load.disabled=true;output.textContent='Загрузка Pyodide…\n';
    const source=`let pyodide; self.onmessage=async e=>{const d=e.data;try{if(d.type==='init'){importScripts('https://cdn.jsdelivr.net/pyodide/v0.27.7/full/pyodide.js');pyodide=await loadPyodide();postMessage({type:'ready',version:pyodide.version});}else if(d.type==='run'){let out='';pyodide.setStdout({batched:s=>{out+=s+'\\n';postMessage({type:'stdout',text:s+'\\n'});}});pyodide.setStderr({batched:s=>postMessage({type:'stderr',text:s+'\\n'})});await pyodide.runPythonAsync(d.code);postMessage({type:'done'});}}catch(err){postMessage({type:'error',text:String(err)});}};`;
    workerUrl=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));worker=new Worker(workerUrl);
    worker.onmessage=e=>{const d=e.data;if(d.type==='ready'){ready=true;status.textContent='Python '+d.version+' готов';load.textContent='Python загружен';load.disabled=true;run.disabled=false;output.textContent='Среда готова.\n';}else if(d.type==='stdout'||d.type==='stderr'){setOutput(d.text);}else if(d.type==='done'){status.textContent='Выполнение завершено';running=false;run.disabled=false;stop.disabled=true;}else if(d.type==='error'){setOutput(d.text+'\n');status.textContent='Ошибка выполнения';running=false;run.disabled=false;stop.disabled=true;}};
    worker.onerror=e=>{status.textContent='Не удалось загрузить Python';setOutput(e.message+'\n');terminate();load.disabled=false;};worker.postMessage({type:'init'});
  });
  run.addEventListener('click',()=>{if(!ready||running)return;output.textContent='';running=true;run.disabled=true;stop.disabled=false;status.textContent='Выполняю код…';worker.postMessage({type:'run',code:editor.value});});
  stop.addEventListener('click',()=>{terminate();status.textContent='Выполнение остановлено. Нажми «Загрузить Python», чтобы перезапустить среду.';ready=false;load.disabled=false;load.textContent='Перезагрузить Python';});
  $('.python-clear',body).addEventListener('click',()=>output.textContent='');
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

async function registerServiceWorkerSilently() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return null;
  try { return await navigator.serviceWorker.register(new URL('sw.js', document.baseURI)); }
  catch (error) { console.warn('Service Worker недоступен:', error); return null; }
}

async function renderNotifications(win) {
  const body = $('.window-body', win);
  body.innerHTML = `
    <div class="notifications-page">
      <div class="notifications-hero"><span class="notifications-icon">♢</span><div><h2>Уведомления</h2><p>Получай уведомление, когда ИИ завершит ответ — даже если вкладка закрыта.</p></div></div>
      <div class="notifications-status" aria-live="polite">Проверяю поддержку браузера…</div>
      <div class="notifications-actions"><button class="primary enable-push" type="button">Включить уведомления</button><button class="secondary disable-push" type="button">Отключить</button></div>
      <p class="notifications-note">Для этого нужны HTTPS, разрешение браузера на уведомления и работающий сервер. Ответ ИИ продолжает генерироваться на сервере, даже если ты закроешь вкладку.</p>
    </div>`;
  const status = $('.notifications-status', body);
  const enable = $('.enable-push', body);
  const disable = $('.disable-push', body);
  const capability = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
  async function refresh() {
    if (!capability) {
      status.textContent = 'Этот браузер не поддерживает push-уведомления или сайт открыт не по HTTPS.';
      enable.disabled = true; disable.disabled = true; return;
    }
    try {
      const [serverState, registration] = await Promise.all([api('/api/push/status'), registerServiceWorkerSilently()]);
      const subscription = await registration?.pushManager.getSubscription();
      status.textContent = Notification.permission === 'denied'
        ? 'Уведомления запрещены в настройках браузера.'
        : subscription && serverState.subscribed ? 'Уведомления включены на этом устройстве.'
        : serverState.enabled ? 'Уведомления пока выключены.'
        : 'Сервер ещё не настроен для push-уведомлений. Нужен пакет web-push.';
      enable.disabled = !serverState.enabled || Notification.permission === 'denied';
      disable.disabled = !subscription;
    } catch (error) { status.textContent = error.message; enable.disabled = true; disable.disabled = true; }
  }
  enable.addEventListener('click', async () => {
    enable.disabled = true; status.textContent = 'Подключаю уведомления…';
    try {
      const keyData = await api('/api/push/public-key');
      if (!keyData.enabled || !keyData.publicKey) throw new Error(keyData.error || 'Push-уведомления не настроены на сервере.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error('Разрешение на уведомления не выдано.');
      const registration = await navigator.serviceWorker.register(new URL('sw.js', document.baseURI));
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(keyData.publicKey) });
      await api('/api/push/subscribe', { method: 'POST', body: JSON.stringify(subscription.toJSON()) });
      showToast('Push-уведомления включены.', 'success');
    } catch (error) { showToast(error.message, 'error'); }
    await refresh();
  });
  disable.addEventListener('click', async () => {
    disable.disabled = true;
    try {
      const registration = await navigator.serviceWorker.getRegistration(new URL('sw.js', document.baseURI));
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await api('/api/push/subscribe', { method: 'DELETE', body: JSON.stringify({ endpoint: subscription.endpoint }) });
        await subscription.unsubscribe();
      }
      showToast('Push-уведомления отключены.');
    } catch (error) { showToast(error.message, 'error'); }
    await refresh();
  });
  await refresh();
}

function renderAbout(win) {
  $('.window-body', win).innerHTML = `
    <div class="about">
      <h2>Чат</h2>
      <div class="about-list">
        <div><strong>Версия</strong><span>1.9.4 beta — Музыка, Python и форматирование</span></div>
        <div><strong>Интерфейс</strong><span>HTML · CSS · JavaScript</span></div>
        <div><strong>Сервер</strong><span>Node.js · Express</span></div>
        <div><strong>Хранилище</strong><span>SQLite · шифрование AES-256-GCM</span></div>
        <div><strong>Провайдеры</strong><span>DeepSeek · OpenAI · xAI · Gemini · Универсальный API</span></div>
      </div>
    </div>`;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

$$('[data-open]').forEach(button => button.addEventListener('click', () => {
  openWindow(button.dataset.open);
  $('#startMenu').classList.add('hidden');
}));
$('#startButton').addEventListener('click', () => $('#startMenu').classList.toggle('hidden'));
window.addEventListener('resize', layoutWindows);
$('#logoutButton').addEventListener('click', async () => {
  $('#startMenu').classList.add('hidden');
  const accepted = await confirmDialog({ title: 'Выйти из аккаунта?', message: 'Текущая сессия будет завершена. Сохранённые чаты и API-ключи останутся на этом компьютере.', confirmText: 'Выйти', danger: false });
  if (!accepted) return;
  try {
    await api('/api/logout', { method: 'POST' });
    clearApiToken();
    addLog('info', 'Пользователь завершил сессию');
    location.reload();
  } catch (error) { addLog('error', `Ошибка выхода: ${error.message}`); showToast(error.message, 'error'); }
});
document.addEventListener('click', event => {
  if (!event.target.closest('#startMenu') && !event.target.closest('#startButton')) $('#startMenu').classList.add('hidden');
});
document.addEventListener('contextmenu', event => {
  if ($('#desktop').classList.contains('hidden')) return;
  if (event.target.closest('.window, .taskbar, .start-menu')) return;
  event.preventDefault();
  $('#startMenu').classList.remove('hidden');
});
function tickClock() {
  $('#clock').textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
setInterval(tickClock, 15000);

(async function boot() {
  try {
    const result = await api('/api/me', {}, { silent: true });
    currentUser = result.user;
    addLog('success', `Восстановлена сессия: ${currentUser.username}`);
    $('#currentUser').textContent = currentUser.username;
    $('#userAvatar').textContent = currentUser.username.slice(0, 1).toUpperCase();
    await showDesktop();
  } catch {
    // Not signed in yet; show the login screen.
  }
})();
