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

let authMode = 'login';
let currentUser = null;
let keyStatus = {};
let customApiConfig = null;
let chats = [];
let zTop = 20;
let toastTimer;
let windowOffset = 0;
function addLog() {}

async function api(url, options = {}) {
  const response = await fetch(apiUrl(url), {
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
    openWindow('chat');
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
  if (existing) {
    focusWindow(existing);
    return existing;
  }

  const titles = {
    chat: data.id ? 'AI Chat — Диалог' : 'AI Chat — Новый диалог',
    settings: 'Настройки API',
    history: 'Мои чаты',
    people: 'Чаты с людьми',
    appearance: 'Темы и обои',
    about: 'О программе',
    browser: 'Браузер'
  };
  const win = document.createElement('section');
  win.className = 'window';
  win.dataset.type = type;
  if (data.id) win.dataset.chatId = data.id;
  windowOffset = (windowOffset + 28) % 140;
  win.style.zIndex = String(++zTop);
  win.style.left = `calc(50% + ${windowOffset}px)`;
  win.style.top = `calc(47% + ${windowOffset}px)`;
  const icons = { chat: '✧', settings: '⌘', history: '◷', people: '♡', appearance: '✺', about: 'ⓘ', browser: '◎' };
  win.innerHTML = `
    <div class="window-header">
      <div class="window-heading"><span class="window-app-icon">${icons[type] || '◈'}</span><div class="window-title-wrap"><div class="window-title">${escapeHTML(titles[type] || 'Окно')}</div></div></div>
      <div class="window-controls">
        <button type="button" data-min title="Свернуть" aria-label="Свернуть">−</button>
        <button type="button" data-max title="Развернуть" aria-label="Развернуть">□</button>
        <button type="button" data-close title="Закрыть" aria-label="Закрыть">×</button>
      </div>
    </div>
    <div class="window-body"></div>`;
  $('#windows').append(win);

  $('[data-close]', win).addEventListener('click', () => {
    cleanupDrag();
    win._cleanup?.();
    win.classList.add('is-closing');
    setTimeout(() => { win.remove(); renderTaskItems(); }, 180);
    addLog('info', `Окно закрыто: ${titles[type] || type}`);
  });
  $('[data-min]', win).addEventListener('click', () => {
    win.classList.add('minimized');
    addLog('info', `Окно свёрнуто: ${$('.window-title', win).textContent}`);
    renderTaskItems();
  });
  $('[data-max]', win).addEventListener('click', () => {
    win.classList.toggle('maximized');
    focusWindow(win);
  });
  win.addEventListener('pointerdown', () => focusWindow(win));
  const cleanupDrag = makeDraggable(win);

  if (type === 'chat') renderChatWindow(win, data);
  if (type === 'settings') renderSettings(win);
  if (type === 'history') renderHistory(win);
  if (type === 'people') renderPeople(win);
  if (type === 'appearance') renderAppearance(win);
  if (type === 'about') renderAbout(win);
  if (type === 'browser') renderBrowser(win, data);
  addLog('info', `Открыто окно: ${titles[type] || type}`);
  focusWindow(win);
  return win;
}

function focusWindow(win) {
  if (!win?.isConnected) return;
  win.classList.remove('minimized');
  win.style.zIndex = String(++zTop);
  renderTaskItems();
}

function makeDraggable(win) {
  const header = $('.window-header', win);
  let drag = null;

  header.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button, a, input, select, textarea')) return;
    if (win.classList.contains('maximized')) return;
    event.preventDefault();
    focusWindow(win);

    const parent = win.offsetParent || $('#desktop');
    const parentRect = parent.getBoundingClientRect();
    const rect = win.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: rect.left - parentRect.left,
      startTop: rect.top - parentRect.top,
      parent,
      moved: false
    };
    win.classList.add('is-dragging');
  });

  const move = event => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;

    const parentWidth = drag.parent.clientWidth;
    const parentHeight = drag.parent.clientHeight;
    const maxX = Math.max(0, parentWidth - Math.min(win.offsetWidth, parentWidth));
    // Keep the title bar on screen so the window can always be recovered.
    const maxY = Math.max(0, parentHeight - Math.min(58, win.offsetHeight));
    const x = Math.min(maxX, Math.max(0, drag.startLeft + dx));
    const y = Math.min(maxY, Math.max(0, drag.startTop + dy));

    win.style.left = `${x}px`;
    win.style.top = `${y}px`;
    win.style.transform = 'none';
  };

  const stop = event => {
    if (!drag || (event?.pointerId !== undefined && event.pointerId !== drag.pointerId)) return;
    drag = null;
    win.classList.remove('is-dragging');
  };

  // Listen on window instead of the title bar: dragging remains reliable even
  // when the pointer moves quickly or leaves the original header element.
  const onBlur = () => stop();
  window.addEventListener('pointermove', move, { passive: false });
  window.addEventListener('pointerup', stop);
  window.addEventListener('pointercancel', stop);
  window.addEventListener('blur', onBlur);
  return () => {
    stop();
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    window.removeEventListener('blur', onBlur);
  };
}

function renderTaskItems() {
  const area = $('#taskItems');
  area.replaceChildren();
  $$('.window').forEach(win => {
    const button = document.createElement('button');
    button.className = `task-item${!win.classList.contains('minimized') ? ' active' : ''}`;
    button.type = 'button';
    button.textContent = $('.window-title', win).textContent;
    button.title = button.textContent;
    button.addEventListener('click', () => {
      if (win.classList.contains('minimized')) focusWindow(win);
      else win.classList.add('minimized');
      renderTaskItems();
    });
    area.append(button);
  });
}

function createMessage(messagesElement, role, content, providerId) {
  const message = document.createElement('article');
  message.className = `message ${role}`;
  const who = document.createElement('div');
  who.className = 'who';
  who.textContent = role === 'user' ? 'ВЫ' : providers[providerId]?.name || 'AI';
  const body = document.createElement('div');
  body.className = 'content';
  body.textContent = content;
  message.append(who, body);
  messagesElement.append(message);
  messagesElement.scrollTop = messagesElement.scrollHeight;
  return message;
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
        <button class="primary send" type="button">Отправить</button>
      </div>
    </div>`;

  const providerSelect = $('.provider-select', body);
  const modelInput = $('.model-input', body);
  const messages = $('.messages', body);
  const status = $('.chat-status', body);
  const input = $('textarea', body);
  const sendButton = $('.send', body);
  let chatId = initial.id || null;
  let currentProvider = initial.provider || 'deepseek';
  let currentModel = initial.model || (currentProvider === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[currentProvider].model);
  let busy = false;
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
    return true;
  }

  async function loadChat() {
    try {
      const result = await api(`/api/chats/${chatId}`);
      currentProvider = result.chat.provider;
      currentModel = result.chat.model;
      providerSelect.value = currentProvider;
      modelInput.value = currentModel;
      messages.replaceChildren();
      result.chat.messages.forEach(item => createMessage(messages, item.role, item.content, currentProvider));
      $('.window-title', win).textContent = result.chat.title;
      status.textContent = 'История загружена.';
      addLog('success', `Загружен диалог: ${result.chat.title}`);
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
    input.disabled = true;
    sendButton.disabled = true;
    createMessage(messages, 'user', content, currentProvider);
    status.textContent = `Ожидание ответа ${providers[currentProvider].name}…`;
    addLog('info', `Отправка сообщения → ${providers[currentProvider].name} / ${currentModel}`);
    try {
      if (!chatId) {
        const created = await api('/api/chats', {
          method: 'POST',
          body: JSON.stringify({ provider: currentProvider, model: currentModel })
        });
        chatId = created.chat.id;
        win.dataset.chatId = chatId;
      }
      const result = await api(`/api/chats/${chatId}/message`, {
        method: 'POST',
        body: JSON.stringify({ content })
      });
      createMessage(messages, 'assistant', result.answer, currentProvider);
      status.textContent = 'Ответ получен и сохранён.';
      addLog('success', `Получен ответ от ${providers[currentProvider].name}`);
      await refreshChats();
      const saved = chats.find(chat => chat.id === chatId);
      if (saved) $('.window-title', win).textContent = saved.title;
      renderTaskItems();
    } catch (error) {
      addLog('error', `Ошибка запроса к ${providers[currentProvider].name}: ${error.message}`);
      createMessage(messages, 'assistant error-message', `Не удалось получить ответ: ${error.message}`, currentProvider);
      status.textContent = 'Произошла ошибка. Проверь API-ключ, ID модели и баланс провайдера.';
    } finally {
      busy = false;
      input.disabled = false;
      sendButton.disabled = false;
      input.focus();
    }
  }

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
  let peer=null, lastId=0, poll=null, conversationPoll=null, searchTimer=null;
  const stop=()=>{if(poll)clearInterval(poll);if(conversationPoll)clearInterval(conversationPoll);clearTimeout(searchTimer);poll=null;conversationPoll=null;};
  win._cleanup=stop;
  async function drawConversations(){try{const data=await api('/api/people/conversations');conversations.replaceChildren();if(!data.conversations.length){conversations.innerHTML='<p class="muted people-empty">Пока нет переписок.</p>';return;}for(const item of data.conversations){const b=document.createElement('button');b.className='people-contact';b.type='button';b.innerHTML=`<span class="people-avatar">${escapeHTML(item.username[0].toUpperCase())}</span><span><b>${escapeHTML(item.username)}</b><small>${escapeHTML(item.last_message.slice(0,48))}</small></span>`;b.addEventListener('click',()=>openPeer(item.username));conversations.append(b);}}catch(e){conversations.textContent=e.message;}}
  async function searchUsers(){const q=search.value.trim();results.replaceChildren();if(q.length<2)return;try{const data=await api(`/api/people/search?q=${encodeURIComponent(q)}`);if(!data.users.length){results.innerHTML='<small class="muted">Никого не найдено.</small>';return;}data.users.forEach(user=>{const b=document.createElement('button');b.type='button';b.className='people-result';b.textContent=user.username;b.addEventListener('click',()=>openPeer(user.username));results.append(b);});}catch(e){results.textContent=e.message;}}
  function appendMessage(item){const own=item.sender===currentUser?.username;const row=document.createElement('div');row.className=`people-message ${own?'mine':''}`;const bubble=document.createElement('div');bubble.className='people-bubble';bubble.textContent=item.content;const meta=document.createElement('small');meta.textContent=`${own?'Вы':item.sender} · ${new Date(item.created_at+'Z').toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})}`;row.append(bubble,meta);$('.people-message-list',chatPane)?.append(row);}
  async function loadMessages(initial=false){if(!peer)return;try{const data=await api(`/api/people/messages/${encodeURIComponent(peer)}?after=${initial?0:lastId}`);if(initial){$('.people-message-list',chatPane).replaceChildren();lastId=0;}for(const item of data.messages){appendMessage(item);lastId=Math.max(lastId,item.id);}const list=$('.people-message-list',chatPane);if(initial||data.messages.length)list.scrollTop=list.scrollHeight;}catch(e){$('.people-chat-status',chatPane).textContent=e.message;}}
  async function openPeer(username){peer=username;stop();lastId=0;chatPane.innerHTML=`<div class="people-chat-head"><span class="people-avatar large">${escapeHTML(username[0].toUpperCase())}</span><div><b>${escapeHTML(username)}</b><small>Личный диалог</small></div></div><div class="people-message-list"></div><div class="people-chat-status">Сообщения обновляются автоматически.</div><form class="people-composer"><textarea maxlength="4000" placeholder="Сообщение… (Enter — отправить)" required></textarea><button class="primary" type="submit">Отправить</button></form>`;await loadMessages(true);const form=$('.people-composer',chatPane),field=$('textarea',form);form.addEventListener('submit',async e=>{e.preventDefault();const content=field.value.trim();if(!content)return;field.disabled=true;try{const data=await api(`/api/people/messages/${encodeURIComponent(peer)}`,{method:'POST',body:JSON.stringify({content})});appendMessage(data.message);lastId=Math.max(lastId,data.message.id);field.value='';$('.people-message-list',chatPane).scrollTop=$('.people-message-list',chatPane).scrollHeight;await drawConversations();}catch(err){showToast(err.message,'error');}finally{field.disabled=false;field.focus();}});field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});poll=setInterval(()=>{if(!win.isConnected){stop();return;}loadMessages(false);},2500);conversationPoll=setInterval(()=>{if(!win.isConnected){stop();return;}drawConversations();},10000);await drawConversations();}
  search.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(searchUsers,250);});$('.people-refresh',body).addEventListener('click',drawConversations);drawConversations();
}


function renderBrowser(win, initial = {}) {
  const body = $('.window-body', win);
  body.classList.add('browser-body');
  body.innerHTML = `
    <div class="browser-app">
      <form class="browser-toolbar">
        <button class="secondary browser-back" type="button" title="Назад" aria-label="Назад">←</button>
        <button class="secondary browser-forward" type="button" title="Вперёд" aria-label="Вперёд">→</button>
        <button class="secondary browser-reload" type="button" title="Обновить" aria-label="Обновить">↻</button>
        <input class="browser-address" type="text" value="${escapeHTML(initial.url || 'https://example.com')}" placeholder="Введите адрес сайта" aria-label="Адрес сайта">
        <button class="primary browser-go" type="submit">Перейти</button>
        <button class="secondary browser-external" type="button" title="Открыть отдельно" aria-label="Открыть отдельно">↗</button>
      </form>
      <div class="browser-hint">Некоторые сайты запрещают открытие во встроенном окне. В таком случае нажми ↗.</div>
      <iframe class="browser-frame" title="Веб-страница" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads"></iframe>
    </div>`;
  const form=$('.browser-toolbar',body), address=$('.browser-address',body), frame=$('.browser-frame',body);
  const normalize=value=>{let v=value.trim();if(!v)return '';if(!/^[a-zA-Z][a-zA-Z\d+.-]*:\/\//.test(v))v=/^(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(v)?`http://${v}`:`https://${v}`;try{const u=new URL(v);if(!['http:','https:'].includes(u.protocol))return '';return u.href;}catch{return `https://www.google.com/search?q=${encodeURIComponent(v)}`;}};
  const navigate=value=>{const url=normalize(value);if(!url){showToast('Введи корректный HTTP или HTTPS адрес.','warning');return;}address.value=url;frame.src=url;};
  form.addEventListener('submit',e=>{e.preventDefault();navigate(address.value);});
  $('.browser-reload',body).addEventListener('click',()=>{try{frame.contentWindow.location.reload();}catch{frame.src=frame.src;}});
  $('.browser-back',body).addEventListener('click',()=>{try{frame.contentWindow.history.back();}catch{showToast('История недоступна для этого сайта.','warning');}});
  $('.browser-forward',body).addEventListener('click',()=>{try{frame.contentWindow.history.forward();}catch{showToast('История недоступна для этого сайта.','warning');}});
  $('.browser-external',body).addEventListener('click',()=>{const url=normalize(address.value);if(url)window.open(url,'_blank','noopener,noreferrer');});
  frame.addEventListener('load',()=>{$('.browser-hint',body).textContent='Если страница не загрузилась, сайт может запрещать встраивание. Открой его отдельно кнопкой ↗.';});
  navigate(initial.url || 'https://example.com');
}

function renderAbout(win) {
  $('.window-body', win).innerHTML = `
    <div class="about">
      <h2>Чат</h2>
      <div class="about-list">
        <div><strong>Версия</strong><span>1.7.0 — Universal API</span></div>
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
