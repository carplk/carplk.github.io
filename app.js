const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const LIQUID_GLASS_PREFERENCE_KEY = 'ai2000.liquidGlass.enabled';
function getLiquidGlassPreference() {
  try { return localStorage.getItem(LIQUID_GLASS_PREFERENCE_KEY) === '1'; } catch { return false; }
}
function updateLiquidGlassControls(root = document) {
  root.querySelectorAll?.('[data-liquid-glass-toggle]').forEach(button => {
    const enabled = getLiquidGlassPreference();
    button.setAttribute('aria-pressed', String(enabled));
    button.textContent = enabled ? 'Выключить Liquid Glass' : 'Включить Liquid Glass';
    const state = button.closest('.liquid-glass-setting')?.querySelector('[data-liquid-glass-state]');
    if (state) state.textContent = enabled ? 'Сейчас включён' : 'Сейчас выключен';
  });
}
function setLiquidGlassPreference(enabled) {
  const value = Boolean(enabled);
  try { localStorage.setItem(LIQUID_GLASS_PREFERENCE_KEY, value ? '1' : '0'); } catch {}
  document.documentElement.dataset.liquidGlass = value ? 'on' : 'off';
  window.dispatchEvent(new CustomEvent('liquid-glass-change', { detail: { enabled: value } }));
  updateLiquidGlassControls(document);
  return value;
}
function initLiquidGlassFirstRun() {
  let saved = null;
  try { saved = localStorage.getItem(LIQUID_GLASS_PREFERENCE_KEY); } catch {}
  const initialEnabled = saved === '1';
  document.documentElement.dataset.liquidGlass = initialEnabled ? 'on' : 'off';
  if (saved !== null) return;
  const layer = $('#liquidGlassFirstRun');
  if (!layer) return;
  layer.classList.remove('hidden');
  requestAnimationFrame(() => layer.classList.add('is-visible'));
  const choose = enabled => {
    setLiquidGlassPreference(enabled);
    layer.classList.remove('is-visible');
    layer.classList.add('is-closing');
    setTimeout(() => { layer.remove(); }, 220);
  };
  $('#liquidGlassChoiceEnable', layer)?.addEventListener('click', () => choose(true), { once: true });
  $('#liquidGlassChoiceDisable', layer)?.addEventListener('click', () => choose(false), { once: true });
}
window.setTimeout(initLiquidGlassFirstRun, 180);

const API_BASE = String(window.AI_DESKTOP_CONFIG?.apiBase || '').replace(/\/$/, '');
const FRONTEND_BUILD_ID = '1.40.31-beta-christmas-rounded-motion-toggle-20261223-01';
const SITE_VERSION_LABEL = 'v1.40.31 beta';
const apiUrl = path => `${API_BASE}${path}`;

function installSiteVersionIndicator() {
  const taskbar = document.querySelector('.taskbar');
  if (!taskbar) return;
  let indicator = taskbar.querySelector('.site-version-indicator');
  if (!indicator) {
    indicator = document.createElement('span');
    indicator.className = 'site-version-indicator';
    indicator.setAttribute('role', 'note');
    indicator.setAttribute('aria-label', `Версия сайта ${SITE_VERSION_LABEL}`);
    const taskItems = taskbar.querySelector('.task-items');
    if (taskItems?.parentElement === taskbar) taskItems.insertAdjacentElement('afterend', indicator);
    else taskbar.append(indicator);
  }
  indicator.textContent = SITE_VERSION_LABEL;
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installSiteVersionIndicator, { once: true });
else installSiteVersionIndicator();

function isTouchGameDevice() {
  return window.matchMedia('(pointer: coarse) and (hover: none)').matches || Number(navigator.maxTouchPoints || 0) > 0;
}
function updateDeviceClass() {
  document.documentElement.classList.toggle('is-touch-device', isTouchGameDevice());
  document.documentElement.classList.toggle('is-small-screen', window.matchMedia('(max-width: 760px)').matches);
}
updateDeviceClass();
window.matchMedia('(pointer: coarse)').addEventListener?.('change', updateDeviceClass);
window.matchMedia('(max-width: 760px)').addEventListener?.('change', updateDeviceClass);
window.addEventListener('resize', updateDeviceClass, { passive: true });
function updateAppViewportHeight() {
  const height = window.visualViewport?.height || window.innerHeight || document.documentElement.clientHeight;
  document.documentElement.style.setProperty('--app-height', `${Math.round(height)}px`);
}
updateAppViewportHeight();
window.addEventListener('resize', updateAppViewportHeight, { passive: true });
window.visualViewport?.addEventListener('resize', updateAppViewportHeight, { passive: true });
window.visualViewport?.addEventListener('scroll', updateAppViewportHeight, { passive: true });
window.addEventListener('orientationchange', () => setTimeout(updateAppViewportHeight, 80), { passive: true });

async function checkFrontendBuildVersion() {
  const banner = document.getElementById('pagesUpdateBanner');
  if (!banner) return;
  const message = banner.querySelector('[data-banner-message]');
  const reloadButton = banner.querySelector('[data-banner-reload]');
  const dismissButton = banner.querySelector('[data-banner-dismiss]');
  let hideTimer = null;
  const hideBanner = () => {
    banner.classList.add('hidden');
    delete banner.dataset.state;
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = null;
  };
  dismissButton?.addEventListener('click', hideBanner);
  reloadButton?.addEventListener('click', () => window.location.reload());
  if (!API_BASE) { hideBanner(); return; }
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 8000);
  try {
    const url = `${apiUrl('/api/version')}?check=${Date.now()}`;
    const response = await fetch(url, {
      method: 'GET', cache: 'no-store', mode: 'cors', credentials: 'omit',
      redirect: 'error', signal: controller.signal, headers: { Accept: 'application/json' }
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (typeof data.buildId !== 'string' || !data.buildId) throw new Error('Missing buildId');
    const versionOf = value => { const m=String(value).match(/(\d+)\.(\d+)\.(\d+)/); return m ? m.slice(1).map(Number) : null; };
    const remoteVersion=versionOf(data.buildId), localVersion=versionOf(FRONTEND_BUILD_ID);
    const remoteIsNewer=remoteVersion&&localVersion&&remoteVersion.some((n,i)=>n>localVersion[i]&&remoteVersion.slice(0,i).every((v,j)=>v===localVersion[j]));
    if (remoteIsNewer) {
      banner.dataset.state = 'outdated';
      if (message) message.textContent = 'Доступна другая версия сайта. Обнови страницу, чтобы загрузить последние файлы.';
      banner.classList.remove('hidden');
      hideTimer = window.setTimeout(hideBanner, 10000);
    } else hideBanner();
  } catch (_) {
    // A temporary backend/CORS failure must not leave a permanent warning on screen.
    hideBanner();
  } finally {
    window.clearTimeout(timeoutId);
  }
}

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
  gemini: { name: 'Gemini', model: 'gemini-4-hydrogen', hint: 'AIza…', url: 'https://aistudio.google.com/apikey' },
  custom: { name: 'Универсальный API', model: 'gpt-4o-mini', hint: 'API-ключ', url: '' }
};

function modelCacheKey(provider) {
  const username = String(currentUser?.username || 'default').trim().toLowerCase();
  return `ai2000.availableModels.${encodeURIComponent(username)}.${provider}`;
}
function getAvailableModels(provider) {
  try {
    const parsed = JSON.parse(localStorage.getItem(modelCacheKey(provider)) || '[]');
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.id === 'string') : [];
  } catch { return []; }
}
function setAvailableModels(provider, models) {
  const normalized = Array.isArray(models) ? models.filter(item => item && typeof item.id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(item.id)).slice(0, 500) : [];
  try { localStorage.setItem(modelCacheKey(provider), JSON.stringify(normalized)); } catch {}
  window.dispatchEvent(new CustomEvent('ai-models-updated', { detail: { provider, models: normalized } }));
  return normalized;
}
function modelOptionsFor(provider, selected = '') {
  const models = getAvailableModels(provider);
  const defaultId = providers[provider]?.model || '';
  if (defaultId && !models.some(item => item.id === defaultId)) models.unshift({ id: defaultId, name: defaultId });
  if (selected && !models.some(item => item.id === selected)) models.unshift({ id: selected, name: selected });
  return models.map(item => `<option value="${escapeHTML(item.id)}">${escapeHTML(item.name && item.name !== item.id ? `${item.name} · ${item.id}` : item.id)}</option>`).join('');
}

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
    return { provider: value.provider, model: value.provider === 'gemini' && value.model === 'gemini-3.8-flash' ? 'gemini-4-hydrogen' : value.model };
  } catch { return null; }
}
function rememberLastChatConfig(provider, model) {
  if (!providers[provider] || typeof model !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/.test(model)) return;
  try { localStorage.setItem(lastChatConfigKey(), JSON.stringify({ provider, model })); } catch { /* Storage may be disabled by the browser. */ }
}

let authMode = 'login';
let currentUser = null;

function updateCurrentUserDisplay() {
  const username = String(currentUser?.displayName || currentUser?.username || '—');
  const name = $('#currentUser');
  const avatar = $('#userAvatar');
  const badge = $('#adminBadge');
  if (name) name.textContent = username;
  if (avatar) { const src=currentUser?.avatar || ''; avatar.innerHTML=src ? `<img src="${src}" alt="">` : (username === '—' ? 'U' : escapeHTML(username.slice(0, 1).toUpperCase())); }
  if (badge) badge.classList.toggle('hidden', currentUser?.isAdmin !== true);
}
let keyStatus = {};
let customApiConfig = null;
let chats = [];
let zTop = 20;
let toastTimer;
let windowOffset = 0;
const MAX_DESKTOP_WINDOWS = 5;
const appMeta = { store: ['▦','Магазин приложений'], clicker: ['◉','Кликер монеток'], chat: ['✧','ИИ'], settings: ['⌘','API-подключения'], people: ['♡','Мессенджер'], music: ['♫','Музыка'], photo: ['▧','Фото'], games: ['◇','Игры'], code: ['⌘','Выполнение кода'], notifications: ['♢','Уведомления'], appearance: ['✧','Персонализация'], about: ['ⓘ','О программе'] };
function addLog() {}

// Check once on page load; no polling.
void checkFrontendBuildVersion();

function apiWithProgress(url, body, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', apiUrl(url));
    xhr.withCredentials = !API_BASE;
    xhr.setRequestHeader('Content-Type', 'application/json');
    if (API_BASE && getStoredApiToken()) xhr.setRequestHeader('Authorization', `Bearer ${getStoredApiToken()}`);
    xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
    xhr.onerror = () => reject(new Error('Не удалось отправить файл. Проверь подключение.'));
    xhr.onload = () => {
      let data = {}; try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
      if (xhr.status < 200 || xhr.status >= 300) reject(new Error(data.error || `Ошибка сервера (${xhr.status})`));
      else resolve(data);
    };
    xhr.send(JSON.stringify(body));
  });
}

function ensureMediaProgress(form) {
  let wrap = $('.media-transfer-progress', form);
  if (!wrap) {
    wrap = document.createElement('div'); wrap.className = 'media-transfer-progress hidden';
    wrap.innerHTML = '<div class="media-transfer-label">Подготовка файла…</div><div class="media-transfer-track"><span></span></div>';
    form.prepend(wrap);
  }
  return wrap;
}
function setMediaProgress(form, label, value = null) {
  const wrap = ensureMediaProgress(form), bar = $('.media-transfer-track span', wrap);
  wrap.classList.remove('hidden'); $('.media-transfer-label', wrap).textContent = label;
  wrap.classList.toggle('is-indeterminate', value === null);
  if (value !== null) bar.style.width = `${Math.max(0, Math.min(100, value))}%`;
}
function hideMediaProgress(form) { $('.media-transfer-progress', form)?.classList.add('hidden'); }

function openMediaViewer(src, alt = 'Изображение') {
  let layer = $('#mediaViewer');
  if (!layer) {
    layer = document.createElement('div'); layer.id = 'mediaViewer'; layer.className = 'media-viewer hidden';
    layer.innerHTML = '<button type="button" class="media-viewer-close" aria-label="Закрыть">×</button><img alt="">';
    document.body.append(layer);
    layer.addEventListener('click', e => { if (e.target === layer || e.target.closest('.media-viewer-close')) layer.classList.add('hidden'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') layer.classList.add('hidden'); });
  }
  $('img', layer).src = src; $('img', layer).alt = alt; layer.classList.remove('hidden');
}

const mediaCache = new Map();
function addLazyMedia(container, kind, endpoint, label = '') {
  const wrap = document.createElement('div'); wrap.className = `chat-media-placeholder ${kind}-placeholder`;
  const icon = document.createElement('span'); icon.className = 'chat-media-placeholder-icon'; icon.textContent = kind === 'video' ? '▶' : '▧';
  const title = document.createElement('span'); title.textContent = kind === 'video' ? 'Видео' : 'Фото';
  const state = document.createElement('small'); state.textContent = 'Медиа загружается по мере прокрутки';
  wrap.append(icon, title, state); container.append(wrap);
  let started = false;
  const load = async () => {
    if (started) return; started = true; state.textContent = 'Загружаю…'; wrap.classList.add('is-loading');
    try {
      let src = mediaCache.get(endpoint) || '';
      if (!src) {
        if (kind === 'video') {
          const response = await fetch(apiUrl(endpoint), { cache: 'no-store', credentials: API_BASE ? 'omit' : 'same-origin', headers: API_BASE && getStoredApiToken() ? { Authorization: `Bearer ${getStoredApiToken()}` } : {} });
          if (!response.ok) { const errorData = await response.json().catch(() => ({})); throw new Error(errorData.error || `Ошибка загрузки (${response.status})`); }
          const contentType = response.headers.get('content-type') || '';
          if (contentType.includes('application/json')) { const data = await response.json(); src = data.mediaUrl ? apiUrl(data.mediaUrl) : (data.mediaData || ''); }
          else { const blob = await response.blob(); src = URL.createObjectURL(blob); }
        } else {
          const data = await api(endpoint); src = data.mediaData || '';
        }
        if (src) {
          mediaCache.set(endpoint, src);
          if (mediaCache.size > 12) {
            const oldestKey = mediaCache.keys().next().value;
            const oldestSrc = mediaCache.get(oldestKey);
            if (typeof oldestSrc === 'string' && oldestSrc.startsWith('blob:')) URL.revokeObjectURL(oldestSrc);
            mediaCache.delete(oldestKey);
          }
        }
      }
      if (!src) throw new Error('Файл недоступен.');
      wrap.replaceChildren(); wrap.classList.remove('is-loading');
      if (kind === 'image') {
        const image = document.createElement('img'); image.className = 'chat-attachment-image'; image.src = src; image.alt = label || 'Изображение в сообщении'; image.loading = 'lazy';
        image.addEventListener('click', () => openMediaViewer(src, image.alt)); wrap.append(image);
      } else {
        const video = document.createElement('video'); video.className = 'chat-attachment-video'; video.src = src; video.controls = true; video.preload = 'metadata'; video.playsInline = true; wrap.append(video);
      }
      const actions = document.createElement('div'); actions.className = 'chat-media-actions';
      const download = document.createElement('a'); download.className = 'chat-media-download'; download.href = kind === 'video' && src.includes('/api/chat-media/stream/') ? `${src}&download=1` : src; const mime = (src.match(/^data:([^;,]+)/)||[])[1] || ''; const ext = mime.includes('jpeg') ? 'jpg' : mime.includes('png') ? 'png' : mime.includes('mp4') ? 'mp4' : mime.includes('quicktime') ? 'mov' : kind === 'image' ? 'webp' : 'webm'; download.download = `${kind}-${Date.now()}.${ext}`; download.textContent = '↓ Скачать'; actions.append(download); wrap.append(actions);
    } catch (error) { started = false; wrap.classList.remove('is-loading'); state.textContent = 'Не удалось загрузить. Нажми, чтобы повторить.'; }
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); } }, { rootMargin: '180px' }); observer.observe(wrap);
  } else load();
  wrap.addEventListener('click', load);
  return wrap;
}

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

// Applications are fetched as data and placed into a sandboxed srcdoc iframe.
// This avoids navigating the browser directly to a GitHub Codespaces forwarded port.
const STORE_APP_RUNTIME_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
async function loadStoreAppRuntime(frame, runtimePath) {
  const response = await fetch(apiUrl(runtimePath), { cache: 'no-store', credentials: 'omit' });
  const html = await response.text();
  if (!response.ok) throw new Error(`Не удалось загрузить приложение (${response.status}).`);
  if (/You are about to access a development port|Report unsafe page/i.test(html)) {
    throw new Error('GitHub Codespaces вернул страницу-предупреждение вместо приложения. Чтобы полностью убрать её, backend нужно разместить не на forwarded port Codespaces.');
  }
  if (!/<html[\s>]/i.test(html)) throw new Error('Сервер вернул некорректный HTML приложения.');
  const csp = `<meta http-equiv="Content-Security-Policy" content="${STORE_APP_RUNTIME_CSP}">`;
  const darkDefaults = `<style id="chat-app-dark-default">html,body{background:#000!important;color:#f4f4f5!important;color-scheme:dark}body{min-height:100vh}</style>`;
  const protectedHtml = /<head[^>]*>/i.test(html)
    ? html.replace(/<head([^>]*)>/i, (_match, attrs) => `<head${attrs}>${csp}`) + darkDefaults
    : `<!doctype html><html><head>${csp}</head><body>${html}${darkDefaults}</body></html>`;
  frame.srcdoc = protectedHtml;
}
function attachStoreAppBridge(appId, frame) {
  const bridge = async event => {
    if (event.source !== frame.contentWindow) return;
    const msg = event.data;
    if (msg?.type === 'app-db') {
      let result = null;
      try {
        result = await api(`/api/app-store/apps/${encodeURIComponent(appId)}/data`, {
          method: 'POST', body: JSON.stringify({ action: msg.action, key: msg.key, value: msg.value })
        });
      } catch (error) { result = { error: error.message }; }
      frame.contentWindow?.postMessage({ type: 'app-db-result', id: msg.id, result: msg.action === 'get' ? result?.value ?? null : result }, '*');
      return;
    }
    if (msg?.type !== 'yt-downloader-request' || !Number.isSafeInteger(msg.id)) return;
    const base = `/api/app-store/apps/${encodeURIComponent(appId)}/youtube`;
    try {
      let result;
      if (msg.action === 'start') {
        result = await api(`${base}/start`, { method: 'POST', body: JSON.stringify({ url: msg.payload?.url, format_type: msg.payload?.formatType }) });
      } else if (msg.action === 'status') {
        const taskId = String(msg.payload?.taskId || '');
        result = await api(`${base}/status/${encodeURIComponent(taskId)}`);
      } else if (msg.action === 'download') {
        const taskId = String(msg.payload?.taskId || '');
        const response = await fetch(apiUrl(`${base}/file/${encodeURIComponent(taskId)}`), {
          cache: 'no-store', credentials: API_BASE ? 'omit' : 'same-origin',
          headers: API_BASE && getStoredApiToken() ? { Authorization: `Bearer ${getStoredApiToken()}` } : {}
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error || `Не удалось скачать файл (${response.status}).`);
        }
        const blob = await response.blob();
        const disposition = response.headers.get('content-disposition') || '';
        const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
        const plainName = disposition.match(/filename="?([^";]+)"?/i)?.[1];
        let filename = 'youtube-media';
        try { filename = encodedName ? decodeURIComponent(encodedName) : (plainName || filename); } catch { filename = plainName || filename; }
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a'); link.href = objectUrl; link.download = filename;
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);
        result = { ok: true, filename };
      } else {
        throw new Error('Неизвестная операция загрузчика.');
      }
      frame.contentWindow?.postMessage({ type: 'yt-downloader-result', id: msg.id, result }, '*');
    } catch (error) {
      frame.contentWindow?.postMessage({ type: 'yt-downloader-result', id: msg.id, result: { error: error.message || 'Ошибка загрузчика.' } }, '*');
    }
  };
  window.addEventListener('message', bridge);
  return () => window.removeEventListener('message', bridge);
}
async function deleteStoreApp(id, name) {
  if (!confirm(`Удалить приложение «${name}»? Оно сразу исчезнет из магазина и меню сайта.`)) return;
  try {
    const result = await api(`/api/app-store/apps/${encodeURIComponent(id)}`, { method: 'DELETE' });
    document.querySelectorAll('.window[data-type="siteApp"]').forEach(win => {
      if (win.dataset.siteAppId === String(id)) { win._cleanup?.(); win.remove(); }
    });
    document.querySelectorAll('.app-store-runner').forEach(layer => {
      if (layer.dataset.appId === String(id)) { layer._cleanup?.(); layer.remove(); }
    });
    await refreshSiteAppsMenu();
    document.querySelector('.window[data-type="store"]')?._refreshAppStore?.();
    const refund = Number(result.refunded) > 0 ? ` Возвращено ${result.refunded} монет.` : '';
    showToast(`Приложение «${name}» удалено.${refund}`, 'success');
  } catch (error) { showToast(error.message, 'error'); }
}

function showToast(message, type = 'info') {
  const toast = $('#toast');
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
}

async function prepareChatImage(file) {
  if (!file || !/^image\/(png|jpeg|webp)$/i.test(file.type)) throw new Error('Выбери изображение PNG, JPEG или WebP.');
  if (file.size > 10 * 1024 * 1024) throw new Error('Исходное изображение должно быть меньше 10 МБ.');
  let image;
  let bitmap = null;
  let objectUrl = null;
  try {
    if ('createImageBitmap' in window) {
      bitmap = await createImageBitmap(file);
      image = bitmap;
    } else {
      objectUrl = URL.createObjectURL(file);
      image = await new Promise((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error('Не удалось открыть изображение.'));
        element.src = objectUrl;
      });
    }
    const sourceWidth = image.width || image.naturalWidth;
    const sourceHeight = image.height || image.naturalHeight;
    if (!sourceWidth || !sourceHeight) throw new Error('Не удалось прочитать изображение.');
    const canvas = document.createElement('canvas');
    const sizes = [1280, 1040, 840, 680];
    const qualities = [0.72, 0.64, 0.56, 0.48];
    let blob = null;
    for (const maxEdge of sizes) {
      const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
      canvas.width = Math.max(1, Math.round(sourceWidth * scale));
      canvas.height = Math.max(1, Math.round(sourceHeight * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Не удалось обработать изображение.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of qualities) {
        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        if (blob && blob.size <= 900_000) break;
        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= 900_000) break;
      }
      if (blob && blob.size <= 900_000) break;
    }
    if (!blob || blob.size > 1_100_000) throw new Error('Не удалось достаточно сжать изображение. Выбери файл поменьше.');
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Не удалось подготовить изображение.'));
      reader.readAsDataURL(blob);
    });
  } finally {
    bitmap?.close?.();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type === 'ai-reply') showToast(`Новый ответ: ${event.data.title || 'ИИ завершил сообщение'}`, 'success');
  });
}

function getChatVideoMime(file) {
  const declared = String(file?.type || '').split(';')[0].trim().toLowerCase();
  const supported = ['video/webm', 'video/mp4', 'video/quicktime', 'video/x-m4v', 'video/3gpp'];
  if (supported.includes(declared)) return declared;
  const name = String(file?.name || '').toLowerCase();
  if (name.endsWith('.webm')) return 'video/webm';
  if (name.endsWith('.mov')) return 'video/quicktime';
  if (name.endsWith('.m4v')) return 'video/x-m4v';
  if (name.endsWith('.3gp')) return 'video/3gpp';
  if (name.endsWith('.mp4') || !declared) return 'video/mp4';
  return null;
}

async function prepareChatVideo(file, onProgress = () => {}) {
  const MAX_BYTES = 500_000_000;
  const MAX_DURATION = 5 * 60;
  if (!file || !String(file.type || '').startsWith('video/') && !/\.(mp4|webm|mov|m4v|3gp)$/i.test(file.name || '')) throw new Error('Выбери видеофайл.');
  if (file.size > MAX_BYTES) throw new Error('Исходное видео должно быть не больше 500 МБ.');
  const sourceMime = getChatVideoMime(file);
  if (!sourceMime) throw new Error('Поддерживаются видео WebM, MP4 и MOV.');
  const url = URL.createObjectURL(file), video = document.createElement('video');
  let sourceStream = null, outputStream = null, recorder = null, raf = 0;
  video.muted = true; video.playsInline = true; video.preload = 'metadata';
  try {
    const metadata = new Promise((resolve,reject)=>{video.addEventListener('loadedmetadata',resolve,{once:true});video.addEventListener('error',()=>reject(new Error('Не удалось открыть видео. Проверь формат файла.')),{once:true});});
    video.src = url; await metadata;
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > MAX_DURATION) throw new Error('Длительность видео — не более 5 минут.');

    const captureMethod = HTMLVideoElement.prototype.captureStream || HTMLVideoElement.prototype.mozCaptureStream;
    const canTranscode = 'MediaRecorder' in window && captureMethod && HTMLCanvasElement.prototype.captureStream;
    if (!canTranscode) {
      showToast('В этом браузере недоступно перекодирование. Отправлю исходное видео без сжатия.', 'warning');
      onProgress(100);
      return new Blob([file], { type: sourceMime });
    }

    // Keep the original orientation, cap the long edge at 1280 px and target 60 fps.
    const portrait = video.videoHeight > video.videoWidth;
    const maxWidth = portrait ? 720 : 1280;
    const maxHeight = portrait ? 1280 : 720;
    const scale = Math.min(1, maxWidth / video.videoWidth, maxHeight / video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(2, Math.round(video.videoWidth * scale / 2) * 2);
    canvas.height = Math.max(2, Math.round(video.videoHeight * scale / 2) * 2);
    const ctx = canvas.getContext('2d', { alpha:false });
    if (!ctx) {
      showToast('Не удалось запустить перекодирование. Отправлю исходное видео без сжатия.', 'warning');
      onProgress(100);
      return new Blob([file], { type: sourceMime });
    }
    const canvasStream = canvas.captureStream(60);
    sourceStream = captureMethod.call(video);
    outputStream = new MediaStream([...canvasStream.getVideoTracks(), ...sourceStream.getAudioTracks()]);
    const mimeType = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(type=>MediaRecorder.isTypeSupported(type));
    if (!mimeType) {
      showToast('Кодек WebM недоступен. Отправлю исходное видео без сжатия.', 'warning');
      onProgress(100);
      return new Blob([file], { type: sourceMime });
    }
    recorder = new MediaRecorder(outputStream,{mimeType,videoBitsPerSecond:4_500_000,audioBitsPerSecond:128_000});
    const chunks=[];
    const finished=new Promise((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data);};
      recorder.onerror=()=>reject(new Error('Браузер прервал сжатие видео. Попробуй ещё раз или выбери файл поменьше.'));
      recorder.onstop=()=>resolve(new Blob(chunks,{type:'video/webm'}));
    });
    const draw=()=>{
      if(video.ended)return;
      if(!video.paused && video.readyState>=2) {
        try { ctx.drawImage(video,0,0,canvas.width,canvas.height); } catch {}
        onProgress(Math.min(94,Math.round(video.currentTime/video.duration*94)));
      }
      raf=requestAnimationFrame(draw);
    };
    const playbackFinished=new Promise((resolve,reject)=>{
      video.addEventListener('ended',resolve,{once:true});
      video.addEventListener('error',()=>reject(new Error('Ошибка чтения видео во время сжатия.')),{once:true});
    });
    recorder.start(1000);
    try { await video.play(); }
    catch { if(recorder.state!=='inactive')recorder.stop(); await finished.catch(()=>{}); showToast('Перекодирование не запустилось. Отправлю исходное видео без сжатия.','warning'); onProgress(100); return new Blob([file],{type:sourceMime}); }
    draw();
    await playbackFinished;
    cancelAnimationFrame(raf);
    if(recorder.state!=='inactive')recorder.stop();
    const blob=await finished;
    if(!blob.size||blob.size>MAX_BYTES) throw new Error('Сжатое видео получилось больше 500 МБ. Попробуй исходник с меньшим битрейтом.');
    onProgress(100);
    return blob;
  } finally {
    cancelAnimationFrame(raf);
    if(recorder&&recorder.state!=='inactive'){try{recorder.stop();}catch{}}
    outputStream?.getTracks().forEach(t=>t.stop());
    sourceStream?.getTracks().forEach(t=>t.stop());
    video.pause(); video.removeAttribute('src');
    try { video.load(); } catch {}
    URL.revokeObjectURL(url);
  }
}

function uploadChatVideo(blob, onProgress = () => {}) {
  return new Promise((resolve, reject) => {
    const uploadId = crypto.randomUUID();
    const maxAttempts = 3;
    let attempt = 0;
    const send = () => {
      attempt += 1;
      const xhr = new XMLHttpRequest();
      xhr.open('POST', apiUrl('/api/chat-media/video'));
      xhr.withCredentials = !API_BASE;
      xhr.setRequestHeader('Content-Type', blob.type || 'application/octet-stream');
      xhr.setRequestHeader('X-Upload-Id', uploadId);
      if (API_BASE && getStoredApiToken()) xhr.setRequestHeader('Authorization', `Bearer ${getStoredApiToken()}`);
      xhr.upload.onprogress = event => { if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100)); };
      const retry = (message, status = 0) => {
        const retryable = status === 0 || status === 408 || status === 409 || status === 425 || status === 429 || status >= 500;
        if (retryable && attempt < maxAttempts) {
          onProgress(0);
          window.setTimeout(send, 1000 * attempt + 500);
        } else reject(new Error(message));
      };
      xhr.onerror = () => retry('Связь прервалась во время загрузки видео. Попытки повтора исчерпаны — проверь подключение и попробуй ещё раз.');
      xhr.onabort = () => reject(new Error('Загрузка видео отменена.'));
      xhr.onload = () => {
        let data = {}; try { data = JSON.parse(xhr.responseText || '{}'); } catch {}
        if (xhr.status < 200 || xhr.status >= 300) retry(data.error || `Ошибка загрузки (${xhr.status})`, xhr.status);
        else if (!data.videoRef) retry('Сервер не подтвердил загрузку видео.', 500);
        else resolve(data.videoRef);
      };
      xhr.send(blob);
    };
    send();
  });
}

function inputDialog({ title = 'Введите значение', message = '', label = 'Значение', placeholder = '', value = '', confirmText = 'Сохранить', maxLength = 120, required = true } = {}) {
  const layer = $('#dialogLayer');
  const copy = $('.dialog-copy', layer);
  const messageNode = $('#dialogMessage');
  const oldInput = $('.dialog-input-wrap', copy);
  oldInput?.remove();
  $('#dialogTitle').textContent = title;
  messageNode.textContent = message;
  $('#dialogIcon').textContent = '✎';
  const inputWrap = document.createElement('label');
  inputWrap.className = 'dialog-input-wrap';
  inputWrap.textContent = label;
  const input = document.createElement('input');
  input.className = 'dialog-input';
  input.type = 'text';
  input.maxLength = maxLength;
  input.placeholder = placeholder;
  input.value = value;
  input.autocomplete = 'off';
  input.required = required;
  inputWrap.append(input);
  copy.append(inputWrap);
  $('#dialogConfirm').textContent = confirmText;
  $('#dialogConfirm').classList.remove('danger-button');
  layer.classList.remove('hidden');
  const cancelButton = $('#dialogCancel');
  const confirmButton = $('#dialogConfirm');
  cancelButton.focus();
  return new Promise(resolve => {
    const finish = result => {
      layer.classList.add('hidden');
      cancelButton.removeEventListener('click', onCancel);
      confirmButton.removeEventListener('click', onConfirm);
      layer.removeEventListener('click', onBackdrop);
      document.removeEventListener('keydown', onKeydown);
      input.removeEventListener('keydown', onInputKeydown);
      inputWrap.remove();
      $('#dialogIcon').textContent = '!';
      confirmButton.classList.add('danger-button');
      resolve(result);
    };
    const onCancel = () => finish(null);
    const onConfirm = () => {
      const result = input.value.trim();
      if (required && !result) { input.focus(); input.setAttribute('aria-invalid', 'true'); return; }
      finish(result);
    };
    const onBackdrop = event => { if (event.target === layer) finish(null); };
    const onKeydown = event => { if (event.key === 'Escape') finish(null); };
    const onInputKeydown = event => { if (event.key === 'Enter') { event.preventDefault(); onConfirm(); } };
    cancelButton.addEventListener('click', onCancel);
    confirmButton.addEventListener('click', onConfirm);
    layer.addEventListener('click', onBackdrop);
    document.addEventListener('keydown', onKeydown);
    input.addEventListener('keydown', onInputKeydown);
    requestAnimationFrame(() => { input.focus(); input.select(); });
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
    void refreshSiteAppsMenu();
    addLog('success', `${authMode === 'login' ? 'Вход' : 'Регистрация'}: ${currentUser.username}`);
    updateCurrentUserDisplay();
    await showDesktop();
  } catch (error) {
    addLog('error', `Авторизация: ${error.message}`);
    $('#authError').textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});

function showAppMenuHint(){
  if(localStorage.getItem('ai2000.appMenuHintSeen')==='1')return;
  const button=$('#startButton'); if(!button)return;
  const hint=document.createElement('div');hint.className='app-menu-hint';hint.setAttribute('role','status');
  hint.innerHTML='<span class="app-menu-hint-arrow">↙</span><b>Это меню приложений</b><span>Нажми сюда, чтобы открыть приложения</span><button type="button" aria-label="Закрыть подсказку">×</button>';
  document.body.append(hint);
  const dismiss=()=>{hint.classList.add('is-hiding');localStorage.setItem('ai2000.appMenuHintSeen','1');setTimeout(()=>hint.remove(),180);};
  hint.querySelector('button').addEventListener('click',dismiss);
  button.addEventListener('click',()=>{dismiss();},{once:true});
  window.addEventListener('resize',()=>{if(!hint.isConnected)return;const r=button.getBoundingClientRect();hint.style.left=`${Math.max(8,Math.min(window.innerWidth-260,r.left))}px`;hint.style.top=`${Math.max(8,r.top-100)}px`;},{passive:true});
  const r=button.getBoundingClientRect();hint.style.left=`${Math.max(8,Math.min(window.innerWidth-260,r.left))}px`;hint.style.top=`${Math.max(8,r.top-100)}px`;
}

function waitForElementAnimation(element, animationName, fallbackMs = 760) {
  return new Promise(resolve => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(fallback);
      element.removeEventListener('animationend', onAnimationEnd);
      resolve();
    };
    const onAnimationEnd = event => {
      if (event.target === element && event.animationName === animationName) finish();
    };
    const fallback = setTimeout(finish, fallbackMs);
    element.addEventListener('animationend', onAnimationEnd);
  });
}

async function revealLoginScreen() {
  const auth = $('#authScreen');
  const desktop = $('#desktop');
  desktop.classList.add('hidden');
  auth.classList.remove('hidden', 'auth-screen-leaving', 'auth-screen-returning');
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  void auth.offsetWidth;
  auth.classList.add('auth-screen-returning');
  await waitForElementAnimation(auth, 'auth-screen-fade-in', 700);
  auth.classList.remove('auth-screen-returning');
}

async function showDesktop() {
  const auth = $('#authScreen');
  const desktop = $('#desktop');
  const shouldTransition = !auth.classList.contains('hidden') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  desktop.classList.remove('hidden', 'workspace-fade-in');
  if (shouldTransition) {
    void desktop.offsetWidth;
    desktop.classList.add('workspace-fade-in');
    auth.classList.remove('auth-screen-returning');
    auth.classList.add('auth-screen-leaving');
    await waitForElementAnimation(auth, 'auth-screen-fade-out', 760);
  }
  auth.classList.add('hidden');
  auth.classList.remove('auth-screen-leaving', 'auth-screen-returning');
  desktop.classList.remove('workspace-fade-in');
  try {
    const profileData=await api('/api/profile');
    currentUser={...currentUser,displayName:profileData.profile.displayName,publicUsername:profileData.profile.publicUsername,avatar:profileData.profile.avatar};
    localStorage.setItem('ai2000.appearance',JSON.stringify(profileData.appearance || getAppearance()));
    applyAppearance(profileData.appearance || getAppearance());
    try { await loadGlobalWallpaper(); } catch { applyGlobalWallpaper(DEFAULT_GLOBAL_WALLPAPER); }
    updateCurrentUserDisplay();
    await Promise.all([refreshKeys(), refreshChats()]);
    showAppMenuHint();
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
    await revealLoginScreen();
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
  if(type==='siteApp'&&data.id){const existing=$$('.window[data-type="siteApp"]').find(item=>item.dataset.siteAppId===String(data.id));if(existing){focusWindow(existing);return existing;}}
  const selector = ['chat','people','clicker','music','photo','games','store','code','settings','notifications','appearance','about'].includes(type)
    ? `.window[data-type="${type}"]` : null;
  const existing = selector ? $(selector) : null;
  if (existing) {
    focusWindow(existing);
    if (type === 'chat' && data.id) existing._selectChat?.(data.id);
    return existing;
  }

  const activeWindows = $$('.window').filter(item => !item.classList.contains('is-closing'));
  if (activeWindows.length >= MAX_DESKTOP_WINDOWS) {
    showToast(`Можно открыть не более ${MAX_DESKTOP_WINDOWS} окон одновременно.`, 'warning');
    const first = activeWindows[0]; focusWindow(first); return first;
  }

  const titles = {
    store: 'Магазин приложений', siteApp: data.name || 'Приложение сайта', chat: 'ИИ', settings: 'Настройки API', history: 'Мои чаты', people: 'Мессенджер', clicker: 'Кликер монеток',
    music: 'Музыка', photo: 'Редактор фото', games: 'Игры', code: 'Выполнение кода', notifications: 'Уведомления', appearance: 'Персонализация', about: 'О программе'
  };
  const win = document.createElement('section');
  win.className = 'window is-entering';
    win.addEventListener('animationend', event => { if (event.target === win) win.classList.remove('is-entering'); }, { once: true });
  win.dataset.type = type;
  if (type==='chat' && data.id) win.dataset.chatId = data.id;
  if (type==='siteApp' && data.id) win.dataset.siteAppId = String(data.id);
  win.style.zIndex = String(++zTop);
  const icons = { store: '▦', siteApp: '▣', clicker: '◉', chat: '✧', settings: '⌘', history: '◷', people: '♡', music: '♫', photo: '▧', games: '◇', code: '⌘', notifications: '♢', appearance: '✺', about: 'ⓘ' };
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

  $('[data-close]', win).addEventListener('click', () => closeWindow(win));
  $('[data-min]', win).addEventListener('click', () => minimizeWindow(win));
  win.addEventListener('pointerdown', () => focusWindow(win));

  if (type === 'chat') renderChatWindow(win, data);
  if (type === 'settings') renderSettings(win);
  if (type === 'history') renderHistory(win);
  if (type === 'people') renderPeople(win);
  if (type === 'clicker') renderClicker(win);
  if (type === 'music') renderMusic(win);
  if (type === 'code') renderCode(win);
  if (type === 'photo') renderPhotoEditor(win);
  if (type === 'games') renderGames(win);
  if (type === 'store') renderAppStore(win);
  if (type === 'siteApp') renderSiteAppWindow(win,data);
  if (type === 'notifications') renderNotifications(win);
  if (type === 'appearance') renderAppearance(win);
  if (type === 'about') renderAbout(win);
  focusWindow(win);
  return win;
}


function closeWindow(win) {
  if (!win?.isConnected || win.classList.contains('is-closing')) return;
  win._cleanup?.();
  win.classList.add('is-closing');
  window.setTimeout(() => {
    if (win.isConnected) win.remove();
    layoutWindows();
    renderTaskItems();
  }, 245);
}

function minimizeWindow(win) {
  if (!win?.isConnected || win.classList.contains('minimized') || win.classList.contains('is-minimizing')) return;
  win.classList.add('is-minimizing');
  window.setTimeout(() => {
    if (!win.isConnected) return;
    win.classList.remove('is-minimizing');
    win.classList.add('minimized');
    layoutWindows(); renderTaskItems();
  }, 225);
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
      if (!win.classList.contains('minimized') && win.classList.contains('mobile-active')) minimizeWindow(win);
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
  message.className = `message ${role}${options.animate ? ' is-new-message' : ''}`;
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
    <div class="ai-workspace">
      <aside class="ai-sidebar">
        <div class="ai-sidebar-head"><b>ИИ</b><button class="secondary ai-new-chat" type="button">＋ Новый чат</button></div>
        <input class="ai-chat-search" type="search" placeholder="Поиск по чатам…" aria-label="Поиск по чатам">
        <div class="ai-chat-items"><p class="muted">Загружаю диалоги…</p></div>
        <div class="ai-sidebar-foot">История сохраняется в аккаунте</div>
      </aside>
      <section class="ai-main">
        <div class="chat-top">
          <button class="secondary ai-sidebar-toggle" type="button" title="Скрыть или показать список чатов" aria-label="Показать список ИИ-чатов" aria-expanded="false">☰</button>
          <label class="inline-label">Провайдер
            <select class="provider-select">${providerOptions}</select>
          </label>
          <label class="inline-label model-label">Модель
            <select class="model-select" aria-label="Выбрать модель"></select>
          </label>
        </div>
        <div class="messages" aria-live="polite"></div>
        <div class="chat-status" role="status">Выбери провайдера и напиши сообщение.</div>
        <div class="composer">
          <textarea maxlength="12000" placeholder="Напиши сообщение… (Enter — отправить, Shift+Enter — новая строка)"></textarea>
          <button class="secondary stop-generation" type="button" hidden>Остановить</button>
          <button class="primary send" type="button">Отправить</button>
        </div>
      </section>
    </div>`;

  const providerSelect = $('.provider-select', body);
  const modelSelect = $('.model-select', body);
  const messages = $('.messages', body);
  const status = $('.chat-status', body);
  const input = $('textarea', body);
  const sendButton = $('.send', body);
  const stopButton = $('.stop-generation', body);
  let chatId = initial.id || null;
  let loadSequence = 0;
  const workspace = $('.ai-workspace', body);
  const sidebar = $('.ai-sidebar', body);
  const sidebarList = $('.ai-chat-items', body);
  const chatSearch = $('.ai-chat-search', body);
  const sidebarToggle = $('.ai-sidebar-toggle', body);
  const sidebarStateKey = `ai2000.aiSidebar.${String(currentUser?.username || 'default').toLowerCase()}`;
  const isMobileAiLayout = () => window.matchMedia('(max-width: 760px)').matches;
  const drawerBackdrop = document.createElement('button');
  drawerBackdrop.type = 'button';
  drawerBackdrop.className = 'ai-drawer-backdrop';
  drawerBackdrop.setAttribute('aria-label', 'Закрыть список ИИ-чатов');
  workspace.append(drawerBackdrop);
  function setAiDrawerOpen(open) {
    const visible = isMobileAiLayout() && Boolean(open);
    workspace.classList.toggle('ai-drawer-open', visible);
    sidebarToggle?.setAttribute('aria-expanded', String(visible));
  }
  function closeAiDrawerOnMobile() {
    if (!isMobileAiLayout()) return;
    setAiDrawerOpen(false);
    try { localStorage.setItem(sidebarStateKey, 'hidden'); } catch {}
  }
  if (isMobileAiLayout()) {
    sidebar.classList.remove('collapsed');
    setAiDrawerOpen(false);
  } else {
    sidebar.classList.toggle('collapsed', localStorage.getItem(sidebarStateKey) === 'hidden');
  }
  const rememberedConfig = getLastChatConfig();
  let currentProvider = initial.provider || rememberedConfig?.provider || 'deepseek';
  let currentModel = initial.model || (rememberedConfig?.provider === currentProvider
    ? rememberedConfig.model
    : (currentProvider === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[currentProvider].model));
  let busy = false;
  let generationController = null;
  let activeClientId = null;
  providerSelect.value = currentProvider;
  modelSelect.innerHTML = modelOptionsFor(currentProvider, currentModel);
  modelSelect.value = currentModel;

  async function saveChatConfig() {
    const nextProvider = providerSelect.value;
    const nextModel = modelSelect.value.trim();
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
        modelSelect.innerHTML = modelOptionsFor(currentProvider, currentModel); modelSelect.value = currentModel;
        status.textContent = error.message;
        return false;
      }
    }
    currentProvider = nextProvider;
    currentModel = nextModel;
    rememberLastChatConfig(currentProvider, currentModel);
    return true;
  }

  async function drawAiSidebar(refresh = true) {
    try {
      if (refresh) await refreshChats();
      const query = chatSearch.value.trim().toLocaleLowerCase('ru');
      const filtered = chats.filter(item => !query || String(item.title || 'ИИ').toLocaleLowerCase('ru').includes(query));
      sidebarList.replaceChildren();
      if (!filtered.length) {
        const empty = document.createElement('p'); empty.className = 'muted ai-chat-empty';
        empty.textContent = query ? 'Совпадений нет.' : 'Пока нет сохранённых чатов. Нажми «Новый чат».';
        sidebarList.append(empty); return;
      }
      for (const item of filtered) {
        const row = document.createElement('div'); row.className = `ai-chat-row${String(item.id) === String(chatId) ? ' active' : ''}`;
        const open = document.createElement('button'); open.type = 'button'; open.className = 'ai-chat-open';
        const name = document.createElement('b'); name.textContent = item.title || 'ИИ';
        const detail = document.createElement('small'); detail.textContent = `${providers[item.provider]?.name || item.provider} · ${item.model || ''}`;
        open.append(name, detail); open.addEventListener('click', () => selectAiChat(item.id));
        const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'ai-chat-delete'; remove.title = 'Удалить чат'; remove.setAttribute('aria-label', 'Удалить чат'); remove.textContent = '×';
        remove.addEventListener('click', async () => {
          const accepted = await confirmDialog({ title: 'Удалить ИИ-чат?', message: 'Весь диалог будет удалён без возможности восстановления.', confirmText: 'Удалить' });
          if (!accepted) return;
          try {
            await api(`/api/chats/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
            if (String(chatId) === String(item.id)) startNewAiChat();
            await drawAiSidebar(); showToast('Чат удалён.', 'success');
          } catch (error) { showToast(error.message, 'error'); }
        });
        row.append(open, remove); sidebarList.append(row);
      }
    } catch (error) { sidebarList.textContent = error.message; }
  }
  function startNewAiChat() {
    if (busy) { showToast('Сначала останови текущий ответ ИИ.', 'warning'); return; }
    closeAiDrawerOnMobile();
    loadSequence++;
    chatId = null; delete win.dataset.chatId;
    messages.replaceChildren();
    const remembered = getLastChatConfig();
    currentProvider = remembered?.provider || 'deepseek';
    currentModel = remembered?.model || (currentProvider === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[currentProvider].model);
    providerSelect.value = currentProvider; modelSelect.innerHTML = modelOptionsFor(currentProvider, currentModel); modelSelect.value = currentModel;
    $('.window-title', win).textContent = 'ИИ';
    status.textContent = keyStatus[currentProvider] ? 'Новый диалог. Напиши первое сообщение.' : 'Добавь API-ключ в настройках, чтобы начать.';
    drawAiSidebar(); input.focus();
  }
  function selectAiChat(id) {
    if (busy) { showToast('Сначала дождись ответа ИИ или останови генерацию.', 'warning'); return; }
    closeAiDrawerOnMobile();
    if (!id || String(chatId) === String(id)) return;
    chatId = String(id); win.dataset.chatId = chatId;
    messages.replaceChildren(); status.textContent = 'Загружаю диалог…';
    loadChat(); drawAiSidebar();
  }

  async function loadChat() {
    const requestedId = chatId;
    const sequence = ++loadSequence;
    try {
      const result = await api(`/api/chats/${encodeURIComponent(requestedId)}`);
      if (sequence !== loadSequence || chatId !== requestedId) return;
      if (!result.chat || result.chat.id !== requestedId) throw new Error('Сервер не вернул выбранный диалог.');
      currentProvider = result.chat.provider;
      currentModel = result.chat.model;
      rememberLastChatConfig(currentProvider, currentModel);
      providerSelect.value = currentProvider;
      modelSelect.innerHTML = modelOptionsFor(currentProvider, currentModel); modelSelect.value = currentModel;
      messages.replaceChildren();
      const savedMessages = Array.isArray(result.chat.messages) ? result.chat.messages : [];
      for (const item of savedMessages) {
        if (!item || !['user', 'assistant'].includes(item.role) || typeof item.content !== 'string') continue;
        const node = createMessage(messages, item.role, item.content, currentProvider, { id: item.id, actions: { editable: true, deletable: true } });
      }
      $('.window-title', win).textContent = 'ИИ';
      await drawAiSidebar();
      status.textContent = savedMessages.length
        ? `История загружена: ${savedMessages.length} сообщ.`
        : 'В этом диалоге пока нет сохранённых сообщений.';
      addLog('success', `Загружен диалог: ${result.chat.title} (${savedMessages.length} сообщений)`);
      renderTaskItems();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  let userNode = null;
  let assistantNode = null;

  async function waitForAiRequest(targetChatId, targetClientId, timeoutMs = 15 * 60 * 1000) {
    const deadline = Date.now() + timeoutMs;
    let lastNetworkError = null;
    while (Date.now() < deadline) {
      try {
        const result = await api(`/api/chats/${encodeURIComponent(targetChatId)}/message/${encodeURIComponent(targetClientId)}/status`);
        lastNetworkError = null;
        if (['done', 'error', 'stopped'].includes(result.status) || result.status === 'unknown') return result;
      } catch (error) { lastNetworkError = error; }
      await new Promise(resolve => setTimeout(resolve, 1200));
    }
    return { status: 'timeout', error: lastNetworkError?.message || 'Сервер пока не подтвердил завершение ответа.' };
  }

  function applyRecoveredAiResult(result) {
    if (result?.user && !userNode) {
      userNode = createMessage(messages, 'user', result.user.content, currentProvider, { id: result.user.id, animate: true, actions: { editable: true, deletable: true } });
    }
    if (result?.status === 'done' && result.message) {
      if (!assistantNode) assistantNode = createMessage(messages, 'assistant', '', currentProvider, { animate: true });
      assistantNode.dataset.messageId = String(result.message.id);
      $('.content', assistantNode).innerHTML = renderMarkdown(result.message.content);
      assistantNode.classList.remove('is-streaming');
      addMessageActions(assistantNode, { editable: true, deletable: true });
      status.textContent = result.stopped ? 'Генерация остановлена. Частичный ответ сохранён.' : 'Ответ получен и сохранён.';
      addLog('success', `Ответ ${providers[currentProvider].name} восстановлен из истории`);
      return 'done';
    }
    if (result?.status === 'error') {
      status.textContent = `Ошибка ИИ: ${result.error || 'Не удалось получить ответ.'}`;
      assistantNode?.classList.remove('is-streaming');
      createMessage(messages, 'assistant error-message', status.textContent, currentProvider, { animate: true });
      return 'error';
    }
    if (result?.status === 'stopped') {
      assistantNode?.classList.remove('is-streaming');
      status.textContent = result.partial ? 'Генерация остановлена. Частичный ответ сохранён.' : 'Генерация остановлена.';
      return 'stopped';
    }
    return result?.status || 'unknown';
  }

  async function recoverAiResponse(targetChatId, targetClientId) {
    status.textContent = 'Связь с потоком прервалась. Проверяю сохранённый ответ…';
    status.classList.add('busy');
    const result = await waitForAiRequest(targetChatId, targetClientId);
    const outcome = applyRecoveredAiResult(result);
    if (outcome === 'done' || outcome === 'error' || outcome === 'stopped') {
      await refreshChats();
      await drawAiSidebar();
      $('.window-title', win).textContent = 'ИИ';
      renderTaskItems();
      return outcome;
    }
    if (outcome === 'timeout') status.textContent = `Не удалось подтвердить ответ. Он мог сохраниться на сервере. ${result.error || ''}`.trim();
    else status.textContent = 'Соединение с сервером потеряно. Проверь подключение и открой этот чат повторно.';
    return outcome;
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
    userNode = null;
    assistantNode = null;
    let gotError = false;
    let gotDone = false;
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
        drawAiSidebar();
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
          if (!userNode) userNode = createMessage(messages, 'user', data.message.content, currentProvider, { id: data.message.id, animate: true, actions: { editable: true, deletable: true } });
        } else if (event === 'status') {
          status.textContent = data.text || 'ИИ работает…';
        } else if (event === 'delta') {
          if (!assistantNode) {
            assistantNode = createMessage(messages, 'assistant', '', currentProvider, { animate: true });
            assistantNode.classList.add('is-streaming');
          }
          const fragment = document.createElement('span');
          fragment.className = 'stream-fragment';
          fragment.textContent = data.text || '';
          $('.content', assistantNode).append(fragment);
          messages.scrollTop = messages.scrollHeight;
          status.textContent = 'ИИ печатает ответ…';
        } else if (event === 'done') {
          gotDone = true;
          if (!assistantNode) assistantNode = createMessage(messages, 'assistant', data.message.content, currentProvider, { animate: true });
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
          createMessage(messages, 'assistant error-message', status.textContent, currentProvider, { animate: true });
        }
      });
      if (!gotError && !gotDone) {
        const outcome = await recoverAiResponse(chatId, clientId);
        if (outcome === 'done' || outcome === 'error' || outcome === 'stopped') return;
      }
      if (!gotError) {
        await refreshChats();
        await drawAiSidebar();
        $('.window-title', win).textContent = 'ИИ';
        renderTaskItems();
      }
    } catch (error) {
      if (error.name === 'AbortError' || generationController?.signal.aborted) {
        status.textContent = 'Генерация остановлена.';
        await new Promise(resolve => setTimeout(resolve, 250));
        await loadChat();
        status.textContent = 'Генерация остановлена.';
      } else {
        addLog('warn', `Поток ${providers[currentProvider].name} прервался: ${error.message}. Проверяю сохранённый ответ.`);
        try {
          const outcome = await recoverAiResponse(chatId, clientId);
          if (outcome === 'done' || outcome === 'error' || outcome === 'stopped') return;
        } catch (recoveryError) {
          addLog('error', `Не удалось восстановить ответ: ${recoveryError.message}`);
        }
        createMessage(messages, 'assistant error-message', 'Не удалось восстановить ответ автоматически. Проверь подключение и открой историю чата — готовый ответ мог сохраниться.', currentProvider, { animate: true });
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
      const next = await inputDialog({ title: 'Изменить сообщение', message: 'Отредактируй текст и сохрани изменения.', label: 'Текст сообщения', value: content.textContent, maxLength: 4000, confirmText: 'Сохранить' });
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
        article.classList.add('is-deleting');
        await new Promise(resolve=>setTimeout(resolve,180));
        article.remove();
        status.textContent = 'Сообщение удалено.';
      } catch (error) { showToast(error.message, 'error'); }
    }
  });

  providerSelect.addEventListener('change', () => {
    const nextProvider = providerSelect.value;
    const remembered = getLastChatConfig();
    const nextModel = remembered?.provider === nextProvider ? remembered.model : (nextProvider === 'custom' ? (customApiConfig?.model || providers.custom.model) : providers[nextProvider].model);
    modelSelect.innerHTML = modelOptionsFor(nextProvider, nextModel); modelSelect.value = nextModel;
    saveChatConfig().then(ok => {
      if (ok) status.textContent = keyStatus[providerSelect.value]
        ? 'Провайдер изменён. Выбери модель из списка.'
        : 'Для этого провайдера ещё не сохранён API-ключ.';
    });
  });
  modelSelect.addEventListener('change', () => saveChatConfig());
  window.addEventListener('ai-models-updated', event => {
    if (event.detail?.provider !== currentProvider) return;
    const selected = modelSelect.value || currentModel;
    modelSelect.innerHTML = modelOptionsFor(currentProvider, selected);
    modelSelect.value = selected;
  });
  sendButton.addEventListener('click', sendMessage);
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
  $('.ai-new-chat', body).addEventListener('click', startNewAiChat);
  sidebarToggle.addEventListener('click', () => {
    if (isMobileAiLayout()) {
      const open = !workspace.classList.contains('ai-drawer-open');
      setAiDrawerOpen(open);
      try { localStorage.setItem(sidebarStateKey, open ? 'shown' : 'hidden'); } catch {}
      return;
    }
    sidebar.classList.toggle('collapsed');
    try { localStorage.setItem(sidebarStateKey, sidebar.classList.contains('collapsed') ? 'hidden' : 'shown'); } catch {}
  });
  drawerBackdrop.addEventListener('click', closeAiDrawerOnMobile);
  chatSearch.addEventListener('input', () => drawAiSidebar(false));
  win._selectChat = selectAiChat;
  drawAiSidebar();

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
    <section class="key-inventory"><div class="key-inventory-head"><div><h3>Мои API-подключения</h3><p>Список сохранённых ключей. Секретные значения здесь не отображаются.</p></div><button class="secondary key-inventory-refresh" type="button">Обновить</button></div><div class="key-inventory-list"><span class="muted">Загружаю список…</span></div></section>
    <div class="settings-grid">${Object.entries(providers).filter(([id]) => id !== 'custom').map(([id, info]) => `
      <section class="provider-card" data-provider="${id}">
        <div class="provider-heading"><h3>${escapeHTML(info.name)}</h3><span class="provider-mark">${providerStatusMark(id)}</span></div>
        <div class="key-status">${keyStatus[id] ? '● Ключ сохранён' : '○ Ключ не добавлен'}</div>
        <input class="key-input" type="password" autocomplete="new-password" placeholder="${escapeHTML(info.hint)}" aria-label="API-ключ ${escapeHTML(info.name)}">
        <div class="provider-actions">
          <button class="primary save-key" type="button">Сохранить</button>
          <button class="secondary test-key" type="button" ${keyStatus[id] ? '' : 'disabled'}>Проверить</button>
          <button class="secondary reveal-key" type="button" ${keyStatus[id] ? '' : 'disabled'}>Показать / копировать</button>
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
        <button class="secondary custom-reveal" type="button" ${keyStatus.custom ? '' : 'disabled'}>Показать / копировать</button>
        <button class="secondary custom-delete" type="button" ${keyStatus.custom ? '' : 'disabled'}>Удалить</button>
      </div>
      <div class="provider-result custom-result" role="status"></div>
    </section>
    <div class="settings-note">Универсальный режим поддерживает OpenAI-совместимый REST API: POST на <code>/chat/completions</code> с полями <code>model</code> и <code>messages</code>. Используй публичный HTTPS-адрес. API-ключ хранится зашифрованным на сервере и не отправляется браузером напрямую.</div>`;

  const inventory=$('.key-inventory-list',body);
  const drawKeyInventory=async()=>{try{const data=await api('/api/keys');const rows=data.keyList||[];inventory.replaceChildren();if(!rows.length){inventory.innerHTML='<span class="muted">Пока нет сохранённых ключей.</span>';return;}rows.forEach(row=>{const item=document.createElement('details');item.className='key-inventory-item';const summary=document.createElement('summary');summary.className='key-inventory-summary';const name=document.createElement('b');name.textContent=providers[row.provider]?.name||row.provider;const detail=document.createElement('small');detail.textContent=[row.model?'Модель: '+row.model:null,'Обновлён: '+new Date(row.updatedAt.replace(' ','T')+'Z').toLocaleDateString('ru-RU')].filter(Boolean).join(' · ');const state=document.createElement('span');state.className='key-inventory-state';state.textContent='● Сохранён';summary.append(name,detail,state);const tools=document.createElement('div');tools.className='key-inventory-secret';const secret=document.createElement('input');secret.type='password';secret.readOnly=true;secret.autocomplete='off';secret.placeholder='Нажми «Показать ключ»';const reveal=document.createElement('button');reveal.type='button';reveal.className='secondary';reveal.textContent='Показать ключ';const copy=document.createElement('button');copy.type='button';copy.className='secondary';copy.textContent='Копировать';copy.disabled=true;let raw='';reveal.addEventListener('click',async()=>{if(raw){raw='';secret.value='';secret.type='password';reveal.textContent='Показать ключ';copy.disabled=true;return;}reveal.disabled=true;try{const result=await api(`/api/keys/${encodeURIComponent(row.provider)}/reveal`);raw=result.key;secret.value=raw;secret.type='text';reveal.textContent='Скрыть ключ';copy.disabled=false;}catch(e){showToast(e.message,'error');}finally{reveal.disabled=false;}});copy.addEventListener('click',async()=>{if(!raw)return;try{await navigator.clipboard.writeText(raw);showToast('Ключ скопирован.','success');}catch{secret.focus();secret.select();showToast('Выделил ключ — скопируй его вручную.','info');}});tools.append(secret,reveal,copy);item.append(summary,tools);inventory.append(item);});}catch(e){inventory.textContent=e.message;}};
  $('.key-inventory-refresh',body).addEventListener('click',drawKeyInventory);void drawKeyInventory();

  $$('.provider-card[data-provider]:not([data-provider="custom"])', body).forEach(card => {
    const provider = card.dataset.provider;
    const keyInput = $('.key-input', card);
    const keyStatusNode = $('.key-status', card);
    const result = $('.provider-result', card);
    const testButton = $('.test-key', card);
    const deleteButton = $('.delete-key', card);
    $('.reveal-key',card)?.addEventListener('click',async()=>{const button=$('.reveal-key',card);if(keyInput.dataset.revealed==='true'){keyInput.value='';keyInput.type='password';delete keyInput.dataset.revealed;button.textContent='Показать ключ';return;}try{const d=await api(`/api/keys/${provider}/reveal`);keyInput.value=d.key;keyInput.type='text';keyInput.dataset.revealed='true';button.textContent='Скрыть ключ';}catch(e){showToast(e.message,'error');}});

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
        await drawKeyInventory();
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
        if (Array.isArray(response.models)) setAvailableModels(provider, response.models);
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
        await drawKeyInventory();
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
  $('.custom-reveal',customCard)?.addEventListener('click',async()=>{const button=$('.custom-reveal',customCard),field=$('.custom-key-input',customCard);if(field.dataset.revealed==='true'){field.value='';field.type='password';delete field.dataset.revealed;button.textContent='Показать ключ';return;}try{const d=await api('/api/keys/custom/reveal');field.value=d.key;field.type='text';field.dataset.revealed='true';button.textContent='Скрыть ключ';}catch(e){showToast(e.message,'error');}});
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
      await drawKeyInventory();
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
      await drawKeyInventory();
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
  ice:    { label: 'Лёд', accent: '#b9dcff', strong: '#78b7f1', hover: '#d5eaff', container: 'rgba(74,132,190,.25)', on: '#102033' },
  blue:   { label: 'Голубой', accent: '#7bc7ff', strong: '#419be0', hover: '#b5e3ff', container: 'rgba(55,130,190,.25)', on: '#091a2a' },
  violet: { label: 'Фиолетовый', accent: '#c0adff', strong: '#9277e9', hover: '#e0d6ff', container: 'rgba(127,99,200,.25)', on: '#1c1230' },
  aqua:   { label: 'Аква', accent: '#81e0d4', strong: '#43bcae', hover: '#c4fff5', container: 'rgba(52,158,151,.24)', on: '#092a29' },
  rose:   { label: 'Розовый', accent: '#ffb6ce', strong: '#e77fa5', hover: '#ffe0eb', container: 'rgba(194,95,139,.24)', on: '#321322' },
  silver: { label: 'Серебро', accent: '#dce8f5', strong: '#aabbd0', hover: '#ffffff', container: 'rgba(145,167,193,.22)', on: '#17212e' },
  amber:  { label: 'Золотой', accent: '#f4d39a', strong: '#d6a95e', hover: '#fff0cc', container: 'rgba(190,146,73,.22)', on: '#30210d' },
  christmas: { label: 'Новогодняя', accent: '#e8c46a', strong: '#b83b45', hover: '#ffe7a1', container: 'rgba(35,112,78,.28)', on: '#14251e' }
};
function getAppearance() {
  try { return JSON.parse(localStorage.getItem('ai2000.appearance') || '{}'); } catch { return {}; }
}
const DEFAULT_GLOBAL_WALLPAPER = {
  image: '/wallpapers/mountain-chapel.jpg',
  desktop: { fit: 'auto', x: 50, y: 45, zoom: 100 },
  mobile: { fit: 'auto', x: 50, y: 50, zoom: 100 },
  overlay: 18
};
let globalWallpaperSettings = JSON.parse(JSON.stringify(DEFAULT_GLOBAL_WALLPAPER));
function normalizedWallpaperViewport(value, fallback) {
  const v = value && typeof value === 'object' ? value : {};
  const clamp = (n, min, max, def) => Number.isFinite(Number(n)) ? Math.max(min, Math.min(max, Math.round(Number(n)))) : def;
  return {
    fit: ['auto','cover','contain','fill'].includes(v.fit) ? v.fit : fallback.fit,
    x: clamp(v.x, 0, 100, fallback.x), y: clamp(v.y, 0, 100, fallback.y),
    zoom: clamp(v.zoom, 100, 150, fallback.zoom)
  };
}
function getWallpaperDeviceProfile() {
  // Prefer the real CSS viewport, not screen.width. Android WebView can report
  // a desktop-like screen size while the actual page viewport is phone-sized.
  const width = document.documentElement.clientWidth || window.innerWidth || 0;
  const isTouch = window.matchMedia?.('(pointer: coarse)').matches || Number(navigator.maxTouchPoints || 0) > 0;
  const shortScreenSide = Math.min(Number(window.screen?.width || width), Number(window.screen?.height || window.innerHeight || width));
  // Also keep the phone crop in landscape orientation on narrow handsets.
  return width <= 760 || (isTouch && shortScreenSide <= 600 && width <= 1100) ? 'mobile' : 'desktop';
}
function applyActiveWallpaperViewport(root = document.documentElement) {
  const cfg = globalWallpaperSettings || DEFAULT_GLOBAL_WALLPAPER;
  const device = getWallpaperDeviceProfile();
  const fallback = DEFAULT_GLOBAL_WALLPAPER[device];
  const viewport = normalizedWallpaperViewport(cfg[device], fallback);
  const fit = viewport.fit === 'auto' ? 'cover' : viewport.fit;
  root.dataset.wallpaperDevice = device;
  root.style.setProperty('--wallpaper-active-fit', fit);
  root.style.setProperty('--wallpaper-active-position', `${viewport.x}% ${viewport.y}%`);
  root.style.setProperty('--wallpaper-active-zoom', String(viewport.zoom / 100));
}
function applyGlobalWallpaper(value = globalWallpaperSettings) {
  const root = document.documentElement;
  const cfg = value || DEFAULT_GLOBAL_WALLPAPER;
  globalWallpaperSettings = cfg;
  const desktop = normalizedWallpaperViewport(cfg.desktop, DEFAULT_GLOBAL_WALLPAPER.desktop);
  const mobile = normalizedWallpaperViewport(cfg.mobile, DEFAULT_GLOBAL_WALLPAPER.mobile);
  root.style.setProperty('--site-wallpaper-image', `url("${DEFAULT_GLOBAL_WALLPAPER.image}")`);
  root.style.setProperty('--wallpaper-desktop-fit', desktop.fit === 'auto' ? 'cover' : desktop.fit);
  root.style.setProperty('--wallpaper-desktop-position', `${desktop.x}% ${desktop.y}%`);
  root.style.setProperty('--wallpaper-desktop-zoom', String(desktop.zoom / 100));
  root.style.setProperty('--wallpaper-mobile-fit', mobile.fit === 'auto' ? 'cover' : mobile.fit);
  root.style.setProperty('--wallpaper-mobile-position', `${mobile.x}% ${mobile.y}%`);
  root.style.setProperty('--wallpaper-mobile-zoom', String(mobile.zoom / 100));
  root.style.setProperty('--wallpaper-overlay', String(Math.max(0, Math.min(55, Number(cfg.overlay ?? 18))) / 100));
  applyActiveWallpaperViewport(root);
  root.dataset.wallpaperReady = '1';
}
if (!window.__wallpaperViewportListenerInstalled) {
  window.__wallpaperViewportListenerInstalled = true;
  let wallpaperViewportRaf = 0;
  const refreshWallpaperViewport = () => {
    if (wallpaperViewportRaf) cancelAnimationFrame(wallpaperViewportRaf);
    wallpaperViewportRaf = requestAnimationFrame(() => {
      wallpaperViewportRaf = 0;
      if (document.documentElement.dataset.wallpaperReady === '1') applyActiveWallpaperViewport();
    });
  };
  window.addEventListener('resize', refreshWallpaperViewport, { passive: true });
  window.addEventListener('orientationchange', refreshWallpaperViewport, { passive: true });
  window.visualViewport?.addEventListener('resize', refreshWallpaperViewport, { passive: true });
}
async function loadGlobalWallpaper() {
  const data = await api('/api/site-appearance');
  if (data?.wallpaper) globalWallpaperSettings = data.wallpaper;
  applyGlobalWallpaper(globalWallpaperSettings);
  return globalWallpaperSettings;
}
function applyAppearance(settings = getAppearance()) {
  const root = document.documentElement;
  const preset = appearancePresets[settings.preset] || appearancePresets.ice;
  const uiScale = Math.min(120, Math.max(85, Number(settings.uiScale) || 100));
  const messageScale = Math.min(130, Math.max(85, Number(settings.messageScale) || 100));
  root.style.setProperty('--ui-scale', String(uiScale / 100));
  root.style.setProperty('--message-scale', String(messageScale / 100));
  root.dataset.uiScale = String(uiScale);
  root.dataset.messageScale = String(messageScale);
  root.dataset.theme = 'dark';
  root.dataset.design = 'liquid-glass';
  root.dataset.accent = Object.keys(appearancePresets).find(key => appearancePresets[key] === preset) || 'ice';
  root.dataset.seasonalTheme = root.dataset.accent === 'christmas' ? 'christmas' : 'default';
  root.style.setProperty('--lg-accent', preset.accent);
  root.style.setProperty('--lg-accent-strong', preset.strong);
  root.style.setProperty('--lg-accent-hover', preset.hover);
  root.style.setProperty('--lg-accent-container', preset.container);
  root.style.setProperty('--gb-accent', preset.accent);
  root.style.setProperty('--gb-accent-strong', preset.strong);
  root.style.setProperty('--gb-accent-hover', preset.hover);
  root.style.setProperty('--gb-accent-container', preset.container);
  root.style.setProperty('--gb-on-accent', preset.on);
}
applyAppearance();
void loadGlobalWallpaper().catch(() => applyGlobalWallpaper(DEFAULT_GLOBAL_WALLPAPER));

function renderAppearance(win) {
  const body = $('.window-body', win);
  const settings = getAppearance();
  const selected = appearancePresets[settings.preset] ? settings.preset : 'ice';
  const uiScale = Math.min(120, Math.max(85, Number(settings.uiScale) || 100));
  const messageScale = Math.min(130, Math.max(85, Number(settings.messageScale) || 100));
  const isSiteAdmin = currentUser?.isAdmin === true;
  const vp = (name) => normalizedWallpaperViewport(globalWallpaperSettings[name], DEFAULT_GLOBAL_WALLPAPER[name]);
  const desktop = vp('desktop'), mobile = vp('mobile');
  const viewportControls = (label, key, v) => `
    <div class="wallpaper-device-card" data-wallpaper-device="${key}">
      <div class="wallpaper-device-title"><strong>${label}</strong><span>${key === 'desktop' ? 'Широкий экран' : 'Телефон'}</span></div>
      <label>Подгонка<select data-wallpaper-field="${key}.fit"><option value="auto" ${v.fit==='auto'?'selected':''}>Автоматически</option><option value="cover" ${v.fit==='cover'?'selected':''}>Заполнить с обрезкой</option><option value="contain" ${v.fit==='contain'?'selected':''}>Вписать целиком</option><option value="fill" ${v.fit==='fill'?'selected':''}>Растянуть</option></select></label>
      <label>Положение по горизонтали <output data-wallpaper-output="${key}.x">${v.x}%</output><input type="range" min="0" max="100" step="1" value="${v.x}" data-wallpaper-field="${key}.x"></label>
      <label>Положение по вертикали <output data-wallpaper-output="${key}.y">${v.y}%</output><input type="range" min="0" max="100" step="1" value="${v.y}" data-wallpaper-field="${key}.y"></label>
      <label>Масштаб <output data-wallpaper-output="${key}.zoom">${v.zoom}%</output><input type="range" min="100" max="150" step="1" value="${v.zoom}" data-wallpaper-field="${key}.zoom"></label>
    </div>`;
  body.innerHTML = `
    <div class="appearance-page liquid-appearance">
      <div class="appearance-heading"><div><h2>Персонализация</h2><p>Настрой оформление, акцентные цвета и сезонную новогоднюю тему.</p></div><span class="appearance-preview-mark">✧</span></div>
      <section class="appearance-section liquid-glass-setting"><div class="liquid-glass-setting-head"><div><h3>Эффект Liquid Glass</h3><p data-liquid-glass-state>Сейчас выключен</p></div><span class="liquid-glass-setting-symbol" aria-hidden="true">✧</span></div><button type="button" class="secondary liquid-glass-toggle" data-liquid-glass-toggle aria-pressed="false">Включить Liquid Glass</button><p class="appearance-hint">Настройка сохраняется на этом устройстве. Её можно изменить в любой момент.</p></section>
      <section class="appearance-section"><h3>Акцентный цвет</h3><div class="theme-options">${Object.entries(appearancePresets).map(([id,p]) => `<button type="button" class="theme-swatch ${id === selected ? 'selected' : ''}" data-preset="${id}" style="--swatch:${p.accent};--swatch-bg:${p.container}" aria-pressed="${id === selected}"><span></span><b>${p.label}</b></button>`).join('')}</div><p class="appearance-hint">Цвет влияет на подсветку, кнопки, активные элементы и сообщения. Новогодняя тема добавляет праздничные зелёно-красные акценты и лёгкий снег.</p></section>
      <section class="appearance-section"><h3>Масштаб интерфейса</h3><label class="scale-setting">Размер интерфейса <input class="ui-scale-control" type="range" min="85" max="120" step="5" value="${uiScale}"><output class="ui-scale-value">${uiScale}%</output></label><label class="scale-setting">Размер сообщений <input class="message-scale-control" type="range" min="85" max="130" step="5" value="${messageScale}"><output class="message-scale-value">${messageScale}%</output></label><p class="appearance-hint">Масштаб сохраняется в аккаунте.</p></section>
      ${isSiteAdmin ? `<section class="appearance-section global-wallpaper-settings"><div class="wallpaper-section-heading"><div><h3>Общие обои сайта</h3><p>Эти настройки сохраняются на сервере и применяются у всех пользователей.</p></div><span class="wallpaper-admin-tag">АДМИН</span></div><div class="wallpaper-preview-grid"><div class="wallpaper-preview desktop-preview" data-wallpaper-preview="desktop" aria-label="Предпросмотр на компьютере"><div class="wallpaper-preview-glass"><span>Компьютер</span><small>Liquid Glass</small></div></div><div class="wallpaper-preview mobile-preview" data-wallpaper-preview="mobile" aria-label="Предпросмотр на телефоне"><div class="wallpaper-preview-glass"><span>Телефон</span><small>Liquid Glass</small></div></div></div><div class="wallpaper-device-grid">${viewportControls('Компьютер','desktop',desktop)}${viewportControls('Телефон','mobile',mobile)}</div><label class="wallpaper-overlay-control">Затемнение фона <output data-wallpaper-output="overlay">${Number(globalWallpaperSettings.overlay ?? 18)}%</output><input type="range" min="0" max="55" step="1" value="${Number(globalWallpaperSettings.overlay ?? 18)}" data-wallpaper-field="overlay"></label><div class="wallpaper-actions"><button type="button" class="secondary" data-wallpaper-auto>Автоподстройка</button><button type="button" class="primary" data-wallpaper-save>Сохранить для всех</button></div><p class="appearance-hint">Автоматический режим отдельно подбирает кадрирование для широкого экрана и телефона. Ползунками можно вручную настроить положение и масштаб.</p></section>` : `<section class="appearance-section"><h3>Обои</h3><p class="appearance-hint">Для всех пользователей установлены общие обои. Настройками кадрирования управляет администратор.</p></section>`}
    </div>`;
  const liquidGlassToggle = $('[data-liquid-glass-toggle]', body);
  updateLiquidGlassControls(body);
  liquidGlassToggle?.addEventListener('click', () => {
    const enabled = !getLiquidGlassPreference();
    setLiquidGlassPreference(enabled);
    showToast(enabled ? 'Liquid Glass включён.' : 'Liquid Glass выключен.', 'success');
  });

  const save = patch => {
    const next = { ...getAppearance(), ...patch };
    delete next.seed; delete next.mode; delete next.wallpaper; delete next.customWallpaper;
    localStorage.setItem('ai2000.appearance', JSON.stringify(next));
    applyAppearance(next);
    api('/api/profile', { method: 'PUT', body: JSON.stringify({ appearance: next }) })
      .catch(e => showToast('Не удалось сохранить оформление в аккаунте: ' + e.message, 'warning'));
  };
  $$('[data-preset]', body).forEach(btn => btn.addEventListener('click', () => {
    save({ preset: btn.dataset.preset });
    $$('[data-preset]', body).forEach(item => {
      const active = item === btn;
      item.classList.toggle('selected', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));
  const applyScales = () => {
    const ui = Number($('.ui-scale-control', body)?.value || 100);
    const msg = Number($('.message-scale-control', body)?.value || 100);
    document.documentElement.style.setProperty('--ui-scale', String(ui / 100));
    document.documentElement.style.setProperty('--message-scale', String(msg / 100));
    document.documentElement.dataset.uiScale = String(ui);
    document.documentElement.dataset.messageScale = String(msg);
    $('.ui-scale-value', body).textContent = ui + '%';
    $('.message-scale-value', body).textContent = msg + '%';
  };
  const persistScales = () => save({ uiScale: Number($('.ui-scale-control', body).value), messageScale: Number($('.message-scale-control', body).value) });
  $('.ui-scale-control', body)?.addEventListener('input', applyScales);
  $('.message-scale-control', body)?.addEventListener('input', applyScales);
  $('.ui-scale-control', body)?.addEventListener('change', persistScales);
  $('.message-scale-control', body)?.addEventListener('change', persistScales);

  if (isSiteAdmin) {
    const readDraft = () => {
      const next = JSON.parse(JSON.stringify(globalWallpaperSettings || DEFAULT_GLOBAL_WALLPAPER));
      for (const field of $$('[data-wallpaper-field]', body)) {
        const [device, prop] = field.dataset.wallpaperField.split('.');
        const value = field.type === 'range' ? Number(field.value) : field.value;
        if (device === 'overlay') next.overlay = value;
        else next[device][prop] = value;
      }
      return next;
    };
    const updateWallpaperPreview = () => {
      const draft = readDraft();
      for (const device of ['desktop','mobile']) {
        const preview = $(`[data-wallpaper-preview="${device}"]`, body);
        if (!preview) continue;
        const v = normalizedWallpaperViewport(draft[device], DEFAULT_GLOBAL_WALLPAPER[device]);
        preview.style.setProperty('--preview-fit', v.fit === 'auto' ? 'cover' : v.fit === 'fill' ? '100% 100%' : v.fit);
        preview.style.setProperty('--preview-position', `${v.x}% ${v.y}%`);
        preview.style.setProperty('--preview-zoom', String(v.zoom / 100));
        preview.style.setProperty('--preview-overlay', String(draft.overlay / 100));
      }
      $$('[data-wallpaper-field]', body).forEach(el => {
        const key = el.dataset.wallpaperField;
        const out = $(`[data-wallpaper-output="${key}"]`, body);
        if (out && el.type === 'range') out.textContent = `${el.value}%`;
      });
    };
    $$('[data-wallpaper-field]', body).forEach(el => el.addEventListener('input', updateWallpaperPreview));
    $('[data-wallpaper-auto]', body)?.addEventListener('click', () => {
      const auto = { desktop: { fit:'auto',x:50,y:45,zoom:100 }, mobile: { fit:'auto',x:50,y:50,zoom:100 }, overlay:18 };
      for (const [device, values] of Object.entries({desktop:auto.desktop,mobile:auto.mobile})) {
        for (const [prop,value] of Object.entries(values)) {
          const el = $(`[data-wallpaper-field="${device}.${prop}"]`, body);
          if (el) el.value = value;
        }
      }
      const overlay = $('[data-wallpaper-field="overlay"]', body); if (overlay) overlay.value = auto.overlay;
      updateWallpaperPreview();
    });
    $('[data-wallpaper-save]', body)?.addEventListener('click', async event => {
      const button = event.currentTarget; button.disabled = true; button.textContent = 'Сохраняю…';
      try {
        const result = await api('/api/site-appearance', { method:'PUT', body:JSON.stringify({ wallpaper:readDraft() }) });
        globalWallpaperSettings = result.wallpaper || readDraft(); applyGlobalWallpaper(globalWallpaperSettings);
        button.textContent = 'Сохранено для всех';
        showToast('Общие обои обновлены для всех пользователей.', 'success');
        setTimeout(() => { if (button.isConnected) { button.textContent='Сохранить для всех'; button.disabled=false; } }, 1800);
      } catch (error) { button.disabled=false; button.textContent='Сохранить для всех'; showToast(error.message, 'error'); }
    });
    updateWallpaperPreview();
  }
}

function renderClicker(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<section class="clicker-app"><div class="clicker-head"><div><h2>Кликер монеток</h2><p>Нажимай на монету, собирай баланс и отправляй подарки в мессенджере.</p></div><div class="coin-balance">🪙 <b class="clicker-balance">…</b></div></div><button class="coin-tap" type="button" aria-label="Получить монетку">🪙<small>НАЖМИ</small></button><p class="clicker-status" role="status">За каждое нажатие начисляется 0,1 монеты.</p><div class="clicker-shop"><h3>Подарки</h3><div class="clicker-gift-grid"><div>🌹 <b>Роза</b><small>10 монет</small></div><div>⭐ <b>Звезда</b><small>15 монет</small></div><div>🦆 <b>Утка</b><small>1 000 000 монет</small></div><div>🐉 <b>Дракон</b><small>5 000 монет</small></div></div><p>Каждый подарок имеет свою цену. При обмене обычного подарка возвращается 90% его стоимости (10% удерживается). API-подарки бесплатны и не обмениваются.</p><button class="primary clicker-open-messenger" type="button">Открыть мессенджер</button></div></section>`;
  const balance=$('.clicker-balance',body), status=$('.clicker-status',body), tap=$('.coin-tap',body);
  let infinite=false, coins=0, busy=false;
  async function refresh(){try{const d=await api('/api/profile');infinite=d.infiniteCoins;coins=d.coins||0;balance.textContent=infinite?'∞':coins.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});}catch(e){status.textContent=e.message;}}
  tap.addEventListener('click',async()=>{if(busy||infinite)return;busy=true;tap.classList.add('pressed');try{const d=await api('/api/clicker/click',{method:'POST',body:JSON.stringify({})});coins=d.coins;balance.textContent=coins.toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1});status.textContent='+0,1 монеты!';}catch(e){status.textContent=e.message;}finally{busy=false;setTimeout(()=>tap.classList.remove('pressed'),90);}});
  $('.clicker-open-messenger',body).addEventListener('click',()=>openWindow('people'));
  refresh();
}

function renderPeople(win) {
  const body = $('.window-body', win);
  body.innerHTML = `
    <div class="people-shell">
      <nav class="people-tabs" aria-label="Разделы мессенджера">
        <button class="people-tab active" type="button" data-people-tab="chats">💬 <span>Чаты</span></button>
        <button class="people-tab" type="button" data-people-tab="requests">✉ <span>Запросы</span></button>
        <button class="people-tab" type="button" data-people-tab="profile">👤 <span>Профиль</span></button>
      </nav>
      <div class="people-layout">
        <aside class="people-sidebar">
          <div class="people-sidebar-head"><div><h2>Чаты</h2><p>Личные сообщения, группы и каналы</p></div><div class="people-sidebar-tools"><button class="secondary room-directory-open" type="button" title="Найти или создать группу/канал">＋ Сообщества</button><button class="secondary people-refresh" type="button" title="Обновить">↻</button></div></div>
          <label class="people-search-label">Найти пользователя<input class="people-search" placeholder="Введи юзернейм…" maxlength="24" autocomplete="off"></label>
          <div class="people-search-results"></div>
          <div class="people-divider"></div>
          <strong class="people-list-title">Недавние диалоги</strong>
          <div class="people-conversations"><p class="muted">Загружаю…</p></div>
        </aside>
        <section class="people-chat">
          <div class="people-chat-empty" aria-hidden="true"></div>
        </section>
      </div>
    </div>`;

  const search = $('.people-search', body);
  const results = $('.people-search-results', body);
  const conversations = $('.people-conversations', body);
  const chatPane = $('.people-chat', body);
  const layout = $('.people-layout', body);
  // Start on the chat list explicitly; mobile CSS uses this state to show the sidebar.
  layout.classList.add('list-open');
  const tabs = $$('.people-tab', body);
  let peer = null, lastId = 0, poll = null, conversationPoll = null, roomPoll = null, searchTimer = null, pendingSend = null, activeCallCleanup=null;

  const stop = () => {
    if (poll) clearInterval(poll);
    if (conversationPoll) clearInterval(conversationPoll);
    if (roomPoll) clearInterval(roomPoll);
    clearTimeout(searchTimer);
    poll = null;
    conversationPoll = null;
    roomPoll = null;
  };
  win._cleanup = () => { stop(); activeCallCleanup?.(); activeCallCleanup=null; document.querySelector('.gift-picker-backdrop')?.remove(); };

  function setTab(name) {
    layout.classList.remove('section-switching'); void layout.offsetWidth; layout.classList.add('section-switching');
    tabs.forEach(tab => tab.classList.toggle('active', tab.dataset.peopleTab === name));
    const sectionMode = name !== 'chats';
    layout.classList.toggle('show-section', sectionMode);
    if (sectionMode) {
      // A stale list-open state used to win over show-section in the mobile CSS,
      // hiding Requests/Profile until the user opened a chat first.
      layout.classList.remove('list-open', 'chat-open', 'drawer-open');
      closePeopleDrawer();
    }
    window.setTimeout(()=>layout.classList.remove('section-switching'),260);
  }

  function closePeopleDrawer(){
    layout.classList.remove('drawer-open');
    $$('.people-drawer-toggle', body).forEach(button=>button.setAttribute('aria-expanded','false'));
  }

  function installPeopleDrawerButton(head){
    if(!head || head.querySelector('.people-drawer-toggle')) return;
    let backdrop=layout.querySelector('.people-drawer-backdrop');
    if(!backdrop){
      backdrop=document.createElement('button');
      backdrop.type='button';
      backdrop.className='people-drawer-backdrop';
      backdrop.setAttribute('aria-label','Закрыть список чатов');
      backdrop.addEventListener('click',closePeopleDrawer);
      layout.append(backdrop);
    }
    const toggle=document.createElement('button');
    toggle.type='button';
    toggle.className='secondary people-drawer-toggle';
    toggle.textContent='☰';
    toggle.title='Показать список чатов';
    toggle.setAttribute('aria-label','Показать список чатов');
    toggle.setAttribute('aria-expanded','false');
    toggle.addEventListener('click',()=>{
      const open=!layout.classList.contains('drawer-open');
      layout.classList.toggle('drawer-open',open);
      toggle.setAttribute('aria-expanded',String(open));
    });
    head.prepend(toggle);
  }

  function showChatList() {
    activeCallCleanup?.();activeCallCleanup=null;
    stop();
    peer = null;
    setTab('chats');
    layout.classList.remove('chat-open');
    layout.classList.add('list-open');
    closePeopleDrawer();
    chatPane.innerHTML = '<div class="people-chat-empty" aria-hidden="true"></div>';
    drawConversations();
    conversationPoll = setInterval(() => {
      if (!win.isConnected) { stop(); return; }
      drawConversations();
    }, 10000);
  }

  async function drawConversations() {
    try {
      const [data, favoritesStatus, roomData] = await Promise.all([
        api('/api/people/conversations'),
        api('/api/saved-messages/status'),
        api('/api/rooms').catch(() => ({rooms:[]}))
      ]);
      conversations.replaceChildren();
      const favoritesButton = document.createElement('button');
      const favoritesDeleted = Boolean(favoritesStatus.isDeleted);
      favoritesButton.className = `people-contact favorites-contact ${favoritesDeleted ? 'favorites-create-contact' : ''} ${peer === '__favorites__' ? 'selected' : ''}`;
      favoritesButton.type = 'button';
      const favoritesAvatar = document.createElement('span'); favoritesAvatar.className = 'people-avatar favorites-avatar'; favoritesAvatar.textContent = favoritesDeleted ? '＋' : '⭐';
      const favoritesCopy = document.createElement('span'); const favoritesTitle = document.createElement('b'); favoritesTitle.textContent = favoritesDeleted ? 'Создать «Избранное»' : 'Избранное';
      const favoritesPreview = document.createElement('small'); favoritesPreview.textContent = favoritesDeleted ? 'Личный чат удалён · нажми, чтобы создать снова' : (favoritesStatus.count ? `${favoritesStatus.count} сохранённых сообщений` : 'Личные заметки и сохранённые сообщения');
      favoritesCopy.append(favoritesTitle, favoritesPreview); favoritesButton.append(favoritesAvatar, favoritesCopy);
      favoritesButton.addEventListener('click', async () => {
        await openSavedMessages();
        if (favoritesDeleted) await drawConversations();
      });
      conversations.append(favoritesButton);
      for (const item of data.conversations) {
        // Self-gifts from older builds could create a broken conversation with the current account.
        if (String(item.username || '').toLowerCase() === String(currentUser?.username || '').toLowerCase()) continue;
        const button = document.createElement('button');
        button.className = `people-contact ${peer === item.username ? 'selected' : ''}`;
        button.type = 'button';
        const avatar = document.createElement('span');
        avatar.className = 'people-avatar';
        avatar.textContent = String(item.display_username||item.username)[0].toUpperCase();
        const copy = document.createElement('span');
        const title = document.createElement('b');
        title.textContent = item.display_username || item.username;
        if (item.is_admin) {
          const badge = document.createElement('span');
          badge.className = 'admin-badge-mini';
          badge.title = 'Администратор';
          badge.textContent = '♛';
          title.append(badge);
        }
        const preview = document.createElement('small');
        preview.textContent = `${item.last_is_gift ? '🎁 ' : ''}${item.last_message.slice(0, 48)}`;
        copy.append(title, preview);
        button.append(avatar, copy);
        button.addEventListener('click', () => openPeer(item.username));
        conversations.append(button);
      }
      const joinedRooms=(roomData.rooms||[]).filter(room=>room.joined);
      const roomSection=document.createElement('div');roomSection.className='people-room-list-section';
      const roomHead=document.createElement('div');roomHead.className='people-room-list-head';
      const roomTitle=document.createElement('strong');roomTitle.textContent='Группы и каналы';
      const browse=document.createElement('button');browse.type='button';browse.className='people-inline-action';browse.textContent='Найти';browse.addEventListener('click',openRooms);
      roomHead.append(roomTitle,browse);roomSection.append(roomHead);
      if(!joinedRooms.length){const empty=document.createElement('small');empty.className='muted people-room-empty';empty.textContent='Пока нет вступлений';roomSection.append(empty);}
      joinedRooms.forEach(room=>{
        const button=document.createElement('button');button.type='button';button.className='people-contact people-room-contact';
        const avatar=document.createElement('span');avatar.className='people-avatar';avatar.textContent=room.room_type==='channel'?'📢':'👥';
        const copy=document.createElement('span');const title=document.createElement('b');title.textContent=room.name;
        const preview=document.createElement('small');preview.textContent=`@${room.room_username||'room'} · ${room.members||0} участников`;copy.append(title,preview);button.append(avatar,copy);
        button.addEventListener('click',()=>openRoom(room.id,room.room_type));roomSection.append(button);
      });
      conversations.append(roomSection);
    } catch (error) {
      conversations.textContent = error.message;
    }
  }

  async function searchUsers() {
    const query = search.value.trim();
    results.replaceChildren();
    if (query.length < 2) return;
    try {
      const data = await api(`/api/people/search?q=${encodeURIComponent(query)}`);
      if (!data.users.length) {
        results.innerHTML = '<small class="muted">Никого не найдено.</small>';
        return;
      }
      data.users.forEach(user => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'people-result';
        button.textContent = user.display_username || user.username;
        if (user.is_admin) {
          const badge = document.createElement('span');
          badge.className = 'admin-badge-mini';
          badge.textContent = '♛';
          button.append(badge);
        }
        button.addEventListener('click', () => openPeer(user.username));
        results.append(button);
      });
    } catch (error) {
      results.textContent = error.message;
    }
  }

  function appendMessage(item, animate = false) {
    const list = $('.people-message-list', chatPane);
    if (!list) return null;
    const existing = list.querySelector(`[data-timeline-key="message:${item.id}"]`);
    if (existing) {
      const bubble = $('.people-bubble', existing);
      const mediaNodes = [...bubble.querySelectorAll('.chat-media-placeholder')];
      bubble.innerHTML = renderMarkdown(item.content || '');
      mediaNodes.forEach(node => bubble.append(node));
      if ((item.has_image || item.image_data) && !bubble.querySelector('.image-placeholder')) addLazyMedia(bubble, 'image', `/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/image`);
      if ((item.has_video || item.video_data) && !bubble.querySelector('.video-placeholder')) addLazyMedia(bubble, 'video', `/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/video`);
      if(item.has_audio && !bubble.querySelector('audio')){const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.className='people-voice-audio';audio.dataset.audioUrl=`/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/audio`;audio.addEventListener('play',async()=>{if(!audio.src){try{const d=await api(audio.dataset.audioUrl);audio.src=d.mediaData||d.mediaUrl||'';audio.play().catch(()=>{});}catch(e){showToast('Не удалось загрузить голосовое сообщение.','error');}}},{once:true});bubble.append(audio);}
      lastId = Math.max(lastId, Number(item.id) || 0);
      return existing;
    }
    const own = Number(item.sender_id) === Number(currentUser?.id) || item.sender === currentUser?.username;
    const row = document.createElement('div');
    row.className = `people-message ${own ? 'mine' : ''}${animate ? ' is-new-message' : ''}`;
    row.dataset.messageId = String(item.id);
    row.dataset.timelineKey = `message:${item.id}`;
    const bubble = document.createElement('div');
    bubble.className = 'people-bubble';
    bubble.innerHTML = renderMarkdown(item.content || '');
    if (item.has_image || item.image_data) addLazyMedia(bubble, 'image', `/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/image`);
    if (item.has_video || item.video_data) addLazyMedia(bubble, 'video', `/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/video`);
    if(item.has_audio){const audio=document.createElement('audio');audio.controls=true;audio.preload='none';audio.className='people-voice-audio';audio.dataset.audioUrl=`/api/people/messages/${encodeURIComponent(peer)}/${item.id}/media/audio`;audio.addEventListener('play',async()=>{if(!audio.src){try{const d=await api(audio.dataset.audioUrl);audio.src=d.mediaData||d.mediaUrl||'';audio.play().catch(()=>{});}catch(e){showToast('Не удалось загрузить голосовое сообщение.','error');}}},{once:true});bubble.append(audio);}
    const meta = document.createElement('small');
    meta.textContent = `${own ? 'Вы' : item.sender}${item.sender_is_admin ? ' ♛ АДМИН' : ''} · ${new Date(item.created_at.replace(' ', 'T') + 'Z').toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
    row.append(bubble, meta);
    const actions = document.createElement('div');
    actions.className = 'message-actions people-message-actions';
    const addAction = (action, label, title) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'message-action';
      button.dataset.action = action; button.title = title; button.textContent = label;
      actions.append(button);
    };
    addAction('copy', '⧉', 'Копировать сообщение');
    addAction('pin', '📌', 'Закрепить сообщение');
    if (own) { addAction('edit', 'Изменить', 'Изменить сообщение'); addAction('delete', 'Удалить', 'Удалить сообщение'); }
    row.append(actions);
    list.append(row);
    lastId = Math.max(lastId, Number(item.id) || 0);
    return row;
  }

  function appendPoll(poll) {
    const list=$('.people-message-list',chatPane); if(!list) return;
    const key=`poll:${poll.id}`; let row=list.querySelector(`[data-timeline-key="${key}"]`);
    if(!row){row=document.createElement('article');row.className='people-poll-card';row.dataset.timelineKey=key;row.dataset.pollId=String(poll.id);list.append(row);}
    const counts=Object.fromEntries((poll.counts||[]).map(x=>[Number(x.option_index),Number(x.count)]));
    const total=Object.values(counts).reduce((a,b)=>a+b,0);
    row.innerHTML=`<div class="people-poll-head"><span>▤ Опрос</span><small>@${escapeHTML(poll.creator||'')}</small></div><h3>${escapeHTML(poll.question)}</h3><div class="people-poll-options">${(poll.options||[]).map((option,i)=>`<button type="button" class="people-poll-option ${poll.my_vote!==null&&poll.my_vote!==undefined&&Number(poll.my_vote)===i?'selected':''}" data-poll-option="${i}"><span>${escapeHTML(option)}</span><b>${counts[i]||0}</b></button>`).join('')}</div><small class="people-poll-total">${total} ${total===1?'голос':total>1&&total<5?'голоса':'голосов'} · можно изменить ответ</small>`;
    row.querySelectorAll('[data-poll-option]').forEach(button=>button.addEventListener('click',async()=>{try{await api(`/api/people/polls/${encodeURIComponent(peer)}/${poll.id}/vote`,{method:'POST',body:JSON.stringify({optionIndex:Number(button.dataset.pollOption)})});await loadMessages(false);}catch(e){showToast(e.message,'error');}}));
  }

  function appendGift(gift) {
    const list = $('.people-message-list', chatPane);
    if (!list) return null;
    const key = `gift:${gift.id}`;
    const existing = list.querySelector(`[data-timeline-key="${key}"]`);
    if (existing) return existing;
    const own = Number(gift.sender_id) === Number(currentUser?.id);
    const catalog = {
      rose:['🌹','Роза'],star:['⭐','Звезда'],teddy:['🧸','Мишка'],crown:['👑','Корона'],tulip:['🌷','Тюльпан'],bouquet:['💐','Букет'],heart:['💝','Сердце'],cake:['🎂','Торт'],cupcake:['🧁','Кекс'],diamond:['💎','Алмаз'],rocket:['🚀','Ракета'],trophy:['🏆','Кубок'],crystal:['🔮','Кристалл'],duck:['🦆','Уточка'],dog:['🐶','Щенок'],cat:['🐱','Котик'],coffee:['☕','Кофе'],fire:['🔥','Огонь'],clover:['🍀','Клевер'],balloon:['🎈','Шарик'],moon:['🌙','Луна'],planet:['🪐','Планета'],ring:['💍','Кольцо'],gem:['🪷','Самоцвет'],pearl:['🦪','Жемчужина'],phoenix:['🪽','Феникс'],unicorn:['🦄','Единорог'],dragon:['🐉','Дракон'],coral:['🪸','Коралл'],lavender:['🪻','Лаванда'],owl:['🦉','Сова'],fox:['🦊','Лиса'],koala:['🐨','Коала'],whale:['🐳','Кит'],satellite:['🛰️','Спутник'],castle:['🏰','Замок'],treasure:['🧰','Сокровище'],cookie:['🍪','Печенье'],pizza:['🍕','Пицца'],icecream:['🍦','Мороженое'],watermelon:['🍉','Арбуз'],pumpkin:['🎃','Тыква'],snowflake:['❄️','Снежинка'],snowman:['⛄','Снеговик'],giftbox:['🎁','Коробка'],medal:['🏅','Медаль'],music:['🎵','Нота'],headphones:['🎧','Наушники'],gamepad:['🎮','Геймпад'],camera:['📷','Камера'],book:['📚','Книги'],key:['🗝️','Ключ'],sakura:['🌸','Сакура'],sunflower:['🌻','Подсолнух'],butterfly:['🦋','Бабочка'],bear:['🐻','Медведь'],panda:['🐼','Панда'],car:['🚗','Автомобиль'],plane:['✈️','Самолёт'],train:['🚄','Поезд'],api:['🔑','API-подарок']
    };
    const [icon, title] = catalog[gift.gift_type] || ['🎁', 'Подарок'];
    const row = document.createElement('article');
    row.className = `people-gift-message ${own ? 'mine' : ''}`;
    row.dataset.giftId = String(gift.id);
    row.dataset.timelineKey = key;
    const card = document.createElement('div');
    card.className = 'people-gift-card';
    decorateGift(card, gift.gift_type);
    const visual = document.createElement('div');
    visual.className = 'people-gift-icon';
    visual.textContent = icon;
    const info = document.createElement('div');
    info.className = 'people-gift-info';
    const heading = document.createElement('b');
    heading.textContent = own ? `Ты отправил(а): ${title}` : `Тебе отправили: ${title}`;
    const caption = document.createElement('p');
    caption.textContent = gift.caption || 'Без подписи';
    const details = document.createElement('small');
    const sender = own ? 'Вы' : gift.sender_display;
    details.textContent = `${sender} · ${new Date(gift.created_at.replace(' ', 'T') + 'Z').toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}${gift.api_attached ? ' · API-подарок' : ''}${!own && gift.api_provider ? ' · '+(providers[gift.api_provider]?.name||gift.api_provider) : ''}${!own && gift.api_model ? ' · '+gift.api_model : ''}`;
    info.append(heading, caption, details);
    card.append(visual, info);
    row.append(card);
    if (!own && gift.api_provider) {
      const add = document.createElement('button');
      add.type = 'button'; add.className = 'primary people-gift-add-api';
      add.textContent = 'Добавить API';
      add.addEventListener('click', async () => {
        if (keyStatus[gift.api_provider] && !await confirmDialog({
          title: 'Заменить API?',
          message: `У тебя уже сохранён ключ ${gift.api_provider}. Подаренный ключ заменит его. Продолжить?`,
          confirmText: 'Заменить', danger: true
        })) return;
        try {
          const result = await api(`/api/gifts/${gift.id}/add-api`, { method: 'POST', body: JSON.stringify({}) });
          await refreshKeys();
          add.remove();
          showToast(`API ${result.provider} добавлен в настройки.`, 'success');
        } catch (error) { showToast(error.message, 'error'); }
      });
      row.append(add);
    }
    if (!own) {
      const hide = document.createElement('button');
      hide.type = 'button'; hide.className = 'message-action people-gift-hide';
      hide.title = 'Скрыть подарок'; hide.textContent = 'Скрыть';
      hide.addEventListener('click', async () => {
        try {
          await api(`/api/gifts/${gift.id}/hide`, { method: 'POST', body: JSON.stringify({}) });
          row.remove();
          showToast('Подарок скрыт.', 'success');
        } catch (error) { showToast(error.message, 'error'); }
      });
      row.append(hide);
    }
    list.append(row);
    return row;
  }

  let loadingMessages = false;
  async function loadMessages(initial = false) {
    if (!peer || peer === '__favorites__' || peer.toLowerCase() === String(currentUser?.username || '').toLowerCase() || loadingMessages) return;
    const requestedPeer = peer;
    loadingMessages = true;
    try {
      const data = await api(`/api/people/messages/${encodeURIComponent(requestedPeer)}?after=0`);
      const streakLabel=$('.people-streak-label',chatPane);if(streakLabel&&data.streak){streakLabel.textContent=data.streak.days>=3?`🔥 Серия ${data.streak.days} дн.`:data.streak.days>0?`🔥 ${data.streak.days}/3 дня до серии`:'Серия появится после 3 дней общения';streakLabel.title=`Лучшая серия: ${data.streak.best||0} дней`;const restore=$('.people-streak-restore',chatPane);restore?.classList.toggle('hidden',!data.streak.canRestore);if(restore)restore.textContent=`Восстановить · ${data.streak.restoreCost||10} 🪙`;if(restore&&!restore.dataset.bound){restore.dataset.bound='1';restore.addEventListener('click',async()=>{try{const result=await api(`/api/people/streak/${encodeURIComponent(peer)}/restore`,{method:'POST',body:JSON.stringify({})});showToast(`Серия восстановлена за ${result.cost} монет!`,'success');await loadMessages(false);}catch(e){showToast(e.message,'error');}});}}
      if (peer !== requestedPeer) return;
      const list = $('.people-message-list', chatPane);
      if (!list) return;
      const oldCount = list.children.length;
      if (initial) { list.replaceChildren(); lastId = 0; }
      const timeline = [
        ...(data.messages || []).map(item => ({ ...item, timelineType: 'message' })),
        ...(data.gifts || []).map(item => ({ ...item, timelineType: 'gift' })),
        ...(data.polls || []).map(item => ({ ...item, timelineType: 'poll' }))
      ];
      const parseTime = item => Date.parse(String(item.created_at).replace(' ', 'T') + 'Z') || 0;
      timeline.sort((a, b) => parseTime(a) - parseTime(b) || (a.timelineType === 'gift' ? 1 : -1));
      const received = new Set();
      for (const item of timeline) {
        const key = `${item.timelineType}:${item.id}`;
        received.add(key);
        if (item.timelineType === 'gift') appendGift(item);
        else if (item.timelineType === 'poll') appendPoll(item);
        else appendMessage(item, !initial && !list.querySelector(`[data-timeline-key="message:${item.id}"]`));
      }
      for (const row of [...list.querySelectorAll('[data-timeline-key]')]) {
        if (!received.has(row.dataset.timelineKey)) row.remove();
      }
      if (initial || list.children.length > oldCount) list.scrollTop = list.scrollHeight;
    } catch (error) {
      const status = $('.people-chat-status', chatPane);
      if (status) status.textContent = error.message;
    } finally { loadingMessages = false; }
  }

  const giftCatalog=[['rose','🌹','Роза',10],['star','⭐','Звезда',15],['teddy','🧸','Мишка',80],['crown','👑','Корона',350],['tulip','🌷','Тюльпан',12],['bouquet','💐','Букет',90],['heart','💝','Сердце',45],['cake','🎂','Торт',55],['cupcake','🧁','Кекс',30],['diamond','💎','Алмаз',500],['rocket','🚀','Ракета',180],['trophy','🏆','Кубок',250],['crystal','🔮','Кристалл',420],['duck','🦆','Утка',1000000],['dog','🐶','Щенок',120],['cat','🐱','Котик',100],['coffee','☕','Кофе',8],['fire','🔥','Огонь',35],['clover','🍀','Клевер',22],['balloon','🎈','Шарик',18],['moon','🌙','Луна',650],['planet','🪐','Планета',900],['ring','💍','Кольцо',1200],['gem','🪷','Самоцвет',750],['pearl','🦪','Жемчужина',300],['phoenix','🪽','Феникс',2500],['unicorn','🦄','Единорог',1800],['dragon','🐉','Дракон',5000],['coral','🪸','Коралл',140],['lavender','🪻','Лаванда',65],['owl','🦉','Сова',220],['fox','🦊','Лиса',160],['koala','🐨','Коала',280],['whale','🐳','Кит',600],['satellite','🛰️','Спутник',1500],['castle','🏰','Замок',3200],['treasure','🧰','Сокровище',7500],['cookie','🍪','Печенье',25],['pizza','🍕','Пицца',75],['icecream','🍦','Мороженое',40],['watermelon','🍉','Арбуз',55],['pumpkin','🎃','Тыква',85],['snowflake','❄️','Снежинка',35],['snowman','⛄','Снеговик',130],['giftbox','🎁','Коробка',200],['medal','🏅','Медаль',280],['music','🎵','Нота',45],['headphones','🎧','Наушники',420],['gamepad','🎮','Геймпад',650],['camera','📷','Камера',480],['book','📚','Книги',160],['key','🗝️','Ключ',300],['sakura','🌸','Сакура',90],['sunflower','🌻','Подсолнух',70],['butterfly','🦋','Бабочка',110],['bear','🐻','Медведь',450],['panda','🐼','Панда',390],['car','🚗','Автомобиль',1200],['plane','✈️','Самолёт',1500],['train','🚄','Поезд',1000]];
  const giftPrices = Object.fromEntries(giftCatalog.map(([id,icon,name,price]) => [id, price]));
  function decorateGift(element, type) {
    element.dataset.giftType = type;
    if ((giftPrices[type] || 0) > 100) element.classList.add('gift-premium');
  }
  function openGiftPicker(targetUsername = peer) {
    if (!targetUsername) return;
    let recipientUsername = targetUsername;
    document.querySelector('.gift-picker-backdrop')?.remove();
    const availableProviders = Object.keys(providers).filter(id => keyStatus[id]);
    const providerOptions = availableProviders.map(id => `<option value="${id}">${escapeHTML(providers[id].name)}</option>`).join('');
    const backdrop = document.createElement('div');
    backdrop.className = 'gift-picker-backdrop';
    backdrop.innerHTML = `
      <section class="gift-picker" role="dialog" aria-modal="true" aria-labelledby="giftPickerTitle">
        <div class="gift-picker-head"><div><h3 id="giftPickerTitle">Отправить подарок</h3><p class="gift-picker-recipient">Получатель: @${escapeHTML(recipientUsername)}</p></div><button class="gift-picker-close" type="button" aria-label="Закрыть">×</button></div>
        <div class="gift-recipient-switch" role="group" aria-label="Получатель подарка">
          <button type="button" data-gift-recipient="peer" class="${recipientUsername !== currentUser?.username && peer ? 'active' : ''}" ${peer ? '' : 'disabled'}>Собеседнику</button>
          <button type="button" data-gift-recipient="self" class="${recipientUsername === currentUser?.username ? 'active' : ''}">🎁 Себе</button>
        </div>
        <div class="gift-picker-grid">
          ${giftCatalog.map(([id,icon,name,price])=>`<button type="button" class="gift-choice ${price > 100 ? 'gift-premium' : ''}" data-gift-type="${id}"><span>${icon}</span><b>${name}</b><small>${price.toLocaleString('ru-RU')} монет</small></button>`).join('')}
          <button type="button" class="gift-choice gift-choice-api" data-gift-type="api"><span>🔑</span><b>API-подарок</b><small>Бесплатно</small></button>
        </div>
        <label class="gift-caption-label">Подпись к подарку<input class="gift-caption-input" maxlength="180" placeholder="Напиши что-нибудь приятное…"></label>
        <label class="gift-check-row"><input class="gift-anonymous-input" type="checkbox"> Отправить анонимно</label>
        <label class="gift-check-row gift-attach-row"><input class="gift-attach-input" type="checkbox" ${availableProviders.length ? '' : 'disabled'}> Прикрепить API бесплатно</label>
        <label class="gift-provider-label ${availableProviders.length ? '' : 'hidden'}">Какой API отправить<select class="gift-provider-select">${providerOptions || '<option value="">Нет сохранённых API</option>'}</select></label><label class="gift-provider-label gift-model-label hidden">Модель (необязательно)<input class="gift-model-input" maxlength="120" placeholder="Например, gpt-4o-mini"></label><label class="gift-provider-label gift-models-label hidden">Список моделей (необязательно)<input class="gift-models-input" maxlength="500" placeholder="model-a, model-b, model-c"></label>
        <p class="gift-security-note">Получатель сможет использовать переданный ключ. Запросы будут расходовать твой лимит или средства у провайдера.</p>
        <div class="gift-picker-footer"><span class="gift-picker-cost">Выбери подарок</span><button class="primary gift-send-button" type="button" disabled>Отправить</button></div>
      </section>`;
    document.body.append(backdrop);
    const close = () => backdrop.remove();
    $('.gift-picker-close', backdrop).addEventListener('click', close);
    backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
    let selected = null;
    const choiceButtons = $$('.gift-choice', backdrop);
    const attach = $('.gift-attach-input', backdrop);
    const providerLabel = $('.gift-provider-label', backdrop);
    const cost = $('.gift-picker-cost', backdrop);
    const send = $('.gift-send-button', backdrop);
    const recipientLabelText = $('.gift-picker-recipient', backdrop);
    $$('[data-gift-recipient]', backdrop).forEach(button => button.addEventListener('click', () => {
      if (button.disabled) return;
      recipientUsername = button.dataset.giftRecipient === 'self' ? currentUser.username : peer;
      $$('[data-gift-recipient]', backdrop).forEach(item => item.classList.toggle('active', item === button));
      recipientLabelText.textContent = `Получатель: @${recipientUsername}`;
    }));
    const update = () => {
      const requiresApi = selected === 'api';
      if (requiresApi) attach.checked = true;
      attach.disabled = !availableProviders.length || requiresApi;
      providerLabel.classList.toggle('hidden', !availableProviders.length || (!requiresApi && !attach.checked));
      $('.gift-model-label',backdrop).classList.toggle('hidden', !availableProviders.length || (!requiresApi && !attach.checked));
      $('.gift-models-label',backdrop).classList.toggle('hidden', !availableProviders.length || (!requiresApi && !attach.checked));
      if (!availableProviders.length && attach.checked) attach.checked = false;
      send.disabled = !selected || ((requiresApi || attach.checked) && !availableProviders.length);
      const picked=giftCatalog.find(x=>x[0]===selected); cost.textContent = !selected ? 'Выбери подарок' : selected === 'api' ? 'Бесплатно' : `${picked?.[3]?.toLocaleString('ru-RU')||0} монет`;
    };
    choiceButtons.forEach(button => button.addEventListener('click', () => {
      selected = button.dataset.giftType;
      choiceButtons.forEach(item => item.classList.toggle('selected', item === button));
      update();
    }));
    attach.addEventListener('change', update);
    update();
    send.addEventListener('click', async () => {
      if (!selected) return;
      const attachApi = selected === 'api' || attach.checked;
      const payload = {
        username: recipientUsername, type: selected,
        caption: $('.gift-caption-input', backdrop).value.trim(),
        anonymous: $('.gift-anonymous-input', backdrop).checked
      };
      if (attachApi) {
        const provider = $('.gift-provider-select', backdrop).value;
        if (!provider || !keyStatus[provider]) { showToast('Сначала сохрани API-ключ в настройках.', 'warning'); return; }
        payload.api = { provider, model: $('.gift-model-input',backdrop).value.trim() || undefined, models: $('.gift-models-input',backdrop).value.split(',').map(x=>x.trim()).filter(Boolean) }; 
      }
      send.disabled = true;
      send.textContent = 'Отправляем…';
      try {
        await api('/api/gifts/send', { method: 'POST', body: JSON.stringify(payload) });
        close();
        if (recipientUsername === currentUser?.username) await openGifts();
        else await loadMessages(false);
        await drawConversations();
        showToast(recipientUsername === currentUser?.username ? 'Подарок отправлен тебе!' : 'Подарок отправлен!', 'success');
      } catch (error) {
        send.disabled = false;
        send.textContent = 'Отправить';
        showToast(error.message, 'error');
      }
    });
  }

  async function openPeer(username) {
    activeCallCleanup?.();activeCallCleanup=null;
    if (String(username || '').toLowerCase() === String(currentUser?.username || '').toLowerCase()) {
      return openSavedMessages();
    }
    peer = username;
    stop();
    lastId = 0;
    setTab('chats');
    layout.classList.remove('list-open');
    layout.classList.add('chat-open');
    closePeopleDrawer();
    let peerProfile=null; try { peerProfile=(await api(`/api/profile/${encodeURIComponent(username)}`)).profile; } catch {}
    const peerName=peerProfile?.displayName || username;
    chatPane.innerHTML = `
      <div class="people-chat-head">
        <button class="secondary people-back-chats" type="button" aria-label="Назад к чатам">←</button>
        ${peerProfile?.avatar ? `<img class="people-avatar large" src="${peerProfile.avatar}" alt="">` : `<span class="people-avatar large">${escapeHTML(peerName[0].toUpperCase())}</span>`}
        <div><b>${escapeHTML(peerName)}${username.toLowerCase() === 'carplk' ? '<span class="admin-badge-mini" title="Администратор">♛</span>' : ''}</b><small>@${escapeHTML(peerProfile?.publicUsername||username)} · <span class="people-streak-label">Серия появится после 3 дней общения</span></small></div>
        <button class="secondary people-call-audio" type="button" title="Аудиозвонок">📞</button><button class="secondary people-call-video" type="button" title="Видеозвонок">📹</button>
        <button class="secondary people-profile-peer" type="button">Профиль</button><button class="secondary people-streak-restore hidden" type="button">Восстановить серию</button>
      </div>
      <div class="people-pinned-banner hidden" role="status"></div>
      <div class="people-message-list"></div>
      <div class="people-chat-status">Сообщения обновляются автоматически.</div>
      <div class="chat-image-preview hidden"><img alt="Предпросмотр вложения"><video class="chat-video-preview hidden" controls muted playsinline></video><button type="button" class="chat-image-remove" aria-label="Убрать изображение">×</button></div>
      <form class="people-composer"><textarea maxlength="4000" placeholder="Сообщение… (Enter — отправить)"></textarea><label class="chat-image-attach" title="Прикрепить изображение">▧<input class="people-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button class="secondary people-record-voice" type="button" title="Записать голосовое сообщение">🎙</button><label class="chat-image-attach" title="Прикрепить видео (до 5 минут, 720p/60 FPS, до 500 МБ)">▶<input class="people-video-input" type="file" accept="video/*" hidden></label><button class="secondary people-send-gift" type="button" title="Отправить подарок">🎁</button><button class="secondary people-create-poll" type="button" title="Создать опрос">▤</button><button class="primary" type="submit">Отправить</button></form>`;
    installPeopleDrawerButton($('.people-chat-head',chatPane));
    $('.people-back-chats', chatPane).addEventListener('click', showChatList);
    $('.people-profile-peer', chatPane).addEventListener('click', async () => {
      try {
        const data = await api(`/api/profile/${encodeURIComponent(username)}`);
        const profile = data.profile;
        const panel = document.createElement('section');
        panel.className = 'public-profile-panel';
        panel.innerHTML = `
          <button class="secondary public-profile-back" type="button">← Назад к чату</button>
          <div class="profile-card">
            <div class="profile-avatar-wrap">${profile.avatar ? `<img class="profile-avatar-img" src="${profile.avatar}" alt="Аватар">` : `<span class="profile-avatar-fallback">${escapeHTML(profile.username[0].toUpperCase())}</span>`}</div>
            <div><b>${escapeHTML(profile.displayName||profile.username)} ${profile.isAdmin ? '<span class="admin-badge-mini">♛ АДМИН</span>' : ''}</b><small>@${escapeHTML(profile.publicUsername||profile.username)} · публичный профиль</small>
              <p>${profile.balance !== undefined && profile.balance !== null ? `Баланс: ${profile.balance} 🪙` : 'Баланс скрыт'}</p>
              <p>${(profile.badges || []).map(b => `${escapeHTML(b.icon)} ${escapeHTML(b.title)}`).join(' · ')}</p>
            </div>
          </div><section class="profile-gifts"><h3>Подарки в профиле</h3><div class="profile-gift-list">${(profile.gifts||[]).map(g=>{const c={rose:['🌹','Роза'],star:['⭐','Звезда'],teddy:['🧸','Мишка'],crown:['👑','Корона'],tulip:['🌷','Тюльпан'],bouquet:['💐','Букет'],heart:['💝','Сердце'],cake:['🎂','Торт'],cupcake:['🧁','Кекс'],diamond:['💎','Алмаз'],rocket:['🚀','Ракета'],trophy:['🏆','Кубок'],crystal:['🔮','Кристалл'],duck:['🦆','Уточка'],dog:['🐶','Щенок'],cat:['🐱','Котик'],coffee:['☕','Кофе'],fire:['🔥','Огонь'],clover:['🍀','Клевер'],balloon:['🎈','Шарик'],moon:['🌙','Луна'],planet:['🪐','Планета'],ring:['💍','Кольцо'],gem:['🪷','Самоцвет'],pearl:['🦪','Жемчужина'],phoenix:['🪽','Феникс'],unicorn:['🦄','Единорог'],dragon:['🐉','Дракон'],coral:['🪸','Коралл'],lavender:['🪻','Лаванда'],owl:['🦉','Сова'],fox:['🦊','Лиса'],koala:['🐨','Коала'],whale:['🐳','Кит'],satellite:['🛰️','Спутник'],castle:['🏰','Замок'],treasure:['🧰','Сокровище'],cookie:['🍪','Печенье'],pizza:['🍕','Пицца'],icecream:['🍦','Мороженое'],watermelon:['🍉','Арбуз'],pumpkin:['🎃','Тыква'],snowflake:['❄️','Снежинка'],snowman:['⛄','Снеговик'],giftbox:['🎁','Коробка'],medal:['🏅','Медаль'],music:['🎵','Нота'],headphones:['🎧','Наушники'],gamepad:['🎮','Геймпад'],camera:['📷','Камера'],book:['📚','Книги'],key:['🗝️','Ключ'],sakura:['🌸','Сакура'],sunflower:['🌻','Подсолнух'],butterfly:['🦋','Бабочка'],bear:['🐻','Медведь'],panda:['🐼','Панда'],car:['🚗','Автомобиль'],plane:['✈️','Самолёт'],train:['🚄','Поезд'],api:['🎁','Подарок']};const x=c[g.gift_type]||['🎁','Подарок'];return `<div class="profile-gift-item ${((giftPrices[g.gift_type]||0)>100)?'gift-premium':''}" data-gift-type="${escapeHTML(g.gift_type)}"><span>${x[0]}</span><div><b>${x[1]}</b><small>${escapeHTML(g.sender)}${g.caption?' · '+escapeHTML(g.caption):''}</small></div></div>`;}).join('')||'<p class="muted">Пока подарков нет.</p>'}</div><p class="muted">Сведения об API-подключении доступны только получателю.</p></section>`;
        chatPane.replaceChildren(panel);
        $('.public-profile-back', panel).addEventListener('click', () => openPeer(username));
      } catch (error) { showToast(error.message, 'error'); }
    });


    // WebRTC peer calls use the site's authenticated signalling API; media stays peer-to-peer.
    let rtc=null,localStream=null,callPoll=null,lastCallSignal=0,pendingOffer=null,callMode='audio',pendingIce=[];
    const callOverlay=document.createElement('div');callOverlay.className='people-call-overlay hidden';callOverlay.innerHTML='<div class="people-call-card"><div class="people-call-title">Звонок</div><p class="people-call-status">Подключение…</p><video class="people-call-remote-video" autoplay playsinline></video><audio class="people-call-remote-audio" autoplay></audio><div class="people-call-actions"><button class="primary people-call-accept hidden" type="button">Принять</button><button class="secondary people-call-reject hidden" type="button">Отклонить</button><button class="secondary people-call-end" type="button">Завершить</button></div></div>';
    document.body.append(callOverlay);
    const callStatus=$('.people-call-status',callOverlay),remoteVideo=$('.people-call-remote-video',callOverlay),remoteAudio=$('.people-call-remote-audio',callOverlay);
    async function sendCallSignal(type,payload={}){await api(`/api/people/calls/${encodeURIComponent(peer)}/signals`,{method:'POST',body:JSON.stringify({type,payload})});}
    function showCall(status){callOverlay.classList.remove('hidden');callStatus.textContent=status;}
    async function ensureRtc(mode){if(rtc)return rtc;callMode=mode;rtc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});rtc.onicecandidate=e=>{if(e.candidate)sendCallSignal('candidate',e.candidate.toJSON()).catch(()=>{});};rtc.ontrack=e=>{const stream=e.streams[0];if(mode==='video'){remoteVideo.srcObject=stream;remoteVideo.classList.add('active');}else{remoteAudio.srcObject=stream;}};rtc.onconnectionstatechange=()=>{if(rtc&&['connected','failed','disconnected'].includes(rtc.connectionState))callStatus.textContent=rtc.connectionState==='connected'?'На связи':`Соединение: ${rtc.connectionState}`;};localStream=await navigator.mediaDevices.getUserMedia({audio:true,video:mode==='video'});localStream.getTracks().forEach(t=>rtc.addTrack(t,localStream));return rtc;}
    async function startCall(mode){try{showCall('Запрашиваю доступ к микрофону…');const pc=await ensureRtc(mode);const offer=await pc.createOffer();await pc.setLocalDescription(offer);await sendCallSignal('offer',{sdp:offer.sdp,mode});callStatus.textContent='Вызываю собеседника…';}catch(error){endCall(false);showToast('Не удалось начать звонок: '+error.message,'error');}}
    async function acceptIncoming(){try{const pc=await ensureRtc(pendingOffer?.mode||'audio');await pc.setRemoteDescription({type:'offer',sdp:pendingOffer.sdp});for(const candidate of pendingIce.splice(0)){try{await pc.addIceCandidate(candidate);}catch{}}const answer=await pc.createAnswer();await pc.setLocalDescription(answer);await sendCallSignal('answer',{sdp:answer.sdp});$('.people-call-accept',callOverlay).classList.add('hidden');$('.people-call-reject',callOverlay).classList.add('hidden');callStatus.textContent='Подключение…';pendingOffer=null;}catch(error){showToast('Не удалось принять звонок: '+error.message,'error');endCall(true);}}
    async function endCall(notify=true){if(notify&&peer)sendCallSignal('hangup',{}).catch(()=>{});rtc?.close();rtc=null;localStream?.getTracks().forEach(t=>t.stop());localStream=null;remoteVideo.srcObject=null;remoteAudio.srcObject=null;remoteVideo.classList.remove('active');pendingOffer=null;callOverlay.classList.add('hidden');}
    $('.people-call-audio',chatPane).addEventListener('click',()=>startCall('audio'));$('.people-call-video',chatPane).addEventListener('click',()=>startCall('video'));$('.people-call-end',callOverlay).addEventListener('click',()=>endCall(true));$('.people-call-accept',callOverlay).addEventListener('click',acceptIncoming);$('.people-call-reject',callOverlay).addEventListener('click',()=>{sendCallSignal('reject',{}).catch(()=>{});endCall(false);});
    async function pollCallSignals(){if(!peer||!chatPane.isConnected)return;try{const d=await api(`/api/people/calls/${encodeURIComponent(peer)}/signals?after=${lastCallSignal}`);for(const sig of d.signals||[]){lastCallSignal=Math.max(lastCallSignal,Number(sig.id)||0);if(sig.type==='offer'&&!rtc){pendingOffer=sig.payload;showCall(`Входящий ${sig.payload.mode==='video'?'видеозвонок':'аудиозвонок'} от @${username}`);$('.people-call-accept',callOverlay).classList.remove('hidden');$('.people-call-reject',callOverlay).classList.remove('hidden');}else if(sig.type==='answer'&&rtc){await rtc.setRemoteDescription({type:'answer',sdp:sig.payload.sdp});for(const candidate of pendingIce.splice(0)){try{await rtc.addIceCandidate(candidate);}catch{}}callStatus.textContent='Соединяем…';}else if(sig.type==='candidate'){if(rtc&&rtc.remoteDescription){try{await rtc.addIceCandidate(sig.payload);}catch{}}else pendingIce.push(sig.payload);}else if(sig.type==='hangup'||sig.type==='reject'){endCall(false);showToast(sig.type==='reject'?'Собеседник отклонил звонок.':'Звонок завершён.','info');}}}catch{/* No active call or temporary network issue. */}}
    callPoll=setInterval(pollCallSignals,1000);
    activeCallCleanup=()=>{endCall(false);callOverlay.remove();if(callPoll)clearInterval(callPoll);document.querySelector('.gift-picker-backdrop')?.remove();if(voiceRecorder&&voiceBusy){voiceRecorder.onstop=null;voiceRecorder.stop();voiceStream?.getTracks().forEach(t=>t.stop());voiceStream=null;voiceBusy=false;voiceChunks=[];}};

    await loadMessages(true);
    const list = $('.people-message-list', chatPane);
    list.addEventListener('click', async event => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      const row = button.closest('.people-message');
      const id = row?.dataset.messageId;
      const bubble = $('.people-bubble', row);
      const action = button.dataset.action;
      if (action === 'copy') return copyMessageText(bubble.textContent);
      if (action === 'pin') { try { await api(`/api/people/pins/${encodeURIComponent(peer)}/${id}`,{method:'POST',body:JSON.stringify({})}); const d=await api(`/api/people/pins/${encodeURIComponent(peer)}`); renderPinned(d.pin); showToast('Сообщение закреплено.','success'); } catch(e){showToast(e.message,'error');} return; }
      if (!id || !row.classList.contains('mine')) return;
      if (action === 'edit') {
        const next = await inputDialog({ title: 'Изменить сообщение', message: 'Отредактируй текст и сохрани изменения.', label: 'Текст сообщения', value: bubble.textContent, maxLength: 4000, confirmText: 'Сохранить' });
        if (next === null || !next.trim() || next.trim() === bubble.textContent) return;
        try {
          const data = await api(`/api/people/messages/${encodeURIComponent(peer)}/${id}`, { method: 'PATCH', body: JSON.stringify({ content: next.trim() }) });
          bubble.innerHTML = renderMarkdown(data.message.content);
          showToast('Сообщение изменено.', 'success');
          await drawConversations();
        } catch (error) { showToast(error.message, 'error'); }
      } else if (action === 'delete') {
        const accepted = await confirmDialog({ title: 'Удалить сообщение?', message: 'Сообщение будет удалено у обоих участников переписки.', confirmText: 'Удалить' });
        if (!accepted) return;
        try {
          await api(`/api/people/messages/${encodeURIComponent(peer)}/${id}`, { method: 'DELETE' });
          row.classList.add('is-deleting');
          await new Promise(resolve=>setTimeout(resolve,190));
          row.remove();
          showToast('Сообщение удалено.', 'success');
          await drawConversations();
        } catch (error) { showToast(error.message, 'error'); }
      }
    });

    function renderPinned(pin){const banner=$('.people-pinned-banner',chatPane);if(!banner)return;banner.classList.toggle('hidden',!pin);banner.replaceChildren();if(!pin)return;const label=document.createElement('span');label.textContent=`📌 Закреплено: ${pin.content||'Вложение'} · ${pin.sender}`;const jump=document.createElement('button');jump.type='button';jump.textContent='К сообщению';jump.addEventListener('click',()=>{$(`[data-timeline-key="message:${pin.id}"]`,$('.people-message-list',chatPane))?.scrollIntoView({behavior:'smooth',block:'center'});});const unpin=document.createElement('button');unpin.type='button';unpin.textContent='×';unpin.title='Открепить';unpin.addEventListener('click',async()=>{try{await api(`/api/people/pins/${encodeURIComponent(peer)}`,{method:'DELETE'});renderPinned(null);}catch(e){showToast(e.message,'error');}});banner.append(label,jump,unpin);}
    const pinData=await api(`/api/people/pins/${encodeURIComponent(username)}`).catch(()=>({pin:null}));renderPinned(pinData.pin);
    $('.people-create-poll',chatPane).addEventListener('click',async()=>{const question=await inputDialog({title:'Новый опрос',message:'Введи вопрос опроса.',label:'Вопрос',value:'',maxLength:180,confirmText:'Далее'});if(question===null||!question.trim())return;const raw=await inputDialog({title:'Варианты ответа',message:'Каждый вариант — с новой строки. Нужно минимум два.',label:'Варианты',value:'Да\nНет',maxLength:500,confirmText:'Создать'});if(raw===null)return;const options=raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);try{await api(`/api/people/polls/${encodeURIComponent(peer)}`,{method:'POST',body:JSON.stringify({question:question.trim(),options})});await loadMessages(false);showToast('Опрос отправлен.','success');}catch(e){showToast(e.message,'error');}});
    $('.people-send-gift', chatPane).addEventListener('click', () => openGiftPicker());
    const form = $('.people-composer', chatPane);
    const field = $('textarea', form);
    const imageInput = $('.people-image-input', form);
    const videoInput = $('.people-video-input', form);
    const voiceButton=$('.people-record-voice',form);let voiceRecorder=null,voiceChunks=[],voiceStream=null,voiceBusy=false;
    async function sendVoiceMessage(audioData){const destination=peer;if(!destination)return;voiceButton.disabled=true;voiceButton.textContent='…';showToast('Загружаю голосовое на сервер…','info');try{const result=await api(`/api/people/messages/${encodeURIComponent(destination)}`,{method:'POST',body:JSON.stringify({content:'',audioData,clientId:crypto.randomUUID()})});if(!result.message&&!result.requestPending)throw new Error('Сервер не подтвердил сохранение голосового.');if(result.message&&peer===destination){appendMessage(result.message,true);lastId=Math.max(lastId,Number(result.message.id)||0);const list=$('.people-message-list',chatPane);list.scrollTop=list.scrollHeight;}await drawConversations();showToast(result.requestPending?'Запрос с голосовым отправлен на сервер.':'Голосовое сохранено на сервере и отправлено.','success');}catch(error){showToast('Голосовое не отправлено: '+error.message,'error');}finally{voiceButton.disabled=false;voiceButton.textContent='🎙';}}
    voiceButton.addEventListener('click',async()=>{if(voiceBusy){voiceRecorder?.stop();return;}if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)return showToast('Запись голоса не поддерживается этим браузером.','warning');try{voiceStream=await navigator.mediaDevices.getUserMedia({audio:true});const preferred=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(t=>MediaRecorder.isTypeSupported(t));voiceRecorder=new MediaRecorder(voiceStream,preferred?{mimeType:preferred}:undefined);voiceChunks=[];voiceRecorder.ondataavailable=e=>{if(e.data?.size)voiceChunks.push(e.data);};voiceRecorder.onstop=async()=>{voiceStream?.getTracks().forEach(t=>t.stop());voiceStream=null;voiceBusy=false;voiceButton.textContent='🎙';voiceButton.classList.remove('recording');const blob=new Blob(voiceChunks,{type:voiceRecorder.mimeType||'audio/webm'});if(blob.size>1_100_000){showToast('Запись слишком длинная. Максимум около 1 МБ.', 'warning');return;}const reader=new FileReader();reader.onload=()=>sendVoiceMessage(String(reader.result).replace(/^(data:audio\/(?:webm|ogg|mp4));codecs=[^;]+;base64,/, '$1;base64,'));reader.readAsDataURL(blob);};voiceRecorder.start();voiceBusy=true;voiceButton.textContent='■';voiceButton.classList.add('recording');showToast('Идёт запись. Нажми ■, чтобы отправить.','info');setTimeout(()=>{if(voiceBusy)voiceRecorder?.stop();},60000);}catch(error){voiceStream?.getTracks().forEach(t=>t.stop());voiceStream=null;showToast('Не удалось включить микрофон: '+error.message,'error');}});
    const videoPreview = $('.chat-video-preview', chatPane);
    const imagePreview = $('.chat-image-preview', chatPane);
    let selectedImageData = null, selectedVideoData = null, selectedVideoRef = null, selectedVideoPreviewUrl = null;
    const clearSelectedImage = () => {
      selectedImageData = null; selectedVideoData = null; selectedVideoRef = null; if(selectedVideoPreviewUrl)URL.revokeObjectURL(selectedVideoPreviewUrl); selectedVideoPreviewUrl = null; imageInput.value = ''; videoInput.value = ''; videoPreview.pause(); videoPreview.removeAttribute('src'); videoPreview.classList.add('hidden');
      imagePreview.classList.add('hidden');
      $('img', imagePreview).removeAttribute('src');
    };
    imageInput.addEventListener('change', async () => {
      const file = imageInput.files?.[0]; if (!file) return;
      const attachButton = $('.chat-image-attach', form); attachButton.classList.add('loading'); setMediaProgress(form, 'Сжимаю фото…', null);
      try {
        selectedImageData = await prepareChatImage(file);
        $('img', imagePreview).src = selectedImageData;
        imagePreview.classList.remove('hidden'); setMediaProgress(form, 'Фото готово', 100);
      } catch (error) { clearSelectedImage(); showToast(error.message, 'warning'); }
      finally { attachButton.classList.remove('loading'); setTimeout(()=>hideMediaProgress(form),900); }
    });
    videoInput.addEventListener('change', async () => { const file=videoInput.files?.[0]; if(!file)return; selectedVideoRef=null; if(selectedVideoPreviewUrl)URL.revokeObjectURL(selectedVideoPreviewUrl); selectedVideoPreviewUrl=null; const attachButton=videoInput.closest('.chat-image-attach'); attachButton.classList.add('loading'); setMediaProgress(form,'Сжимаю видео…',null); try { selectedVideoData=await prepareChatVideo(file,p=>setMediaProgress(form,'Сжимаю видео…',p)); selectedVideoPreviewUrl=URL.createObjectURL(selectedVideoData); videoPreview.src=selectedVideoPreviewUrl; videoPreview.classList.remove('hidden'); imagePreview.classList.remove('hidden'); } catch(error) { clearSelectedImage(); showToast(error.message,'warning'); } finally { attachButton.classList.remove('loading'); setTimeout(()=>hideMediaProgress(form),900); } });
    $('.chat-image-remove', imagePreview).addEventListener('click', clearSelectedImage);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const content = field.value.trim();
      if (!content && !selectedImageData && !selectedVideoData) return;
      const destination = peer;
      const imageData = selectedImageData, videoData=selectedVideoData;
      const clientId = pendingSend?.destination === destination && pendingSend.content === content && pendingSend.imageData === imageData && pendingSend.videoData===videoData ? pendingSend.clientId : crypto.randomUUID();
      const sendRecord = { destination, content, imageData, videoData, clientId };
      pendingSend = sendRecord;
      field.disabled = true;
      try {
        let videoRef = selectedVideoRef;
        if (videoData && !videoRef) videoRef = selectedVideoRef = await uploadChatVideo(videoData, p=>setMediaProgress(form, `Загружаю видео: ${p}%`, p));
        setMediaProgress(form, 'Отправляю сообщение…', 99);
        const data = await apiWithProgress(`/api/people/messages/${encodeURIComponent(destination)}`, { content, imageData, videoRef, clientId }, p=>setMediaProgress(form, `Отправка: ${p}%`, p));
        if (pendingSend === sendRecord) pendingSend = null;
        field.value = ''; clearSelectedImage();
        if (data.requestPending) {
          showToast(data.message || 'Запрос на переписку отправлен.', 'success');
          await drawConversations();
          return;
        }
        if (peer === destination && data.message) {
          appendMessage(data.message);
          lastId = Math.max(lastId, data.message.id);
          $('.people-message-list', chatPane).scrollTop = $('.people-message-list', chatPane).scrollHeight;
        }
        await drawConversations();
      } catch (error) { showToast(error.message, 'error'); }
      finally { hideMediaProgress(form); field.disabled = false; field.focus(); }
    });
    field.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
    });
    poll = setInterval(() => {
      if (!win.isConnected) { stop(); return; }
      loadMessages(false);
    }, 2500);
    conversationPoll = setInterval(() => {
      if (!win.isConnected) { stop(); return; }
      drawConversations();
    }, 10000);
    await drawConversations();
  }

  async function openProfile() {
    stop(); peer = null; setTab('profile');
    chatPane.innerHTML = '<section class="messenger-profile"><h2>Мой профиль</h2><div class="profile-loading">Загружаю профиль…</div></section>';
    try {
      const data = await api('/api/profile');
      const profile = data.profile;
      chatPane.innerHTML = `
        <section class="messenger-profile">
          <h2>Профиль</h2><nav class="profile-subtabs"><button class="primary" type="button" data-profile-section="profile">Профиль</button><button class="secondary" type="button" data-profile-section="gifts">Подарки</button><button class="secondary" type="button" data-profile-section="privacy">Приватность</button></nav>
          <div class="profile-card">
            <div class="profile-avatar-wrap"><img class="profile-avatar-img ${profile.avatar ? '' : 'hidden'}" alt="Аватар"><span class="profile-avatar-fallback ${profile.avatar ? 'hidden' : ''}">${escapeHTML(profile.username[0].toUpperCase())}</span></div>
            <div><b>${escapeHTML(profile.displayName||profile.username)} ${profile.isAdmin ? '<span class="admin-badge-mini">♛ АДМИН</span>' : ''}</b><small>@${escapeHTML(profile.publicUsername||profile.username)} · публичный профиль</small>
              <p class="muted">${(profile.badges || []).map(b => `${escapeHTML(b.icon)} ${escapeHTML(b.title)}`).join(' · ')}</p>
              <p>Баланс: <b>${data.infiniteCoins ? '∞' : Number(data.coins || 0).toLocaleString('ru-RU',{minimumFractionDigits:1,maximumFractionDigits:1}) + ' 🪙'}</b></p>
            </div>
          </div>
          <label class="profile-nickname-label">Отображаемый никнейм<input class="profile-display-name" maxlength="32" value="${escapeHTML(profile.displayName||profile.username)}" placeholder="Никнейм"></label>
          <label class="profile-nickname-label">Публичный юзернейм (не логин)<input class="profile-public-username" maxlength="24" value="${escapeHTML(profile.hasCustomUsername?profile.publicUsername:'')}" placeholder="Например, carplk_2" autocomplete="off"></label>
          <p class="profile-note">Логин для входа не меняется. Публичный юзернейм видят другие пользователи. 3–24 символа: латиница, цифры, _ или -.</p>
          <div class="username-market-tools"><label>Цена продажи, монеты<input class="username-sale-price" type="number" min="1" max="1000000" step="1" value="${profile.usernameListing?.price||100}"></label><button class="secondary username-list-button" type="button">${profile.usernameListing?'Обновить цену':'Выставить юзернейм на продажу'}</button>${profile.usernameListing?'<button class="secondary username-unlist-button" type="button">Снять с продажи</button>':''}</div>
          <label class="profile-upload">Изменить аватар<input class="profile-avatar-input" type="file" accept="image/*" hidden></label>
          <label class="profile-public-toggle"><input class="profile-public-balance" type="checkbox" ${profile.balancePublic ? 'checked' : ''}> Показывать баланс другим пользователям</label>
          <button class="primary profile-save" type="button">Сохранить профиль</button>
          <div class="profile-note">Аватар автоматически уменьшается и сжимается перед отправкой на сервер. Продажа юзернеймов происходит только за внутренние монеты; логин аккаунта не продаётся и не меняется.</div>
          <section class="username-market-section"><h3>Маркет юзернеймов</h3><div class="username-market-list"><p class="muted">Загружаю объявления…</p></div></section>
          <section class="profile-gifts"><h3>Подарки в профиле</h3><div class="profile-gift-list">${(profile.gifts||[]).map(g=>{const c={rose:['🌹','Роза'],star:['⭐','Звезда'],teddy:['🧸','Мишка'],crown:['👑','Корона'],tulip:['🌷','Тюльпан'],bouquet:['💐','Букет'],heart:['💝','Сердце'],cake:['🎂','Торт'],cupcake:['🧁','Кекс'],diamond:['💎','Алмаз'],rocket:['🚀','Ракета'],trophy:['🏆','Кубок'],crystal:['🔮','Кристалл'],duck:['🦆','Уточка'],dog:['🐶','Щенок'],cat:['🐱','Котик'],coffee:['☕','Кофе'],fire:['🔥','Огонь'],clover:['🍀','Клевер'],balloon:['🎈','Шарик'],moon:['🌙','Луна'],planet:['🪐','Планета'],ring:['💍','Кольцо'],gem:['🪷','Самоцвет'],pearl:['🦪','Жемчужина'],phoenix:['🪽','Феникс'],unicorn:['🦄','Единорог'],dragon:['🐉','Дракон'],coral:['🪸','Коралл'],lavender:['🪻','Лаванда'],owl:['🦉','Сова'],fox:['🦊','Лиса'],koala:['🐨','Коала'],whale:['🐳','Кит'],satellite:['🛰️','Спутник'],castle:['🏰','Замок'],treasure:['🧰','Сокровище'],cookie:['🍪','Печенье'],pizza:['🍕','Пицца'],icecream:['🍦','Мороженое'],watermelon:['🍉','Арбуз'],pumpkin:['🎃','Тыква'],snowflake:['❄️','Снежинка'],snowman:['⛄','Снеговик'],giftbox:['🎁','Коробка'],medal:['🏅','Медаль'],music:['🎵','Нота'],headphones:['🎧','Наушники'],gamepad:['🎮','Геймпад'],camera:['📷','Камера'],book:['📚','Книги'],key:['🗝️','Ключ'],sakura:['🌸','Сакура'],sunflower:['🌻','Подсолнух'],butterfly:['🦋','Бабочка'],bear:['🐻','Медведь'],panda:['🐼','Панда'],car:['🚗','Автомобиль'],plane:['✈️','Самолёт'],train:['🚄','Поезд'],api:['🎁','Подарок']};const x=c[g.gift_type]||['🎁','Подарок'];return `<div class="profile-gift-item ${((giftPrices[g.gift_type]||0)>100)?'gift-premium':''}" data-gift-type="${escapeHTML(g.gift_type)}"><span>${x[0]}</span><div><b>${x[1]}</b><small>${escapeHTML(g.sender)}${g.caption?' · '+escapeHTML(g.caption):''}</small></div>${g.gift_type!=='api'?`<button class="secondary gift-exchange" data-gift-id="${g.id}" type="button">Обменять · ${Math.max(.1,Math.round(({rose:10,star:15,teddy:80,crown:350,tulip:12,bouquet:90,heart:45,cake:55,cupcake:30,diamond:500,rocket:180,trophy:250,crystal:420,duck:1000000,dog:120,cat:100,coffee:8,fire:35,clover:22,balloon:18,moon:650,planet:900,ring:1200,gem:750,pearl:300,phoenix:2500,unicorn:1800,dragon:5000,coral:140,lavender:65,owl:220,fox:160,koala:280,whale:600,satellite:1500,castle:3200,treasure:7500,cookie:25,pizza:75,icecream:40,watermelon:55,pumpkin:85,snowflake:35,snowman:130,giftbox:200,medal:280,music:45,headphones:420,gamepad:650,camera:480,book:160,key:300,sakura:90,sunflower:70,butterfly:110,bear:450,panda:390,car:1200,plane:1500,train:1000,}[g.gift_type]||0)*.9*10)/10)} 🪙</button>`:''}</div>`;}).join('')||'<p class="muted">Пока подарков нет.</p>'}</div><p class="muted">API-ключи, провайдеры и модели в публичном профиле не показываются.</p></section>
          ${profile.isAdmin ? '<div class="admin-badge-manager"><h3>Выдать значок</h3><input class="badge-user" placeholder="Логин пользователя"><div class="badge-fields"><input class="badge-icon" maxlength="8" placeholder="Иконка, например ⭐"><input class="badge-title" maxlength="32" placeholder="Название значка"></div><button class="secondary badge-grant" type="button">Выдать значок</button></div>' : ''}
        </section>`;
      $$('[data-profile-section]',chatPane).forEach(btn=>btn.addEventListener('click',()=>{const section=btn.dataset.profileSection;if(section==='gifts')openGifts();else if(section==='privacy')openPrivacy();else openProfile();}));
      const image = $('.profile-avatar-img', chatPane);
      const fallback = $('.profile-avatar-fallback', chatPane);
      if (profile.avatar) image.src = profile.avatar;
      let avatar = profile.avatar || null;
      $('.profile-avatar-input', chatPane).addEventListener('change', async event => {
        const file = event.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) return showToast('Выбери изображение.', 'warning');
        try {
          const bitmap = await createImageBitmap(file);
          const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(bitmap.width * scale));
          canvas.height = Math.max(1, Math.round(bitmap.height * scale));
          canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          avatar = canvas.toDataURL('image/webp', .78);
          image.src = avatar; image.classList.remove('hidden'); fallback.classList.add('hidden');
          bitmap.close?.();
        } catch { showToast('Не удалось обработать изображение.', 'error'); }
      });
      $('.profile-save', chatPane).addEventListener('click', async () => {
        try {
          await api('/api/profile', { method: 'PUT', body: JSON.stringify({ avatar, displayName: $('.profile-display-name',chatPane).value.trim(), publicUsername: $('.profile-public-username',chatPane).value.trim(), balancePublic: $('.profile-public-balance', chatPane).checked }) });
          currentUser.displayName=$('.profile-display-name',chatPane).value.trim(); currentUser.publicUsername=$('.profile-public-username',chatPane).value.trim(); currentUser.username=currentUser.publicUsername; currentUser.avatar=avatar; updateCurrentUserDisplay();
          showToast('Профиль сохранён.', 'success'); openProfile();
        } catch (error) { showToast(error.message, 'error'); }
      });
      $('.username-list-button',chatPane).addEventListener('click',async()=>{
        try {
          const handle=$('.profile-public-username',chatPane).value.trim();
          if(!handle){showToast('Сначала сохрани публичный юзернейм.','warning');return;}
          const saved=await api('/api/profile',{method:'PUT',body:JSON.stringify({publicUsername:handle})});
          currentUser.publicUsername=saved.profile.publicUsername; currentUser.username=saved.profile.publicUsername; updateCurrentUserDisplay();
          const price=Number($('.username-sale-price',chatPane).value);
          await api('/api/usernames/list',{method:'POST',body:JSON.stringify({price})});
          showToast('Юзернейм выставлен на продажу.','success'); openProfile();
        } catch(error){showToast(error.message,'error');}
      });
      $('.username-unlist-button',chatPane)?.addEventListener('click',async()=>{
        try{await api(`/api/usernames/list/${profile.usernameListing.id}`,{method:'DELETE'});showToast('Объявление снято.','success');openProfile();}catch(error){showToast(error.message,'error');}
      });
      (async()=>{
        const target=$('.username-market-list',chatPane); if(!target)return;
        try{
          const market=await api('/api/usernames/market');
          target.replaceChildren();
          if(!market.listings.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Пока нет выставленных юзернеймов.';target.append(empty);return;}
          market.listings.forEach(item=>{
            const row=document.createElement('article');row.className='username-market-item';
            const details=document.createElement('div');const handle=document.createElement('b');handle.textContent='@'+item.handle;const seller=document.createElement('small');seller.textContent=`Продавец: ${item.seller_name}`;details.append(handle,seller);
            const action=document.createElement('div');action.className='username-market-action';const price=document.createElement('b');price.textContent=`${item.price.toLocaleString('ru-RU')} 🪙`;const buy=document.createElement('button');buy.type='button';buy.className='primary';buy.textContent='Купить';buy.addEventListener('click',async()=>{if(!await confirmDialog({title:'Купить юзернейм?',message:`@${item.handle} будет назначен тебе, а твой текущий @${currentUser?.publicUsername||currentUser?.username||'юзернейм'} перейдёт продавцу. Стоимость: ${item.price} монет.`,confirmText:'Купить'}))return;try{const result=await api(`/api/usernames/buy/${item.id}`,{method:'POST',body:JSON.stringify({})});currentUser.username=result.handle;currentUser.publicUsername=result.handle;updateCurrentUserDisplay();showToast(`Куплен @${result.handle}! Твой прежний юзернейм перешёл продавцу.`,'success');openProfile();}catch(error){showToast(error.message,'error');}});action.append(price,buy);row.append(details,action);target.append(row);
          });
        }catch(error){target.textContent=error.message;}
      })();
      $$('.gift-exchange',chatPane).forEach(button=>button.addEventListener('click',async()=>{if(!await confirmDialog({title:'Обменять подарок?',message:'Подарок исчезнет из профиля, а на баланс вернётся 90% его стоимости (10% удерживается).',confirmText:'Обменять'}))return;try{const result=await api(`/api/gifts/${button.dataset.giftId}/exchange`,{method:'POST',body:JSON.stringify({})});showToast(`Начислено ${result.coinsEarned} монет.`,'success');openProfile();}catch(e){showToast(e.message,'error');}}));
      if (profile.isAdmin) {
        $('.badge-grant', chatPane).addEventListener('click', async () => {
          try {
            await api('/api/admin/badges', { method: 'POST', body: JSON.stringify({ username: $('.badge-user', chatPane).value, icon: $('.badge-icon', chatPane).value, title: $('.badge-title', chatPane).value }) });
            showToast('Значок выдан.', 'success');
          } catch (error) { showToast(error.message, 'error'); }
        });
      }
    } catch (error) {
      const loading = $('.profile-loading', chatPane);
      if (loading) loading.textContent = error.message;
    }
  }

  async function openGifts() {
    stop(); peer = null; setTab('profile');
    chatPane.innerHTML = '<section class="messenger-gifts"><h2>Подарки</h2><p class="muted">Загружаю входящие подарки…</p></section>';
    try {
      const data = await api('/api/gifts/inbox');
      const section = $('.messenger-gifts', chatPane);
      section.innerHTML = '<nav class="profile-subtabs"><button class="secondary" type="button" data-profile-section="profile">Профиль</button><button class="primary" type="button" data-profile-section="gifts">Подарки</button><button class="secondary" type="button" data-profile-section="privacy">Приватность</button></nav><div class="gift-inbox-head"><div><h2>Подарки</h2><p class="muted">Все полученные подарки. Скрытые можно посмотреть отдельно.</p></div><button class="secondary gift-show-hidden" type="button">Скрытые подарки</button><button class="primary gift-self-send" type="button">🎁 Подарить себе</button></div><div class="gift-inbox"></div>';
      $$('[data-profile-section]',section).forEach(btn=>btn.addEventListener('click',()=>{const v=btn.dataset.profileSection;v==='profile'?openProfile():v==='privacy'?openPrivacy():openGifts();}));
      $('.gift-self-send', section).addEventListener('click', () => openGiftPicker(currentUser?.username));
      $('.gift-show-hidden',section).addEventListener('click',async()=>{try{const hidden=await api('/api/gifts/hidden');const panel=document.createElement('div');panel.className='gift-hidden-overlay';panel.innerHTML='<div class="gift-hidden-panel"><header><b>Скрытые подарки</b><button type="button" class="secondary gift-hidden-close">Закрыть</button></header><div class="gift-hidden-list"></div></div>';document.body.append(panel);panel.querySelector('.gift-hidden-close').onclick=()=>panel.remove();const box=panel.querySelector('.gift-hidden-list');if(!hidden.gifts.length)box.textContent='Скрытых подарков нет.';for(const g of hidden.gifts){const item=document.createElement('div');item.className='gift-hidden-item';const info=giftCatalog.find(x=>x[0]===g.gift_type);item.textContent=(info?.[1]||'🎁')+' '+(info?.[2]||'Подарок')+(g.rare_skin?' · ✨ '+(g.skin_name||'Редкий скин'):'');const restore=document.createElement('button');restore.className='secondary';restore.textContent='Вернуть';restore.onclick=async()=>{try{await api(`/api/gifts/${g.id}/restore`,{method:'POST',body:JSON.stringify({})});item.remove();showToast('Подарок возвращён.','success');}catch(e){showToast(e.message,'error');}};item.append(restore);box.append(item);}}catch(e){showToast(e.message,'error');}});
      const list = $('.gift-inbox', section);
      if (!data.gifts.length) { list.innerHTML = '<p class="muted">Пока подарков нет.</p>'; return; }
      for (const gift of data.gifts) {
        const giftInfo = giftCatalog.find(item => item[0] === gift.gift_type);
        const giftIcon = giftInfo?.[1] || '🎁';
        const giftName = giftInfo?.[2] || (gift.gift_type === 'api' ? 'API-подарок' : 'Подарок');
        const card = document.createElement('article');
        card.className = `received-gift ${(giftPrices[gift.gift_type]||0)>100 ? 'gift-premium' : ''}`;
        card.dataset.giftType = gift.gift_type;
        card.innerHTML = `<div class="received-gift-icon">${giftIcon}</div><div class="received-gift-info"><b>${giftName}</b><small>От: ${escapeHTML(gift.sender)} · ${new Date(gift.created_at.replace(' ', 'T') + 'Z').toLocaleString('ru-RU')}</small><p>${escapeHTML(gift.caption || 'Без подписи')}</p>${gift.api_provider?`<small>Провайдер: ${escapeHTML(providers[gift.api_provider]?.name||gift.api_provider)}</small>`:''}${gift.api_model?`<small>Модель: ${escapeHTML(gift.api_model)}</small>`:''}${gift.api_models?`<small>Модели: ${escapeHTML(JSON.parse(gift.api_models).join(', '))}</small>`:''}</div><div class="received-gift-actions">${gift.api_provider ? '<button class="primary add-gift-api" type="button">Добавить API</button>' : ''}<button class="secondary hide-gift" type="button">Скрыть</button></div>`;
        if (!gift.api_provider && !gift.rare_skin) {
          const upgrade=document.createElement('button'); upgrade.type='button'; upgrade.className='secondary gift-upgrade'; upgrade.textContent='✨ Улучшить скин';
          upgrade.addEventListener('click',async()=>{upgrade.disabled=true;try{const result=await api(`/api/gifts/${gift.id}/upgrade`,{method:'POST',body:JSON.stringify({})});if(result.success){showToast(`Успех! Получен редкий скин «${result.skin.name}»!`,'success');}else{showToast(`Неудача (${result.chance}%). Подарок сгорел.`, 'warning');}await openGifts();}catch(e){showToast(e.message,'error');upgrade.disabled=false;}});
          $('.received-gift-actions',card).append(upgrade);
        }
        if(gift.rare_skin){const rare=document.createElement('small');rare.className='rare-gift-skin';rare.textContent=`✨ Редкий скин: ${gift.skin_name||gift.skin_id||'Уникальный'}`;$('.received-gift-info',card).append(rare);}
        $('.hide-gift', card).addEventListener('click', async () => {
          try { await api(`/api/gifts/${gift.id}/hide`, { method: 'POST', body: JSON.stringify({}) }); card.remove(); }
          catch (error) { showToast(error.message, 'error'); }
        });
        $('.add-gift-api', card)?.addEventListener('click', async () => {
          if (keyStatus[gift.api_provider] && !await confirmDialog({ title: 'Заменить API?', message: `У тебя уже сохранён ключ ${gift.api_provider}. Подаренный ключ заменит его. Продолжить?`, confirmText: 'Заменить', danger: true })) return;
          try {
            const result = await api(`/api/gifts/${gift.id}/add-api`, { method: 'POST', body: JSON.stringify({}) });
            await refreshKeys();
            showToast(`API ${result.provider} добавлен в настройки.`, 'success');
          } catch (error) { showToast(error.message, 'error'); }
        });
        list.append(card);
      }
    } catch (error) { chatPane.textContent = error.message; }
  }

  async function openSavedMessages() {
    try { await api('/api/saved-messages/chat/restore', {method:'POST', body:JSON.stringify({})}); }
    catch (error) { showToast(error.message, 'error'); return; }
    stop(); peer='__favorites__'; lastId=0; setTab('chats'); layout.classList.remove('list-open'); layout.classList.add('chat-open'); closePeopleDrawer();
    chatPane.innerHTML=`
      <div class="people-chat-head favorites-chat-head">
        <button class="secondary people-back-chats" type="button" aria-label="Назад к чатам">←</button>
        <span class="people-avatar large favorites-avatar">⭐</span>
        <div class="favorites-chat-title"><b>Избранное</b><small>Личное пространство · видно только тебе</small></div>
        <div class="favorites-chat-tools">
          <button class="secondary favorites-menu-toggle" type="button" aria-label="Действия с чатом" aria-expanded="false">⋮</button>
          <div class="favorites-chat-menu hidden" role="menu">
            <button type="button" data-favorites-action="clear" role="menuitem">Очистить чат</button>
            <button type="button" data-favorites-action="delete" role="menuitem" class="danger">Удалить чат</button>
          </div>
        </div>
      </div>
      <div class="people-message-list favorites-message-list" aria-live="polite"><p class="muted">Загружаю сообщения…</p></div>
      <div class="people-chat-status">Сохраняй здесь сообщения, заметки и изображения.</div>
      <div class="chat-image-preview hidden"><img alt="Предпросмотр вложения"><video class="chat-video-preview hidden" controls muted playsinline></video><button type="button" class="chat-image-remove" aria-label="Убрать вложение">×</button></div>
      <form class="people-composer favorites-composer"><textarea maxlength="4000" placeholder="Сообщение в Избранное… (Enter — отправить)"></textarea><label class="chat-image-attach" title="Прикрепить изображение">▧<input class="favorites-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><label class="chat-image-attach" title="Прикрепить видео (до 5 минут, 720p/60 FPS, до 500 МБ)">▶<input class="favorites-video-input" type="file" accept="video/*" hidden></label><button class="primary" type="submit" aria-label="Сохранить сообщение">➤</button></form>`;
    installPeopleDrawerButton($('.people-chat-head',chatPane));
    $('.people-back-chats',chatPane).addEventListener('click',showChatList);
    const menuToggle=$('.favorites-menu-toggle',chatPane), menu=$('.favorites-chat-menu',chatPane);
    menuToggle.addEventListener('click',()=>{const isOpen=menu.classList.toggle('hidden')===false;menuToggle.setAttribute('aria-expanded',String(isOpen));});
    chatPane.addEventListener('click',event=>{if(!event.target.closest('.favorites-chat-tools')){menu.classList.add('hidden');menuToggle.setAttribute('aria-expanded','false');}});
    $('[data-favorites-action="clear"]',menu).addEventListener('click',async()=>{
      menu.classList.add('hidden');menuToggle.setAttribute('aria-expanded','false');
      const accepted=await confirmDialog({title:'Очистить «Избранное»?',message:'Все сообщения и изображения будут удалены без возможности восстановления. Сам чат останется в списке.',confirmText:'Очистить'});
      if(!accepted)return;
      try{await api('/api/saved-messages',{method:'DELETE'});await draw();await drawConversations();showToast('История «Избранного» очищена.','success');}
      catch(error){showToast(error.message,'error');}
    });
    $('[data-favorites-action="delete"]',menu).addEventListener('click',async()=>{
      menu.classList.add('hidden');menuToggle.setAttribute('aria-expanded','false');
      const accepted=await confirmDialog({title:'Удалить чат «Избранное»?',message:'Чат и все сохранённые сообщения будут удалены из списка. Позже его можно будет создать заново.',confirmText:'Удалить'});
      if(!accepted)return;
      try{await api('/api/saved-messages/chat',{method:'DELETE'});showChatList();showToast('Чат «Избранное» удалён.','success');}
      catch(error){showToast(error.message,'error');}
    });
    const list=$('.favorites-message-list',chatPane), form=$('.favorites-composer',chatPane), field=$('textarea',form), input=$('.favorites-image-input',form), videoInput=$('.favorites-video-input',form), preview=$('.chat-image-preview',chatPane), videoPreview=$('.chat-video-preview',chatPane);
    let imageData=null,videoData=null,videoRef=null,videoPreviewUrl=null, loading=false;
    const clearImage=()=>{imageData=null;videoData=null;videoRef=null;if(videoPreviewUrl)URL.revokeObjectURL(videoPreviewUrl);videoPreviewUrl=null;input.value='';videoInput.value='';preview.classList.add('hidden');$('img',preview).removeAttribute('src');videoPreview.pause();videoPreview.removeAttribute('src');videoPreview.classList.add('hidden');};
    input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;try{setMediaProgress(form,'Сжимаю фото…',null);imageData=await prepareChatImage(file);$('img',preview).src=imageData;preview.classList.remove('hidden');setMediaProgress(form,'Фото готово',100);setTimeout(()=>hideMediaProgress(form),900);}catch(e){clearImage();showToast(e.message,'warning');}});
    videoInput.addEventListener('change',async()=>{const file=videoInput.files?.[0];if(!file)return;videoRef=null;if(videoPreviewUrl)URL.revokeObjectURL(videoPreviewUrl);videoPreviewUrl=null;try{setMediaProgress(form,'Сжимаю видео…',null);videoData=await prepareChatVideo(file,p=>setMediaProgress(form,'Сжимаю видео…',p));videoPreviewUrl=URL.createObjectURL(videoData);videoPreview.src=videoPreviewUrl;videoPreview.classList.remove('hidden');preview.classList.remove('hidden');setTimeout(()=>hideMediaProgress(form),900);}catch(e){clearImage();showToast(e.message,'warning');}});
    $('.chat-image-remove',preview).addEventListener('click',clearImage);
    const draw=async()=>{if(loading||peer!=='__favorites__')return;loading=true;try{const d=await api('/api/saved-messages');if(peer!=='__favorites__')return;const oldScroll=list.scrollTop,nearBottom=list.scrollHeight-list.scrollTop-list.clientHeight<100;list.replaceChildren();if(!d.messages.length){const empty=document.createElement('div');empty.className='favorites-empty';empty.innerHTML='<span>⭐</span><b>Это твоё личное пространство</b><small>Отправляй сюда сообщения и изображения, чтобы сохранить их.</small>';list.append(empty);}for(const m of d.messages){const row=document.createElement('article');row.className='people-message mine favorites-message';row.dataset.savedId=String(m.id);const bubble=document.createElement('div');bubble.className='people-bubble';if(m.content){const text=document.createElement('p');text.textContent=m.content;bubble.append(text);}if(m.has_image||m.image_data)addLazyMedia(bubble,'image',`/api/saved-messages/${m.id}/media/image`,'Сохранённое изображение');if(m.has_video||m.video_data)addLazyMedia(bubble,'video',`/api/saved-messages/${m.id}/media/video`);const meta=document.createElement('small');meta.textContent=new Date(m.created_at.replace(' ','T')+'Z').toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'})+' · ✓✓';row.append(bubble,meta);const actions=document.createElement('div');actions.className='message-actions people-message-actions';const del=document.createElement('button');del.type='button';del.className='message-action';del.textContent='Удалить';del.addEventListener('click',async()=>{try{await api(`/api/saved-messages/${m.id}`,{method:'DELETE'});await draw();}catch(e){showToast(e.message,'error');}});actions.append(del);row.append(actions);list.append(row);}if(nearBottom||!d.messages.length)list.scrollTop=list.scrollHeight;else list.scrollTop=oldScroll;}catch(e){list.textContent=e.message;}finally{loading=false;}};
    form.addEventListener('submit',async e=>{e.preventDefault();const content=field.value.trim(),attachment=imageData,videoAttachment=videoData;if(!content&&!attachment&&!videoAttachment)return;const submit=$('button[type="submit"]',form);submit.disabled=true;try{if(videoAttachment&&!videoRef)videoRef=await uploadChatVideo(videoAttachment,p=>setMediaProgress(form,`Загружаю видео: ${p}%`,p));setMediaProgress(form,'Сохраняю сообщение…',99);await apiWithProgress('/api/saved-messages',{content,imageData:attachment,videoRef},p=>setMediaProgress(form,`Отправка: ${p}%`,p));field.value='';clearImage();await draw();field.focus();}catch(e){showToast(e.message,'error');}finally{hideMediaProgress(form);submit.disabled=false;}});
    field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});
    await draw();poll=setInterval(()=>{if(!win.isConnected||peer!=='__favorites__'){stop();return;}draw();},3000);conversationPoll=setInterval(()=>{if(!win.isConnected){stop();return;}drawConversations();},10000);
  }

  async function openRequests() {
    stop(); peer=null; setTab('requests');
    chatPane.innerHTML='<section class="messenger-gifts"><div class="people-sidebar-head"><h2>Запросы на переписку</h2><button class="secondary requests-refresh" type="button">↻</button></div><div class="request-list"><p class="muted">Загружаю…</p></div></section>';
    const list=$('.request-list',chatPane);
    const draw=async()=>{try{const data=await api('/api/people/requests');list.replaceChildren();if(!data.incoming.length&&!data.outgoing.length){list.innerHTML='<p class="muted">Новых запросов нет.</p>';return;}if(data.incoming.length){const h=document.createElement('h3');h.textContent='Входящие';list.append(h);for(const req of data.incoming){const card=document.createElement('article');card.className='received-gift';const info=document.createElement('div');info.className='received-gift-info';const b=document.createElement('b');b.textContent='@'+req.sender;const msg=document.createElement('p');msg.textContent=req.content||(req.image_data?'Отправлено изображение':'');const date=document.createElement('small');date.textContent=new Date(req.created_at.replace(' ','T')+'Z').toLocaleString('ru-RU');info.append(b,msg);if(req.image_data){const preview=document.createElement('img');preview.className='chat-attachment-image request-image-preview';preview.src=req.image_data;preview.alt='Изображение в запросе';info.append(preview);}if(req.video_data){if(String(req.video_data).startsWith('file:'))addLazyMedia(info,'video',`/api/people/requests/${req.id}/media/video`);else{const preview=document.createElement('video');preview.className='chat-attachment-video';preview.src=req.video_data;preview.controls=true;preview.preload='metadata';preview.playsInline=true;info.append(preview);}}info.append(date);const actions=document.createElement('div');actions.className='received-gift-actions';for(const [action,label] of [['accept','Принять'],['decline','Отклонить']]){const btn=document.createElement('button');btn.className=action==='accept'?'primary':'secondary';btn.textContent=label;btn.addEventListener('click',async()=>{btn.disabled=true;try{await api(`/api/people/requests/${req.id}/respond`,{method:'POST',body:JSON.stringify({action})});await draw();await drawConversations();showToast(action==='accept'?'Переписка открыта.':'Запрос отклонён.','success');}catch(e){showToast(e.message,'error');btn.disabled=false;}});actions.append(btn);}card.append(info,actions);list.append(card);}}if(data.outgoing.length){const h=document.createElement('h3');h.textContent='Ожидают ответа';list.append(h);data.outgoing.forEach(req=>{const p=document.createElement('p');p.className='muted';p.textContent=`@${req.recipient}: ${req.content}`;list.append(p);});}}catch(e){list.textContent=e.message;}};
    $('.requests-refresh',chatPane).addEventListener('click',draw);await draw();
  }

  async function openPrivacy() {
    stop(); peer=null; setTab('profile');
    chatPane.innerHTML='<section class="messenger-gifts"><nav class="profile-subtabs"><button class="secondary" type="button" data-profile-section="profile">Профиль</button><button class="secondary" type="button" data-profile-section="gifts">Подарки</button><button class="primary" type="button" data-profile-section="privacy">Приватность</button></nav><h2>Приватность</h2><p class="muted">Настрой, кто может начать с тобой переписку.</p><label class="privacy-option">Новые сообщения<select class="privacy-mode"><option value="requests">Только запрос на переписку — одно сообщение до принятия</option><option value="everyone">Разрешить сообщения сразу</option></select></label><button class="primary privacy-save" type="button">Сохранить</button><p class="muted">Люди, с которыми у тебя уже есть переписка, смогут писать как раньше. Отклонённый запрос нельзя отправить повторно.</p></section>';
    $$('[data-profile-section]',chatPane).forEach(btn=>btn.addEventListener('click',()=>{const v=btn.dataset.profileSection;v==='profile'?openProfile():v==='gifts'?openGifts():openPrivacy();}));
    const select=$('.privacy-mode',chatPane);try{const data=await api('/api/privacy');select.value=data.dmMode;}catch(e){showToast(e.message,'error');}
    $('.privacy-save',chatPane).addEventListener('click',async()=>{try{await api('/api/privacy',{method:'PUT',body:JSON.stringify({dmMode:select.value})});showToast('Настройки приватности сохранены.','success');}catch(e){showToast(e.message,'error');}});
  }

  async function openRooms() {
    stop(); peer=null; setTab('chats');
    layout.classList.remove('list-open', 'drawer-open');
    layout.classList.add('chat-open');
    closePeopleDrawer();
    chatPane.innerHTML=`<section class="messenger-gifts room-directory">
      <div class="people-sidebar-head"><div><h2>Группы и каналы</h2><p>Сообщества внутри общей вкладки чатов</p></div><div class="people-sidebar-tools"><button class="secondary room-back" type="button">← Назад к чатам</button><button class="primary room-create" type="button">＋ Создать</button></div></div>
      <div class="room-type-filter" role="group" aria-label="Фильтр комнат"><button type="button" class="selected" data-room-filter="all">Все</button><button type="button" data-room-filter="group">Группы</button><button type="button" data-room-filter="channel">Каналы</button></div>
      <div class="room-create-form hidden">
        <select class="room-kind" aria-label="Тип комнаты"><option value="group">Группа</option><option value="channel">Канал</option></select>
        <input class="room-name" maxlength="48" placeholder="Название">
        <input class="room-username" maxlength="24" placeholder="Юзернейм · без @" autocomplete="off">
        <input class="room-description" maxlength="240" placeholder="Описание (необязательно)">
        <button class="primary room-create-submit" type="button">Создать</button>
      </div>
      <div class="room-list"><p class="muted">Загружаю…</p></div>
    </section>`;
    const list=$('.room-list',chatPane), createForm=$('.room-create-form',chatPane);
    let filter='all';
    const draw=async()=>{
      try{
        const data=await api('/api/rooms');
        const rooms=data.rooms.filter(r=>filter==='all'||r.room_type===filter);
        list.replaceChildren();
        if(!rooms.length){const p=document.createElement('p');p.className='muted';p.textContent='Пока ничего нет. Можешь создать первую группу или канал.';list.append(p);return;}
        rooms.forEach(room=>{
          const card=document.createElement('article');card.className='received-gift room-card';
          const info=document.createElement('div');info.className='received-gift-info';
          const name=document.createElement('b');name.textContent=(room.room_type==='channel'?'📢 ':'👥 ')+room.name;
          const handle=document.createElement('small');handle.className='room-card-handle';handle.textContent='@'+room.room_username;
          const desc=document.createElement('p');desc.textContent=room.description||'Без описания';
          const meta=document.createElement('small');meta.textContent=`${room.room_type==='channel'?'Канал':'Группа'} · Владелец: @${room.owner} · Участников: ${room.members}`;
          info.append(name,handle,desc,meta);
          const actions=document.createElement('div');actions.className='received-gift-actions';
          const btn=document.createElement('button');btn.className=room.joined?'primary':'secondary';btn.textContent=room.joined?'Открыть':'Вступить';
          btn.addEventListener('click',async()=>{try{if(!room.joined)await api(`/api/rooms/${room.id}/join`,{method:'POST',body:JSON.stringify({})});await openRoom(room.id,room.room_type);}catch(e){showToast(e.message,'error');}});
          actions.append(btn);card.append(info,actions);list.append(card);
        });
      }catch(e){list.textContent=e.message;}
    };
    $('.room-create',chatPane).addEventListener('click',()=>createForm.classList.toggle('hidden'));
    $$('.room-type-filter button',chatPane).forEach(button=>button.addEventListener('click',()=>{
      filter=button.dataset.roomFilter;
      $$('.room-type-filter button',chatPane).forEach(b=>b.classList.toggle('selected',b===button));
      draw();
    }));
    $('.room-create-submit',chatPane).addEventListener('click',async()=>{
      const name=$('.room-name',chatPane).value.trim(),roomUsername=$('.room-username',chatPane).value.trim();
      if(name.length<2){showToast('Название должно содержать хотя бы 2 символа.','warning');return;}
      if(!/^[a-zA-Z0-9_-]{3,24}$/.test(roomUsername.replace(/^@/,''))){showToast('Юзернейм: 3–24 символа, латиница, цифры, _ или - .','warning');return;}
      try{
        const d=await api('/api/rooms',{method:'POST',body:JSON.stringify({name,roomUsername:roomUsername.replace(/^@/,''),description:$('.room-description',chatPane).value.trim(),type:$('.room-kind',chatPane).value})});
        await openRoom(d.id,$('.room-kind',chatPane).value);
      }catch(e){showToast(e.message,'error');}
    });
    await draw();
  }

  async function openRoom(id,roomType='group') {
    stop(); peer=null; setTab('chats'); layout.classList.remove('list-open'); layout.classList.add('chat-open'); closePeopleDrawer();
    chatPane.innerHTML=`<section class="people-room-chat">
      <button class="secondary room-back" type="button">← Назад</button>
      <div class="room-heading">
        <div class="room-title-wrap"><span class="room-avatar" aria-hidden="true">${roomType==='channel'?'▣':'👥'}</span><div class="room-title-copy"><h2>Комната</h2><p class="muted"></p></div></div>
        <div class="room-actions"><button class="secondary room-members-toggle" type="button">Участники</button><button class="secondary room-add-member" type="button">＋ Участник</button><button class="secondary room-settings-toggle" type="button">⚙ Настройки</button></div>
      </div>
      <section class="room-settings-panel hidden"><div class="room-panel-head"><div><h3>Настройки ${roomType==='channel'?'канала':'группы'}</h3><p class="muted">Информация и управление комнатой</p></div><button class="secondary room-panel-close" type="button" aria-label="Закрыть">×</button></div>
        <label>Название<input class="room-setting-name" maxlength="48" autocomplete="off"></label>
        <label>Юзернейм<input class="room-setting-username" maxlength="24" autocomplete="off" placeholder="username"></label>
        <label>Описание<textarea class="room-setting-description" maxlength="240" rows="3"></textarea></label>
        <div class="room-settings-actions"><button class="primary room-settings-save" type="button">Сохранить изменения</button><button class="secondary room-settings-cancel" type="button">Отмена</button></div>
        <div class="room-danger-zone"><p class="muted room-owner-note">Управление участием в комнате</p><button class="secondary room-leave" type="button">Покинуть ${roomType==='channel'?'канал':'группу'}</button><button class="danger-button room-delete hidden" type="button">Удалить ${roomType==='channel'?'канал':'группу'}</button></div>
      </section>
      <section class="room-members-panel hidden"><div class="room-panel-head"><div><h3>Участники</h3><p class="muted room-member-count"></p></div><button class="secondary room-panel-close" type="button" aria-label="Закрыть">×</button></div><div class="room-member-list"></div></section>
      <div class="room-messages people-message-list"></div>
      <div class="chat-image-preview hidden"><img alt="Предпросмотр вложения"><video class="chat-video-preview hidden" controls muted playsinline></video><button type="button" class="chat-image-remove" aria-label="Убрать вложение">×</button></div>
      <form class="room-composer people-composer"><textarea maxlength="4000" placeholder="Сообщение…"></textarea><label class="chat-image-attach" title="Прикрепить изображение">▧<input class="room-image-input" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><label class="chat-image-attach" title="Прикрепить видео (до 5 минут, 720p/60 FPS, до 500 МБ)">▶<input class="room-video-input" type="file" accept="video/*" hidden></label><button class="primary" type="submit">Отправить</button></form>
    </section>`;
    const roomRoot=$('.people-room-chat',chatPane);
    installPeopleDrawerButton($('.room-heading',chatPane));
    $('.room-back',chatPane).addEventListener('click',()=>showChatList());
    const list=$('.room-messages',chatPane), form=$('.room-composer',chatPane), textarea=$('textarea',form);
    const imageInput=$('.room-image-input',form), videoInput=$('.room-video-input',form), imagePreview=$('.chat-image-preview',chatPane), videoPreview=$('.chat-video-preview',chatPane);
    const settingsPanel=$('.room-settings-panel',chatPane), membersPanel=$('.room-members-panel',chatPane);
    let selectedImageData=null,selectedVideoData=null,selectedVideoRef=null,selectedVideoPreviewUrl=null,currentRoomRole='',currentRoomName='',currentRoomDescription='',currentMembers=[];
    let roomHasLoaded=false;
    const clearSelectedImage=()=>{selectedImageData=null;selectedVideoData=null;selectedVideoRef=null;if(selectedVideoPreviewUrl)URL.revokeObjectURL(selectedVideoPreviewUrl);selectedVideoPreviewUrl=null;imageInput.value='';videoInput.value='';imagePreview.classList.add('hidden');$('img',imagePreview).removeAttribute('src');videoPreview.pause();videoPreview.removeAttribute('src');videoPreview.classList.add('hidden');};
    const closePanels=()=>{settingsPanel.classList.add('hidden');membersPanel.classList.add('hidden');};
    const showRoomProfile=async username=>{
      try{
        const data=await api(`/api/profile/${encodeURIComponent(username)}`),profile=data.profile;
        const panel=document.createElement('section');panel.className='room-profile-view';
        const back=document.createElement('button');back.type='button';back.className='secondary';back.textContent='← Назад в группу';
        const card=document.createElement('div');card.className='profile-card room-profile-card';
        const avatar=document.createElement('div');avatar.className='profile-avatar-wrap';
        if(profile.avatar){const img=document.createElement('img');img.className='profile-avatar-img';img.src=profile.avatar;img.alt='Аватар';avatar.append(img);}else{const fallback=document.createElement('span');fallback.className='profile-avatar-fallback';fallback.textContent=String(profile.displayName||profile.username).slice(0,1).toUpperCase();avatar.append(fallback);}
        const info=document.createElement('div');const title=document.createElement('b');title.textContent=profile.displayName||profile.username;if(profile.isAdmin){const badge=document.createElement('span');badge.className='admin-badge-mini';badge.textContent=' ♛ АДМИН';title.append(badge);}const login=document.createElement('small');login.textContent='@'+(profile.publicUsername||profile.username);info.append(title,login);
        if(profile.balance!==undefined&&profile.balance!==null){const balance=document.createElement('p');balance.textContent=`Баланс: ${profile.balance} 🪙`;info.append(balance);}
        if(profile.badges?.length){const badges=document.createElement('p');badges.className='room-profile-badges';badges.textContent=profile.badges.map(b=>`${b.icon} ${b.title}`).join(' · ');info.append(badges);}
        card.append(avatar,info);panel.append(back,card);
        const giftSection=document.createElement('section');giftSection.className='profile-gifts';const giftTitle=document.createElement('h3');giftTitle.textContent='Подарки в профиле';const giftList=document.createElement('div');giftList.className='profile-gift-list';
        (profile.gifts||[]).forEach(g=>{const item=document.createElement('div');item.className='profile-gift-item';const icon=document.createElement('span');icon.textContent=({rose:'🌹',star:'⭐',teddy:'🧸',crown:'👑',tulip:'🌷',bouquet:'💐',heart:'💝',cake:'🎂',cupcake:'🧁',diamond:'💎',rocket:'🚀',trophy:'🏆',crystal:'🔮',cookie:'🍪',pizza:'🍕',icecream:'🍦',watermelon:'🍉',pumpkin:'🎃',snowflake:'❄️',snowman:'⛄',giftbox:'🎁',medal:'🏅',music:'🎵',headphones:'🎧',gamepad:'🎮',camera:'📷',book:'📚',key:'🗝️',sakura:'🌸',sunflower:'🌻',butterfly:'🦋',bear:'🐻',panda:'🐼',car:'🚗',plane:'✈️',train:'🚄'}[g.gift_type]||'🎁');const text=document.createElement('div');const name=document.createElement('b');name.textContent=icon.textContent+' Подарок';const sender=document.createElement('small');sender.textContent=g.sender+(g.caption?' · '+g.caption:'');text.append(name,sender);item.append(text);giftList.append(item);});
        giftSection.append(giftTitle,giftList);if(!(profile.gifts||[]).length){const empty=document.createElement('p');empty.className='muted';empty.textContent='Пока подарков нет.';giftSection.append(empty);}panel.append(giftSection);
        roomRoot.classList.add('hidden');chatPane.append(panel);back.addEventListener('click',()=>{panel.remove();roomRoot.classList.remove('hidden');});
      }catch(e){showToast(e.message,'error');}
    };
    $('.room-members-toggle',chatPane).addEventListener('click',()=>{settingsPanel.classList.add('hidden');membersPanel.classList.toggle('hidden');});
    $('.room-settings-toggle',chatPane).addEventListener('click',()=>{membersPanel.classList.add('hidden');settingsPanel.classList.toggle('hidden');});
    $$('.room-panel-close',chatPane).forEach(button=>button.addEventListener('click',closePanels));
    $('.room-settings-cancel',chatPane).addEventListener('click',closePanels);
    $('.room-add-member',chatPane).addEventListener('click',async()=>{
      const username=await inputDialog({title:'Добавить участника',message:'Укажи логин пользователя, которого нужно пригласить.',label:'Логин пользователя',placeholder:'Например, username или @username',maxLength:24,confirmText:'Добавить'});
      if(!username)return;
      try{const result=await api(`/api/rooms/${id}/members`,{method:'POST',body:JSON.stringify({username})});showToast(`@${result.publicUsername||result.username} добавлен(а).`,'success');await load();membersPanel.classList.remove('hidden');}catch(e){showToast(e.message,'error');}
    });
    $('.room-settings-save',chatPane).addEventListener('click',async()=>{
      if(!['owner','admin'].includes(currentRoomRole))return;
      const name=$('.room-setting-name',chatPane).value.trim(),roomUsername=$('.room-setting-username',chatPane).value.trim().replace(/^@/,''),description=$('.room-setting-description',chatPane).value.trim();
      if(name.length<2){showToast('Название должно содержать хотя бы 2 символа.','warning');return;}
      try{await api(`/api/rooms/${id}`,{method:'PUT',body:JSON.stringify({name,description,roomUsername})});showToast('Настройки обновлены.','success');closePanels();await load();}catch(e){showToast(e.message,'error');}
    });
    $('.room-leave',chatPane).addEventListener('click',async()=>{
      if(!await confirmDialog({title:'Покинуть комнату?',message:'Ты больше не будешь видеть сообщения этой комнаты, пока снова не вступишь в неё.',confirmText:'Покинуть',danger:true}))return;
      try{await api(`/api/rooms/${id}/membership`,{method:'DELETE'});showToast('Ты покинул(а) комнату.','success');showChatList();}catch(e){showToast(e.message,'error');}
    });
    $('.room-delete',chatPane).addEventListener('click',async()=>{
      if(!await confirmDialog({title:'Удалить комнату?',message:'Комната и её сообщения будут удалены для всех участников. Это действие нельзя отменить.',confirmText:'Удалить',danger:true}))return;
      try{await api(`/api/rooms/${id}`,{method:'DELETE'});showToast('Комната удалена.','success');showChatList();}catch(e){showToast(e.message,'error');}
    });
    const renderMembers=members=>{
      const holder=$('.room-member-list',chatPane);holder.replaceChildren();$('.room-member-count',chatPane).textContent=`Всего: ${members.length}`;
      members.forEach(member=>{
        const item=document.createElement('article');item.className='room-member-item';
        const avatarButton=document.createElement('button');avatarButton.type='button';avatarButton.className='room-member-avatar';avatarButton.setAttribute('aria-label',`Открыть профиль @${member.username}`);
        if(member.avatar){const img=document.createElement('img');img.src=member.avatar;img.alt='';avatarButton.append(img);}else avatarButton.textContent=String(member.display_name||member.username).slice(0,1).toUpperCase();
        avatarButton.addEventListener('click',()=>showRoomProfile(member.username));
        const info=document.createElement('div');info.className='room-member-info';const name=document.createElement('b');name.textContent=member.display_name||member.username;const login=document.createElement('small');login.textContent='@'+(member.public_username||member.username);const role=document.createElement('span');role.className='room-role-label';role.textContent=member.role==='owner'?'Владелец':member.role==='admin'?'Администратор':'Участник';info.append(name,login,role);
        const controls=document.createElement('div');controls.className='room-member-controls';
        if(currentRoomRole==='owner'&&member.role!=='owner'){
          const roleButton=document.createElement('button');roleButton.type='button';roleButton.className='secondary';roleButton.textContent=member.role==='admin'?'Снять админа':'Сделать админом';roleButton.addEventListener('click',async()=>{try{await api(`/api/rooms/${id}/members/${encodeURIComponent(member.username)}/role`,{method:'PATCH',body:JSON.stringify({role:member.role==='admin'?'member':'admin'})});showToast('Роль участника обновлена.','success');await load();membersPanel.classList.remove('hidden');}catch(e){showToast(e.message,'error');}});controls.append(roleButton);
        }
        if(['owner','admin'].includes(currentRoomRole)&&member.role!=='owner'&&(currentRoomRole==='owner'||member.role==='member')){
          const remove=document.createElement('button');remove.type='button';remove.className='secondary room-member-remove';remove.textContent='Убрать';remove.addEventListener('click',async()=>{if(!await confirmDialog({title:'Убрать участника?',message:`@${member.username} больше не сможет читать сообщения комнаты.`,confirmText:'Убрать',danger:true}))return;try{await api(`/api/rooms/${id}/members/${encodeURIComponent(member.username)}`,{method:'DELETE'});showToast(`@${member.username} удалён(а) из комнаты.`,'success');await load();membersPanel.classList.remove('hidden');}catch(e){showToast(e.message,'error');}});controls.append(remove);
        }
        item.append(avatarButton,info,controls);holder.append(item);
      });
    };
    const load=async()=>{
      try{
        const data=await api(`/api/rooms/${id}/messages`);currentRoomRole=data.myRole;currentRoomName=data.room.name;currentRoomDescription=data.room.description||'';currentMembers=data.members||[];
        $('.room-heading h2',chatPane).textContent=data.room.name;$('.room-heading p',chatPane).textContent=(data.room.description|| (data.room.room_type==='channel'?'Канал':'Группа'))+' · @'+(data.room.room_username||'room');
        $('.room-members-toggle',chatPane).textContent=`Участники · ${data.members.length}`;
        $('.room-add-member',chatPane).classList.toggle('hidden',!['owner','admin'].includes(data.myRole));
        $('.room-settings-toggle',chatPane).classList.toggle('hidden',!['owner','admin','member'].includes(data.myRole));
        $('.room-settings-save',chatPane).disabled=!['owner','admin'].includes(data.myRole);
        if(settingsPanel.classList.contains('hidden')){$('.room-setting-name',chatPane).value=data.room.name;$('.room-setting-username',chatPane).value=data.room.room_username||'';$('.room-setting-description',chatPane).value=data.room.description||'';}
        $('.room-setting-name',chatPane).disabled=!['owner','admin'].includes(data.myRole);$('.room-setting-username',chatPane).disabled=!['owner','admin'].includes(data.myRole);$('.room-setting-description',chatPane).disabled=!['owner','admin'].includes(data.myRole);
        $('.room-delete',chatPane).classList.toggle('hidden',data.myRole!=='owner');$('.room-leave',chatPane).classList.toggle('hidden',data.myRole==='owner');
        $('.room-owner-note',chatPane).textContent=data.myRole==='owner'?'Ты владелец: можешь назначать администраторов и удалять комнату.':data.myRole==='admin'?'Ты администратор: можешь приглашать и удалять обычных участников.':'Ты участник: можешь покинуть комнату.';
        renderMembers(data.members||[]);
        const roomMemberMap=new Map((data.members||[]).map(member=>[member.username.toLowerCase(),member]));
        const oldRoomScroll=list.scrollTop;const keepScroll=list.scrollHeight-list.scrollTop-list.clientHeight<120;
        const previousRoomIds=new Set([...list.querySelectorAll('[data-room-message-id]')].map(node=>node.dataset.roomMessageId));
        if(!roomHasLoaded)list.replaceChildren();
        data.messages.forEach(m=>{
          if(roomHasLoaded&&previousRoomIds.has(String(m.id)))return;
          const senderProfile=roomMemberMap.get(String(m.sender||'').toLowerCase())||{};
          const row=document.createElement('article');row.className=`room-message-row${roomHasLoaded&&!previousRoomIds.has(String(m.id))?' is-new-message':''}`;row.dataset.roomMessageId=String(m.id);
          const avatar=document.createElement('button');avatar.type='button';avatar.className='room-message-avatar';avatar.setAttribute('aria-label',`Открыть профиль @${m.sender}`);
          if(senderProfile.avatar){const img=document.createElement('img');img.src=senderProfile.avatar;img.alt='';img.loading='lazy';avatar.append(img);}else avatar.textContent=String(senderProfile.display_name||m.sender||'?').slice(0,1).toUpperCase();
          avatar.addEventListener('click',()=>showRoomProfile(m.sender));
          const body=document.createElement('div');body.className='room-message-body';
          const bubble=document.createElement('div');bubble.className='people-bubble';
          const author=document.createElement('button');author.type='button';author.className='room-message-author';author.textContent=senderProfile.display_name||m.sender;author.addEventListener('click',()=>showRoomProfile(m.sender));
          bubble.append(author);
          if(m.content){const text=document.createElement('div');text.className='room-message-text';text.innerHTML=renderMarkdown(m.content);bubble.append(text);}
          if(m.has_image||m.image_data)addLazyMedia(bubble,'image',`/api/rooms/${id}/messages/${m.id}/media/image`);
          if(m.has_video||m.video_data)addLazyMedia(bubble,'video',`/api/rooms/${id}/messages/${m.id}/media/video`);
          const meta=document.createElement('small');meta.className='room-message-time';const date=new Date(String(m.created_at).replace(' ','T')+'Z');meta.textContent=Number.isNaN(date.getTime())?'':date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
          body.append(bubble,meta);row.append(avatar,body);list.append(row);
        });
        const canPost=data.room.room_type==='group'||['owner','admin'].includes(data.myRole);textarea.disabled=!canPost;imageInput.disabled=!canPost;videoInput.disabled=!canPost;form.querySelector('button[type="submit"]').disabled=!canPost;textarea.placeholder=canPost?'Сообщение…':'Публиковать может только владелец канала';
        if(keepScroll)list.scrollTop=list.scrollHeight;else list.scrollTop=oldRoomScroll;roomHasLoaded=true;
      }catch(e){list.textContent=e.message;}
    };
    imageInput.addEventListener('change',async()=>{const file=imageInput.files?.[0];if(!file)return;setMediaProgress(form,'Сжимаю фото…',null);try{selectedImageData=await prepareChatImage(file);$('img',imagePreview).src=selectedImageData;imagePreview.classList.remove('hidden');}catch(e){clearSelectedImage();showToast(e.message,'warning');}finally{hideMediaProgress(form);}});
    videoInput.addEventListener('change',async()=>{const file=videoInput.files?.[0];if(!file)return;selectedVideoRef=null;if(selectedVideoPreviewUrl)URL.revokeObjectURL(selectedVideoPreviewUrl);selectedVideoPreviewUrl=null;setMediaProgress(form,'Сжимаю видео…',null);try{selectedVideoData=await prepareChatVideo(file,p=>setMediaProgress(form,'Сжимаю видео…',p));selectedVideoPreviewUrl=URL.createObjectURL(selectedVideoData);videoPreview.src=selectedVideoPreviewUrl;videoPreview.classList.remove('hidden');imagePreview.classList.remove('hidden');}catch(e){clearSelectedImage();showToast(e.message,'warning');}finally{hideMediaProgress(form);}});
    $('.chat-image-remove',imagePreview).addEventListener('click',clearSelectedImage);
    form.addEventListener('submit',async e=>{e.preventDefault();const content=textarea.value.trim(),imageData=selectedImageData,videoData=selectedVideoData;if(!content&&!imageData&&!videoData)return;try{if(videoData&&!selectedVideoRef)selectedVideoRef=await uploadChatVideo(videoData,p=>setMediaProgress(form,`Загружаю видео: ${p}%`,p));setMediaProgress(form,'Отправляю сообщение…',99);await apiWithProgress(`/api/rooms/${id}/messages`,{content,imageData,videoRef:selectedVideoRef},p=>setMediaProgress(form,`Отправка: ${p}%`,p));textarea.value='';clearSelectedImage();await load();}catch(err){showToast(err.message,'error');}finally{hideMediaProgress(form);}});
    await load();roomPoll=setInterval(()=>{if(win.isConnected)load();else stop();},5000);
  }

  tabs.forEach(tab => tab.addEventListener('click', () => {
    const name = tab.dataset.peopleTab;
    if (name === 'chats') showChatList();
    else if (name === 'gifts') openGifts();
    else if (name === 'requests') openRequests();
    else if (name === 'privacy') openPrivacy();
    else if (name === 'profile') openProfile();
  }));
  search.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(searchUsers, 250); });
  $('.people-refresh', body).addEventListener('click', drawConversations);
  $('.room-directory-open', body).addEventListener('click', openRooms);
  drawConversations();
}

function renderMusic(win) {
  const body = $('.window-body', win);
  body.innerHTML = `
    <section class="music-app">
      <div class="music-heading"><div><h2>Музыка</h2><p>Поиск и воспроизведение через серверные API Spotify и SoundCloud.</p></div><span class="music-note">♫</span></div>
      <nav class="music-tabs"><button class="music-tab active" type="button" data-music-tab="player">Плеер</button><button class="music-tab" type="button" data-music-tab="youtube">Скачать с YouTube</button></nav>
      <section class="music-youtube hidden"><h3>Загрузка видео по ссылке</h3><p>Вставь ссылку на видео YouTube. Кнопка откроет тот же адрес через внешний сервис ssyoutube.com.</p><form class="music-youtube-form"><label>Ссылка на YouTube<input class="music-youtube-url" type="url" inputmode="url" autocomplete="url" placeholder="https://www.youtube.com/watch?v=..." maxlength="2048" required></label><button class="primary" type="submit">Скачать через SSYouTube ↗</button><a class="secondary" href="https://en.savefrom.net/" target="_blank" rel="noopener noreferrer">Открыть SaveFrom.net ↗</a></form><p class="music-youtube-status" role="status" aria-live="polite"></p><p class="music-legal">Откроется сторонний сайт, не связанный с приложением. Используй его только для собственных видео или материалов, на скачивание которых у тебя есть разрешение. Соблюдай правила YouTube и авторские права.</p></section>
      <div class="music-player-panel">
        <details class="music-api-settings"><summary>⚙ Подключения музыкальных API</summary>
          <p class="music-api-intro">Client ID и секреты / OAuth Token хранятся зашифрованными на сервере. Для SoundCloud укажи Client ID и OAuth Token; для Spotify — Client ID и Client Secret. В браузере токены не используются напрямую.</p>
          <div class="music-api-grid">
            <section class="music-api-card" data-music-service="spotify"><div class="music-api-card-head"><h3>Spotify API</h3><span class="music-api-status">Проверка…</span></div>
              <label>Client ID<input class="music-client-id" type="text" maxlength="256" autocomplete="off" placeholder="Client ID приложения"></label>
              <label>Client Secret<input class="music-client-secret" type="password" maxlength="512" autocomplete="new-password" placeholder="Client Secret приложения"></label>
              <div class="music-api-actions"><button class="primary music-api-save" type="button">Сохранить</button><button class="secondary music-api-test" type="button" disabled>Проверить</button><button class="secondary music-api-delete" type="button" disabled>Удалить</button></div>
              <a class="music-api-help" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">Spotify for Developers ↗</a><p class="music-api-result" role="status"></p>
            </section>
            <section class="music-api-card" data-music-service="soundcloud"><div class="music-api-card-head"><h3>SoundCloud API</h3><span class="music-api-status">Проверка…</span></div>
              <label>Client ID<input class="music-client-id" type="text" maxlength="256" autocomplete="off" placeholder="Client ID приложения"></label>
              <label>OAuth Token<input class="music-client-secret" type="password" maxlength="2048" autocomplete="new-password" placeholder="OAuth access token"></label>
              <small class="music-api-help">Токен доступа обычно действует около часа. При ошибке 401 вставь актуальный токен.</small>
              <div class="music-api-actions"><button class="primary music-api-save" type="button">Сохранить</button><button class="secondary music-api-test" type="button" disabled>Проверить</button><button class="secondary music-api-delete" type="button" disabled>Удалить</button></div>
              <a class="music-api-help" href="https://developers.soundcloud.com/docs/api/guide" target="_blank" rel="noopener noreferrer">SoundCloud API docs ↗</a><p class="music-api-result" role="status"></p>
            </section>
          </div>
        </details>
        <form class="music-search-form"><label>Поиск музыки<input class="music-search-query" type="search" placeholder="Название трека или исполнителя" maxlength="180" required></label><label>Сервис<select class="music-search-service"><option value="spotify">Spotify</option><option value="soundcloud">SoundCloud</option></select></label><button class="primary" type="submit">Найти</button></form>
        <p class="music-search-note">Результаты загружаются с музыкального API через backend. Нажми на трек, чтобы запустить плеер.</p>
        <div class="music-results" aria-live="polite"><div class="music-empty music-results-empty"><span>♫</span><b>Найди свой трек</b><small>Сначала настрой Client ID и OAuth Token для SoundCloud или Client ID и Client Secret для Spotify.</small></div></div>
        <form class="music-link-form"><label>Или вставь ссылку на трек<input class="music-url" type="url" placeholder="Ссылка Spotify или SoundCloud" required></label><button class="primary" type="submit">Открыть</button></form>
        <div class="music-error" role="status"></div>
        <section class="music-now-playing"><div class="music-empty"><span>♫</span><b>Сейчас ничего не играет</b><small>Выбери трек из результатов поиска или вставь ссылку.</small></div></section>
        <div class="music-source-row"><a class="secondary music-original hidden" target="_blank" rel="noopener noreferrer">Открыть оригинал ↗</a></div>
        <section class="local-audio-card"><div><strong>Локальные аудиофайлы</strong><p>Воспроизведение файлов с устройства. Можно скачать выбранный собственный файл обратно.</p></div><label class="secondary music-file-label">Выбрать файл<input class="music-file" type="file" accept="audio/*" hidden></label><div class="local-track-name">Файл не выбран</div><audio class="local-audio" controls preload="metadata"></audio><a class="secondary local-download hidden" download>Скачать свой файл</a></section>
        <p class="music-legal">Spotify API предоставляет поиск и сведения о треках, но не выдаёт аудиофайл: воспроизведение идёт через официальный Spotify Embed. SoundCloud воспроизводится через аудиопоток API, который проксируется сервером. Доступность отдельных треков зависит от их правообладателей и региона; скачивание и обход ограничений не добавляются.</p>
      </div>
    </section>`;

  $$('[data-music-tab]', body).forEach(btn => btn.addEventListener('click', () => {
    const youtube = btn.dataset.musicTab === 'youtube';
    $$('[data-music-tab]', body).forEach(x => x.classList.toggle('active', x === btn));
    $('.music-youtube', body).classList.toggle('hidden', !youtube);
    $('.music-player-panel', body).classList.toggle('hidden', youtube);
  }));

  const youtubeForm = $('.music-youtube-form', body);
  const youtubeInput = $('.music-youtube-url', body);
  const youtubeStatus = $('.music-youtube-status', body);
  youtubeForm.addEventListener('submit', event => {
    event.preventDefault();
    let source;
    try {
      source = new URL(youtubeInput.value.trim());
    } catch {
      youtubeStatus.textContent = 'Введи корректную ссылку на YouTube.';
      return;
    }
    if (!['http:', 'https:'].includes(source.protocol) || source.username || source.password) {
      youtubeStatus.textContent = 'Поддерживаются только обычные HTTP(S)-ссылки YouTube.';
      return;
    }
    const host = source.hostname.toLowerCase();
    const youtubeHosts = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtu.be']);
    if (!youtubeHosts.has(host)) {
      youtubeStatus.textContent = 'Это не ссылка на YouTube. Проверь адрес и попробуй ещё раз.';
      return;
    }
    const target = new URL(source.href);
    if (host === 'youtu.be' || host === 'www.youtu.be') {
      const videoId = source.pathname.split('/').filter(Boolean)[0];
      if (!videoId || !/^[A-Za-z0-9_-]{6,}$/.test(videoId)) {
        youtubeStatus.textContent = 'Не удалось распознать ссылку на видео.';
        return;
      }
      target.pathname = '/watch';
      target.search = '';
      target.searchParams.set('v', videoId);
      const time = source.searchParams.get('t') || source.searchParams.get('start');
      if (time) target.searchParams.set('t', time);
    }
    target.protocol = 'https:';
    target.hostname = 'www.ssyoutube.com';
    target.port = '';
    target.username = '';
    target.password = '';
    window.open(target.toString(), '_blank', 'noopener,noreferrer');
    youtubeStatus.textContent = 'Открываю внешнюю страницу. Если вкладка не появилась, разреши всплывающие окна для сайта и нажми ещё раз.';
  });

  const error = $('.music-error', body);
  const results = $('.music-results', body);
  const nowPlaying = $('.music-now-playing', body);
  const original = $('.music-original', body);
  const searchForm = $('.music-search-form', body);
  const localAudio = $('.local-audio', body);
  const fileInput = $('.music-file', body);
  const fileName = $('.local-track-name', body);
  const download = $('.local-download', body);
  let localObjectUrl = null;
  let activeStreamAudio = null;
  win._cleanup = () => {
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    if (activeStreamAudio) { activeStreamAudio.pause(); activeStreamAudio.removeAttribute('src'); activeStreamAudio.load(); }
  };

  const durationLabel = ms => {
    const total = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  };
  const safeArtwork = value => {
    try { const u = new URL(value); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; }
  };
  const setEmptyPlayer = () => {
    nowPlaying.innerHTML = '<div class="music-empty"><span>♫</span><b>Сейчас ничего не играет</b><small>Выбери трек из результатов поиска или вставь ссылку.</small></div>';
    original.classList.add('hidden');
  };

  async function playTrack(track) {
    error.textContent = '';
    if (!track || !['spotify', 'soundcloud'].includes(track.service)) return;
    if (activeStreamAudio) { activeStreamAudio.pause(); activeStreamAudio.removeAttribute('src'); activeStreamAudio.load(); activeStreamAudio = null; }
    localAudio.pause();
    nowPlaying.replaceChildren();
    const head = document.createElement('div');
    head.className = 'music-playing-head';
    const artworkUrl = safeArtwork(track.artwork);
    if (artworkUrl) { const img = document.createElement('img'); img.src = artworkUrl; img.alt = ''; img.loading = 'lazy'; head.append(img); }
    const meta = document.createElement('div');
    const title = document.createElement('b'); title.textContent = track.title || 'Без названия';
    const artist = document.createElement('span'); artist.textContent = track.artist || track.service;
    const service = document.createElement('small'); service.textContent = track.service === 'spotify' ? 'Spotify' : 'SoundCloud';
    meta.append(title, artist, service); head.append(meta); nowPlaying.append(head);

    if (track.service === 'spotify') {
      const iframe = document.createElement('iframe');
      iframe.className = 'music-embed'; iframe.title = 'Официальный плеер Spotify';
      iframe.src = `https://open.spotify.com/embed/track/${encodeURIComponent(track.id)}?utm_source=generator`;
      iframe.allow = 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture';
      iframe.loading = 'lazy'; iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      nowPlaying.append(iframe);
    } else {
      const audio = document.createElement('audio');
      audio.className = 'music-stream-audio'; audio.controls = true; audio.preload = 'none';
      const status = document.createElement('small'); status.className = 'music-stream-status'; status.textContent = 'Подключаю поток через сервер…';
      const credit = document.createElement('div'); credit.className = 'music-credit';
      const creditText = document.createElement('span'); creditText.textContent = `Автор: ${track.artist || 'SoundCloud'} · Источник: `;
      const creditLink = document.createElement('a'); creditLink.href = track.url; creditLink.target = '_blank'; creditLink.rel = 'noopener noreferrer'; creditLink.textContent = 'SoundCloud';
      credit.append(creditText, creditLink); nowPlaying.append(audio, status, credit);
      activeStreamAudio = audio;
      try {
        const grant = await api(`/api/music/soundcloud/tracks/${encodeURIComponent(track.id)}/play-token`);
        if (!win.isConnected || activeStreamAudio !== audio) return;
        audio.src = `${apiUrl(`/api/music/soundcloud/tracks/${encodeURIComponent(track.id)}/stream`)}?t=${encodeURIComponent(grant.token)}`;
        audio.load(); status.textContent = 'Поток загружается через сервер. Нажми ▶ для воспроизведения.';
        audio.addEventListener('playing', () => { status.textContent = 'Воспроизводится через серверный поток SoundCloud.'; }, { once: true });
        audio.addEventListener('error', () => { status.textContent = 'Не удалось воспроизвести этот трек. Возможно, он недоступен в регионе или для API.'; }, { once: true });
      } catch (e) { status.textContent = e.message; }
    }
    original.href = track.url; original.classList.remove('hidden');
  }

  function renderResults(tracks, service) {
    results.replaceChildren();
    if (!tracks.length) {
      const empty = document.createElement('div'); empty.className = 'music-empty';
      empty.innerHTML = '<span>⌕</span><b>Ничего не найдено</b><small>Попробуй другой запрос или проверь подключение сервиса.</small>';
      results.append(empty); return;
    }
    for (const track of tracks) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'music-result-row';
      const artworkUrl = safeArtwork(track.artwork);
      if (artworkUrl) { const image = document.createElement('img'); image.src = artworkUrl; image.alt = ''; image.loading = 'lazy'; button.append(image); }
      const info = document.createElement('span'); info.className = 'music-result-info';
      const title = document.createElement('b'); title.textContent = track.title || 'Без названия';
      const artist = document.createElement('small'); artist.textContent = track.artist || service;
      info.append(title, artist); button.append(info);
      const right = document.createElement('span'); right.className = 'music-result-right';
      const duration = document.createElement('small'); duration.textContent = durationLabel(track.durationMs);
      const play = document.createElement('b'); play.textContent = '▶'; right.append(duration, play); button.append(right);
      button.addEventListener('click', () => { playTrack(track).catch(e => { error.textContent = e.message; }); });
      results.append(button);
    }
  }

  async function refreshMusicStatus() {
    try {
      const data = await api('/api/music/status');
      for (const card of $$('.music-api-card', body)) {
        const service = card.dataset.musicService;
        const connected = Boolean(data.services?.[service]);
        $('.music-api-status', card).textContent = connected ? '● Подключено' : '○ Не настроено';
        $('.music-api-test', card).disabled = !connected;
        $('.music-api-delete', card).disabled = !connected;
      }
    } catch (e) { error.textContent = e.message; }
  }

  $$('.music-api-card', body).forEach(card => {
    const service = card.dataset.musicService;
    const idInput = $('.music-client-id', card);
    const secretInput = $('.music-client-secret', card);
    const result = $('.music-api-result', card);
    const save = $('.music-api-save', card);
    const test = $('.music-api-test', card);
    const remove = $('.music-api-delete', card);
    save.addEventListener('click', async () => {
      const clientId = idInput.value.trim(); const credentialValue = secretInput.value.trim();
      const credentialName = service === 'soundcloud' ? 'OAuth Token' : 'Client Secret';
      if (!clientId || !credentialValue) { result.textContent = `Введи Client ID и ${credentialName}. Для обновления подключения повторно укажи оба значения.`; return; }
      save.disabled = true; result.textContent = 'Сохраняю зашифрованные данные…';
      try {
        const credentialsPayload = service === 'soundcloud' ? { clientId, oauthToken: credentialValue } : { clientId, clientSecret: credentialValue };
        await api(`/api/music/${service}/credentials`, { method: 'PUT', body: JSON.stringify(credentialsPayload) });
        idInput.value = ''; secretInput.value = '';
        result.textContent = 'Сохранено на сервере. Теперь нажми «Проверить».';
        await refreshMusicStatus(); showToast('Подключение сохранено.', 'success');
      } catch (e) { result.textContent = e.message; }
      finally { save.disabled = false; }
    });
    test.addEventListener('click', async () => {
      test.disabled = true; result.textContent = 'Проверяю серверное подключение…';
      try { const data = await api(`/api/music/${service}/test`, { method: 'POST' }); result.textContent = `✓ ${data.message}`; }
      catch (e) { result.textContent = e.message; }
      finally { test.disabled = false; }
    });
    remove.addEventListener('click', async () => {
      const accepted = await confirmDialog({ title: 'Удалить подключение?', message: `Зашифрованные данные ${service === 'spotify' ? 'Spotify' : 'SoundCloud'} будут удалены с сервера.`, confirmText: 'Удалить', danger: true });
      if (!accepted) return;
      remove.disabled = true;
      try { await api(`/api/music/${service}/credentials`, { method: 'DELETE' }); result.textContent = 'Подключение удалено.'; await refreshMusicStatus(); }
      catch (e) { result.textContent = e.message; remove.disabled = false; }
    });
  });
  void refreshMusicStatus();

  searchForm.addEventListener('submit', async event => {
    event.preventDefault(); error.textContent = '';
    const query = $('.music-search-query', body).value.trim();
    const service = $('.music-search-service', body).value;
    if (query.length < 2) { error.textContent = 'Введи минимум два символа.'; return; }
    const button = $('button[type="submit"]', searchForm); button.disabled = true; button.textContent = 'Ищу…';
    results.innerHTML = '<div class="music-search-loading">Ищу через серверный API…</div>';
    try {
      const data = await api(`/api/music/${service}/search?q=${encodeURIComponent(query)}`);
      renderResults(data.tracks || [], service);
    } catch (e) { results.replaceChildren(); error.textContent = e.message; }
    finally { button.disabled = false; button.textContent = 'Найти'; }
  });

  const linkForm = $('.music-link-form', body), linkInput = $('.music-url', body);
  linkForm.addEventListener('submit', async event => {
    event.preventDefault(); error.textContent = '';
    let url; try { url = new URL(linkInput.value.trim()); } catch { error.textContent = 'Вставь корректную ссылку.'; return; }
    const submit = $('button[type="submit"]', linkForm); submit.disabled = true; submit.textContent = 'Загружаю…';
    try {
      let track;
      if (['open.spotify.com', 'www.spotify.com'].includes(url.hostname)) {
        const match = url.pathname.match(/^\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{10,40})/);
        if (!match) throw new Error('Через Spotify API пока поддерживаются ссылки на отдельные треки, не альбомы и плейлисты.');
        const data = await api(`/api/music/spotify/tracks/${encodeURIComponent(match[1])}`); track = data.track;
      } else if (['soundcloud.com', 'www.soundcloud.com', 'm.soundcloud.com'].includes(url.hostname)) {
        const data = await api(`/api/music/soundcloud/resolve?url=${encodeURIComponent(url.href)}`); track = data.track;
      } else throw new Error('Поддерживаются ссылки open.spotify.com и soundcloud.com.');
      await playTrack(track);
    } catch (e) { error.textContent = e.message; }
    finally { submit.disabled = false; submit.textContent = 'Открыть'; }
  });

  fileInput.addEventListener('change', () => {
    const file = fileInput.files?.[0]; if (!file) return;
    if (!file.type.startsWith('audio/')) { showToast('Выбери аудиофайл.', 'warning'); return; }
    if (localObjectUrl) URL.revokeObjectURL(localObjectUrl);
    if (activeStreamAudio) { activeStreamAudio.pause(); activeStreamAudio = null; }
    localObjectUrl = URL.createObjectURL(file); localAudio.src = localObjectUrl;
    fileName.textContent = file.name; download.href = localObjectUrl; download.download = file.name;
    download.classList.remove('hidden'); localAudio.load();
  });
}
function renderCode(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<section class="python-app code-app"><nav class="code-tabs"><button type="button" class="code-tab active" data-code-tab="python">Python</button><button type="button" class="code-tab" data-code-tab="html">HTML</button></nav><div class="code-pane code-pane-python"><div class="python-heading"><div><h2>Python</h2><p>Код выполняется локально в браузере через WebAssembly — не на сервере сайта.</p></div><span class="python-mark">Py</span></div><div class="python-toolbar"><span class="python-runtime-status">Среда Python ещё не загружена</span><button class="secondary python-load" type="button">Загрузить Python</button><button class="primary python-run" type="button" disabled>▶ Запустить</button><button class="secondary python-stop" type="button" disabled>Остановить</button></div><textarea class="python-editor" spellcheck="false" autocapitalize="off" autocomplete="off">print("Привет из Python!")

for i in range(5):
    print("Число:", i)</textarea><div class="python-output-head"><b>Вывод</b><button class="secondary python-clear" type="button">Очистить</button></div><pre class="python-output" aria-live="polite">Нажми «Загрузить Python», затем запусти код.</pre><p class="python-footnote">Первый запуск загружает Pyodide с официального CDN и может занять некоторое время. Код работает в отдельном Web Worker. Не вводи в редактор секретные ключи и пароли.</p></div><div class="code-pane code-pane-html hidden"><div class="python-heading"><div><h2>HTML-песочница</h2><p>Страница выполняется в изолированном iframe без доступа к сайту и серверу.</p></div><span class="python-mark">HTML</span></div><div class="python-toolbar"><button type="button" class="primary html-run">▶ Запустить страницу</button><button type="button" class="secondary html-clear">Очистить</button></div><textarea class="python-editor html-editor" spellcheck="false" autocapitalize="off" autocomplete="off"><!doctype html>
<html lang="ru">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Моя страница</title></head>
<body style="font-family:system-ui;padding:24px">
  <h1>Привет!</h1>
  <p>Это моя HTML-страница.</p>
  <button onclick="document.querySelector('p').textContent='Работает!'">Нажми меня</button>
</body>
</html></textarea><div class="python-output-head"><b>Предпросмотр</b><span class="muted">Изолированная среда</span></div><iframe class="html-preview" sandbox="allow-scripts" title="Предпросмотр HTML"></iframe><p class="python-footnote">В песочнице отключены сетевые запросы, формы, навигация и доступ к cookies, localStorage, серверу и окну основного сайта. Это защита от случайного взаимодействия, а не полноценная среда для недоверенного вредоносного кода.</p></div></section>`;
  const status=$('.python-runtime-status',body), editor=$('.python-editor',body), output=$('.python-output',body), load=$('.python-load',body), run=$('.python-run',body), stop=$('.python-stop',body);
  let worker=null, ready=false, running=false, workerUrl=null;
  const codeTabs=$$('.code-tab',body), pythonPane=$('.code-pane-python',body), htmlPane=$('.code-pane-html',body);
  codeTabs.forEach(tab=>tab.addEventListener('click',()=>{codeTabs.forEach(t=>t.classList.toggle('active',t===tab));pythonPane.classList.toggle('hidden',tab.dataset.codeTab!=='python');htmlPane.classList.toggle('hidden',tab.dataset.codeTab!=='html');}));
  const htmlEditor=$('.html-editor',body), htmlPreview=$('.html-preview',body);
  const runHtml=()=>{const csp="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; connect-src 'none'; form-action 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'";htmlPreview.srcdoc='<!doctype html><meta http-equiv="Content-Security-Policy" content="'+csp+'">'+htmlEditor.value;};
  $('.html-run',body).addEventListener('click',runHtml);
  $('.html-clear',body).addEventListener('click',()=>{htmlEditor.value='';htmlPreview.srcdoc='';});
  runHtml();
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



function renderPhotoEditor(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<section class="utility-app photo-app"><div class="utility-hero"><span class="utility-icon">▧</span><div><h2>Редактор фото</h2><p>Настройки, поворот и рисование прямо на изображении.</p></div></div>
    <div class="photo-toolbar"><label class="secondary photo-pick">Открыть фото<input class="photo-file" type="file" accept="image/*" hidden></label><button class="secondary photo-reset" type="button" disabled>Сбросить</button><button class="primary photo-save" type="button" disabled>Сохранить PNG</button></div>
    <div class="photo-stage"><canvas class="photo-canvas" aria-label="Предпросмотр изображения"></canvas><div class="photo-placeholder">Выбери изображение, чтобы начать редактирование.</div></div>
    <div class="photo-controls">
      <label>Яркость <output class="photo-brightness-value">100%</output><input class="photo-brightness" type="range" min="20" max="200" value="100"></label>
      <label>Контраст <output class="photo-contrast-value">100%</output><input class="photo-contrast" type="range" min="20" max="200" value="100"></label>
      <label>Насыщенность <output class="photo-saturation-value">100%</output><input class="photo-saturation" type="range" min="0" max="200" value="100"></label>
      <div class="photo-extra"><button class="secondary photo-rotate" type="button" disabled>↻ Повернуть</button><button class="secondary photo-flip" type="button" disabled>⇋ Отразить</button></div>
    </div>
    <div class="photo-draw-tools"><button class="secondary photo-draw-toggle" type="button" disabled>✎ Рисование: выкл.</button><label>Цвет <input class="photo-draw-color" type="color" value="#ff3b6b"></label><label>Толщина <input class="photo-draw-size" type="range" min="1" max="36" value="6"></label><button class="secondary photo-draw-clear" type="button" disabled>Очистить рисунок</button></div>
    <p class="utility-note">Фото обрабатывается локально на устройстве. Рисование сохраняется вместе с изображением.</p></section>`;
  const file=$('.photo-file',body), canvas=$('.photo-canvas',body), ctx=canvas.getContext('2d'), placeholder=$('.photo-placeholder',body), save=$('.photo-save',body), reset=$('.photo-reset',body), rotate=$('.photo-rotate',body), flip=$('.photo-flip',body);
  const drawToggle=$('.photo-draw-toggle',body),drawClear=$('.photo-draw-clear',body),drawColor=$('.photo-draw-color',body),drawSize=$('.photo-draw-size',body);
  let img=null, objectUrl=null, angle=0, flipped=false, drawing=false, activeStroke=null, strokes=[];
  const sliderNames=['brightness','contrast','saturation'];
  function draw(){
    if(!img)return;
    const brightness=$('.photo-brightness',body).value, contrast=$('.photo-contrast',body).value, saturation=$('.photo-saturation',body).value;
    sliderNames.forEach(name=>{$(`.photo-${name}-value`,body).textContent=$(`.photo-${name}`,body).value+'%';});
    const max=2400, scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));
    const swap=Math.abs(angle)%180===90; canvas.width=swap?h:w; canvas.height=swap?w:h;
    ctx.save();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.translate(canvas.width/2,canvas.height/2);ctx.rotate(angle*Math.PI/180);ctx.scale(flipped?-1:1,1);ctx.filter=`brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;ctx.drawImage(img,-w/2,-h/2,w,h);ctx.restore();
    ctx.save();ctx.filter='none';ctx.lineCap='round';ctx.lineJoin='round';
    for(const stroke of strokes){if(!stroke.points.length)continue;ctx.strokeStyle=stroke.color;ctx.lineWidth=stroke.size;ctx.beginPath();ctx.moveTo(stroke.points[0].x,stroke.points[0].y);for(let i=1;i<stroke.points.length;i++)ctx.lineTo(stroke.points[i].x,stroke.points[i].y);if(stroke.points.length===1){ctx.lineTo(stroke.points[0].x+.1,stroke.points[0].y+.1);}ctx.stroke();}
    ctx.restore(); drawClear.disabled=!strokes.length;
  }
  function pointFromEvent(event){const rect=canvas.getBoundingClientRect();return {x:(event.clientX-rect.left)*(canvas.width/rect.width),y:(event.clientY-rect.top)*(canvas.height/rect.height)};}
  canvas.addEventListener('pointerdown',event=>{if(!drawing||!img)return;event.preventDefault();canvas.setPointerCapture?.(event.pointerId);activeStroke={color:drawColor.value,size:Number(drawSize.value),points:[pointFromEvent(event)]};strokes.push(activeStroke);draw();});
  canvas.addEventListener('pointermove',event=>{if(!activeStroke)return;activeStroke.points.push(pointFromEvent(event));draw();});
  const stopDrawing=()=>{activeStroke=null;};canvas.addEventListener('pointerup',stopDrawing);canvas.addEventListener('pointercancel',stopDrawing);canvas.addEventListener('lostpointercapture',stopDrawing);
  file.addEventListener('change',()=>{const f=file.files?.[0];if(!f)return;if(!f.type.startsWith('image/')){showToast('Выбери файл изображения.','warning');return;}if(f.size>18*1024*1024){showToast('Для этого редактора файл должен быть меньше 18 МБ.','warning');return;}if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(f);const next=new Image();next.onload=()=>{img=next;angle=0;flipped=false;strokes=[];sliderNames.forEach(n=>$(`.photo-${n}`,body).value=100);placeholder.classList.add('hidden');canvas.classList.add('loaded');[save,reset,rotate,flip,drawToggle].forEach(b=>b.disabled=false);draw();};next.onerror=()=>showToast('Не удалось открыть изображение.','error');next.src=objectUrl;});
  sliderNames.forEach(n=>$(`.photo-${n}`,body).addEventListener('input',draw));
  rotate.addEventListener('click',()=>{angle=(angle+90)%360;draw();});flip.addEventListener('click',()=>{flipped=!flipped;draw();});
  reset.addEventListener('click',()=>{angle=0;flipped=false;strokes=[];drawing=false;drawToggle.textContent='✎ Рисование: выкл.';drawToggle.classList.remove('active');sliderNames.forEach(n=>$(`.photo-${n}`,body).value=100);draw();});
  drawToggle.addEventListener('click',()=>{drawing=!drawing;drawToggle.textContent=drawing?'✎ Рисование: вкл.':'✎ Рисование: выкл.';drawToggle.classList.toggle('active',drawing);canvas.classList.toggle('drawing-mode',drawing);});
  drawClear.addEventListener('click',()=>{strokes=[];draw();});
  save.addEventListener('click',()=>{if(!img)return;canvas.toBlob(blob=>{if(!blob){showToast('Не удалось сохранить изображение.','error');return;}const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download='edited-photo.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');});
  win._cleanup=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);};
}

function renderAppStore(win) {
  const body=$('.window-body',win);
  body.innerHTML=`<section class="app-store"><div class="utility-hero"><span class="utility-icon">▦</span><div><h2>Магазин приложений</h2><p>Публикуй приложения в магазине сообщества или предлагай проверенные приложения для встроенного меню сайта.</p></div></div><div class="app-store-toolbar"><button class="primary" data-store-submit>＋ Предложить приложение</button><button class="secondary" data-store-refresh>Обновить</button><a class="secondary app-store-kit-download" href="./app-development-kit.zip" download="chat-app-development-kit.zip">↓ Скачать базу для создания приложения</a></div><h3>Приложения сайта</h3><div class="app-store-list" data-site-app-list><p class="muted">Загрузка…</p></div><h3>Магазин сообщества</h3><div class="app-store-list" data-store-list><p class="muted">Загрузка магазина…</p></div><section class="app-store-submit hidden" data-store-form><h3>Новое приложение</h3><p class="muted">Выбери место публикации. После отправки заявка попадёт администратору @carplk на ручную проверку. Выполняется только техническая проверка HTML; комиссия удерживается до решения и возвращается при отклонении.</p><label>Способ публикации<select data-app-target><option value="store">В магазин приложений · 100 монет</option><option value="site">Встроить в сайт · 1000 монет</option></select></label><label data-app-access-wrap>Доступ<select data-app-access><option value="public">Публичный — видят все</option><option value="private">Приватный — только ты и администратор</option></select></label><p class="app-store-fee" data-app-fee>При отправке удерживается 100 монет; при отклонении комиссия возвращается.</p><label>Название<input maxlength="48" data-app-name placeholder="Например, заметки"></label><label>Описание<textarea maxlength="500" data-app-description placeholder="Что умеет приложение?" rows="3"></textarea></label><label>Условия работы и окружение<textarea maxlength="1200" data-app-environment rows="4" placeholder="Опиши браузерное окружение, нужные возможности, сценарии работы и какие данные приложение хранит. Укажи, если оно использует appDB."></textarea></label><label>Загрузить HTML-файл<input type="file" data-app-file accept=".html,.htm,text/html"></label><small class="muted" data-app-file-name>Файл не выбран. Можно также вставить код ниже.</small><label>HTML-код приложения<textarea maxlength="80000" data-app-html rows="12" spellcheck="false" placeholder="Загрузи .html-файл или вставь код. CSS и JavaScript должны быть встроены."></textarea></label><div class="app-store-actions"><button class="primary" data-app-send>Отправить на проверку</button><button class="secondary" data-app-cancel>Отмена</button></div><p class="muted">Среда запуска: изолированный iframe без доступа к сайту и интернету. Для сохранения данных используй window.appDB.get('ключ') и window.appDB.set('ключ', значение).</p></section><section class="app-store-mine"><h3>Мои опубликованные приложения</h3><div data-store-owned><p class="muted">Загрузка…</p></div></section><section class="app-store-mine"><h3>Мои заявки</h3><div data-store-mine><p class="muted">Загрузка…</p></div></section><section class="app-store-review hidden" data-store-review><div class="app-store-admin-tabs"><button class="secondary active" type="button" data-admin-tab="requests">Заявки на модерацию</button><button class="secondary" type="button" data-admin-tab="feedback">Идеи и баги <span data-feedback-count></span></button></div><section data-admin-pane="requests"><h3>Заявки на модерацию</h3><div data-review-list></div></section><section data-admin-pane="feedback" class="hidden"><h3>Предложения и сообщения об ошибках</h3><div data-feedback-list><p class="muted">Загрузка…</p></div></section></section></section>`;
  const $s=sel=>$(sel,body); const form=$s('[data-store-form]');
  let updateTarget=null;
  function resetStoreForm(){updateTarget=null;$s('[data-store-form] h3').textContent='Новое приложение';$s('[data-app-send]').textContent='Отправить на проверку';$s('[data-app-fee]').classList.remove('hidden');$s('[data-app-target]').disabled=false;$s('[data-app-target]').value='store';$s('[data-app-access-wrap]').classList.remove('hidden');$s('[data-app-access]').disabled=false;$s('[data-app-access]').value='public';$s('[data-app-fee]').textContent='При отправке удерживается 100 монет; при отклонении комиссия возвращается.';$s('[data-app-name]').value='';$s('[data-app-description]').value='';$s('[data-app-environment]').value='';$s('[data-app-html]').value='';$s('[data-app-file]').value='';$s('[data-app-file-name]').textContent='Файл не выбран. Можно также вставить код ниже.';}
  function openUpdateForm(app){updateTarget=app.id;$s('[data-store-form] h3').textContent=`Обновление: ${app.name} · v${app.version_number||1}`;$s('[data-app-name]').value=app.name;$s('[data-app-description]').value=app.description;$s('[data-app-environment]').value=app.environment;$s('[data-app-target]').value=app.publication_type;$s('[data-app-target]').disabled=true;$s('[data-app-access-wrap]').classList.add('hidden');$s('[data-app-fee]').classList.add('hidden');$s('[data-app-html]').value='';$s('[data-app-file]').value='';$s('[data-app-file-name]').textContent='Выбери новый HTML-файл или вставь новый код ниже.';$s('[data-app-send]').textContent='Отправить обновление на проверку';form.classList.remove('hidden');form.scrollIntoView({behavior:'smooth',block:'nearest'});}
  function renderSiteMenu(siteApps,isAdmin){
    const menu=$('#siteAppsMenu'); if(!menu)return;
    menu.replaceChildren();
    const visible=(siteApps||[]).filter(item=>isAdmin||!Number(item.coming_soon));
    if(!visible.length){menu.classList.add('hidden');return;}
    menu.classList.remove('hidden');
    const divider=document.createElement('div');divider.className='menu-divider';
    const label=document.createElement('div');label.className='site-apps-menu-label';label.textContent='Приложения сайта';menu.append(divider,label);
    visible.forEach(item=>{
      const row=document.createElement('div');row.className='site-app-menu-row';
      const button=document.createElement('button');button.type='button';button.className='site-app-menu-item';
      const icon=document.createElement('span');icon.textContent='▣';const name=document.createElement('span');name.textContent=item.name;
      button.append(icon,name);button.addEventListener('click',()=>{openWindow('siteApp',{id:item.id,name:item.name});closeStartMenu();});row.append(button);
      if(isAdmin){const remove=document.createElement('button');remove.type='button';remove.className='site-app-menu-delete';remove.title='Удалить приложение';remove.textContent='×';remove.addEventListener('click',event=>{event.stopPropagation();deleteStoreApp(item.id,item.name);});row.append(remove);}
      menu.append(row);
    });
  }
  async function load(){try{
    const d=await api('/api/app-store/apps');
    const siteList=$s('[data-site-app-list]');siteList.replaceChildren();
    if(!d.siteApps?.length){const p=document.createElement('p');p.className='muted';p.textContent='Пока нет приложений, встроенных в сайт.';siteList.append(p);}
    (d.siteApps||[]).forEach(app=>{
      const card=document.createElement('article');card.className='app-store-card';
      const title=document.createElement('h3');title.textContent=app.name;
      const desc=document.createElement('p');desc.textContent=app.description;
      const dev=document.createElement('small');dev.textContent='Автор: @'+app.developer;
      const actions=document.createElement('div');actions.className='app-store-actions';
      const open=document.createElement('button');open.className='primary';open.textContent=Number(app.coming_soon)&&!d.isAdmin?'Скоро выйдет':'Открыть';open.disabled=Boolean(Number(app.coming_soon)&&!d.isAdmin);open.addEventListener('click',()=>openWindow('siteApp',{id:app.id,name:app.name}));
      actions.append(open);if(d.isAdmin){const remove=document.createElement('button');remove.className='secondary';remove.textContent='Удалить';remove.addEventListener('click',()=>deleteStoreApp(app.id,app.name));actions.append(remove);}
      if(Number(app.coming_soon)){const soon=document.createElement('small');soon.className='app-coming-soon';soon.textContent='Скоро выйдет · запуск только для @carplk';card.append(title,soon,desc,dev,actions);}else card.append(title,desc,dev,actions);
      siteList.append(card);
    });
    renderSiteMenu(d.siteApps||[],d.isAdmin);
    const owned=$s('[data-store-owned]');owned.replaceChildren();const ownedHeading=owned.previousElementSibling;if(ownedHeading)ownedHeading.textContent=d.isAdmin?'Опубликованные приложения · управление':'Мои опубликованные приложения';
    if(!d.ownedApps?.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='У тебя пока нет опубликованных приложений.';owned.append(empty);}
    (d.ownedApps||[]).forEach(app=>{
      const row=document.createElement('div');row.className='app-store-request app-managed-row';
      const info=document.createElement('span');info.textContent=`${app.name} · v${app.version_number||1} · ${app.publication_type==='site'?'приложение сайта':'магазин сообщества'} · ${app.access_mode==='private'?'приватный':'публичный'}${Number(app.coming_soon)?' · скоро выйдет':''}`;
      const actions=document.createElement('div');actions.className='app-store-actions';
      if(app.is_owner){
        const update=document.createElement('button');update.className='secondary';update.textContent=app.update_pending?'Обновление на проверке':'Обновить';update.disabled=Boolean(app.update_pending);if(!app.update_pending)update.addEventListener('click',()=>openUpdateForm(app));actions.append(update);
      }
      const access=document.createElement('button');access.className='secondary';access.textContent=app.access_mode==='private'?'Сделать публичным':'Сделать приватным';access.addEventListener('click',async()=>{try{await api(`/api/app-store/apps/${encodeURIComponent(app.id)}/settings`,{method:'PATCH',body:JSON.stringify({accessMode:app.access_mode==='private'?'public':'private'})});showToast('Доступ приложения обновлён.','success');await load();}catch(e){showToast(e.message,'error');}});actions.append(access);
      const canLaunch=!Number(app.coming_soon)||d.isAdmin;
      if(canLaunch){const run=document.createElement('button');run.className='primary';run.textContent='Запустить';run.addEventListener('click',()=>launch(app.id,app.name));actions.append(run);}
      if(d.isAdmin){const soon=document.createElement('button');soon.className='secondary';soon.textContent=Number(app.coming_soon)?'Снять «Скоро выйдет»':'Отметить «Скоро выйдет»';soon.addEventListener('click',async()=>{try{await api(`/api/app-store/apps/${encodeURIComponent(app.id)}/settings`,{method:'PATCH',body:JSON.stringify({comingSoon:!Boolean(Number(app.coming_soon))})});showToast('Статус запуска обновлён.','success');await load();}catch(e){showToast(e.message,'error');}});actions.append(soon);}
      row.append(info,actions);owned.append(row);
    });
    $s('[data-store-list]').replaceChildren();
    if(!d.apps.length){const p=document.createElement('p');p.className='muted';p.textContent='Пока нет опубликованных приложений.';$s('[data-store-list]').append(p);}
    for(const app of d.apps){
      const card=document.createElement('article');card.className='app-store-card';
      const title=document.createElement('h3');title.textContent=app.name;
      const desc=document.createElement('p');desc.textContent=app.description;
      const dev=document.createElement('small');dev.textContent='Автор: @'+app.developer;
      const actions=document.createElement('div');actions.className='app-store-actions';
      const open=document.createElement('button');open.className='primary';open.textContent=Number(app.coming_soon)&&!d.isAdmin?'Скоро выйдет':'Открыть';open.disabled=Boolean(Number(app.coming_soon)&&!d.isAdmin);open.addEventListener('click',()=>launch(app.id,app.name));actions.append(open);
      if(d.isAdmin){const remove=document.createElement('button');remove.className='secondary';remove.textContent='Удалить';remove.addEventListener('click',()=>deleteStoreApp(app.id,app.name));actions.append(remove);}
      if(Number(app.coming_soon)){const soon=document.createElement('small');soon.className='app-coming-soon';soon.textContent='Скоро выйдет · запуск только для @carplk';card.append(title,soon,desc,dev,actions);}else card.append(title,desc,dev,actions);
      $s('[data-store-list]').append(card);
    }
    const mine=$s('[data-store-mine]');mine.replaceChildren();if(!d.mine.length){const p=document.createElement('p');p.className='muted';p.textContent='Заявок пока нет.';mine.append(p);}
    d.mine.forEach(item=>{const row=document.createElement('div');row.className='app-store-request';const target=item.publication_type==='site'?'на сайт':'в магазин';const status={reviewing:'Ожидает ручной проверки',pending_review:'Ожидает ручной проверки',pending_site_review:'Ожидает ручной проверки',payment_required:'Ожидает оплаты перед ручной проверкой',published:'Опубликовано в магазине',site_published:'Добавлено на сайт',rejected:'Отклонено',review_failed:'Ошибка проверки'}[item.status]||item.status;const info=document.createElement('span');info.textContent=`${item.name} — ${target}: ${status}${item.review_note?' · '+item.review_note:''}`;row.append(info);if(item.status==='payment_required'){const pay=document.createElement('button');pay.className='primary';pay.textContent=`Оплатить ${item.fee_amount|| (item.publication_type==='site'?1000:100)} монет`;pay.addEventListener('click',async()=>{pay.disabled=true;try{await api(`/api/app-store/${encodeURIComponent(item.id)}/pay`,{method:'POST'});showToast('Оплата прошла. Заявка отправлена на ручную проверку.','success');await load();}catch(e){showToast(e.message,'error');pay.disabled=false;}});row.append(pay);}mine.append(row);});
    (d.myUpdates||[]).forEach(item=>{const row=document.createElement('div');row.className='app-store-request';const labels={pending_review:'Ожидает проверки',approved:'Опубликовано',rejected:'Отклонено — предыдущая версия сохранена'};const info=document.createElement('span');info.textContent=`Обновление «${item.app_name}» (для v${item.base_version}): ${labels[item.status]||item.status}${item.review_note?' · '+item.review_note:''}`;mine.append(row);row.append(info);});
    if(d.isAdmin){$s('[data-store-review]').classList.remove('hidden');await loadReviews();await loadFeedback();}
  }catch(e){$s('[data-store-list]').textContent=e.message;}}
  async function launch(id,name){
    let layer=null,cleanupBridge=()=>{};
    try{
      const d=await api(`/api/app-store/apps/${encodeURIComponent(id)}/launch-token`,{method:'POST'});
      const frame=document.createElement('iframe');frame.className='app-store-frame';frame.setAttribute('sandbox','allow-scripts');frame.title=name;
      layer=document.createElement('div');layer.className='app-store-runner';layer.dataset.appId=String(id);
      const head=document.createElement('div');head.className='app-store-runner-head';const label=document.createElement('b');label.textContent=name;
      const close=document.createElement('button');close.textContent='Закрыть';close.addEventListener('click',()=>{cleanupBridge();layer.remove();});
      head.append(label,close);layer.append(head,frame);body.append(layer);
      cleanupBridge=attachStoreAppBridge(id,frame);layer._cleanup=cleanupBridge;
      await loadStoreAppRuntime(frame,d.url);
    }catch(e){cleanupBridge();layer?.remove();showToast(e.message,'error');}
  }
  async function loadReviews(){try{const d=await api('/api/app-store/review');const list=$s('[data-review-list]');list.replaceChildren();const entries=[...(d.apps||[]).map(app=>({...app,reviewKind:'new'})),...(d.updates||[]).map(app=>({...app,reviewKind:'update'}))];if(!entries.length){list.textContent='Нет заявок.';return;}entries.forEach(app=>{const isUpdate=app.reviewKind==='update';const card=document.createElement('article');card.className='app-store-card';const isSite=app.publication_type==='site';const h=document.createElement('h4');h.textContent=(isUpdate?'Обновление: ':'')+app.name+' · @'+app.developer;const target=document.createElement('p');target.textContent=isUpdate?`Приложение: ${app.app_id} · Обновление с v${app.base_version} · ${isSite?'встроенное приложение сайта':'магазин сообщества'} (без комиссии)`:`Запрошено: ${isSite?'добавление на сайт':'публикация в магазине'} · ${app.fee_amount} монет`;const desc=document.createElement('p');desc.textContent=app.description;const env=document.createElement('p');env.textContent='Окружение: '+app.environment;const hint=document.createElement('p');hint.className='muted';hint.textContent=isUpdate?'Скачай заявку обновления и проверь новый HTML-код. До одобрения пользователям остаётся доступна предыдущая версия.':'Скачай единый TXT-файл: в нём есть вся заявка и полный HTML-код. Проверь файл вручную, затем прими решение.';const download=document.createElement('button');download.className='secondary';download.textContent='↓ Скачать заявку (.txt)';download.addEventListener('click',()=>downloadReview(app.id,isUpdate));const actions=document.createElement('div');actions.className='app-store-actions';const approve=document.createElement('button');approve.className='primary';approve.textContent=isUpdate?'Одобрить обновление':(isSite?'Одобрить и добавить на сайт':'Одобрить и опубликовать');const reject=document.createElement('button');reject.className='secondary';reject.textContent=isUpdate?'Отклонить обновление':'Отклонить и вернуть монеты';approve.addEventListener('click',()=>decide(app.id,'approve',isUpdate));reject.addEventListener('click',()=>decide(app.id,'reject',isUpdate));actions.append(approve,reject);if(!isUpdate){const remove=document.createElement('button');remove.className='secondary';remove.textContent='Удалить заявку';remove.addEventListener('click',()=>deleteStoreApp(app.id,app.name));actions.append(remove);}card.append(h,target,desc,env,hint,download,actions);list.append(card);});}catch(e){$s('[data-review-list]').textContent=e.message;}}
  async function loadFeedback(){try{const d=await api('/api/app-store/feedback');const list=$s('[data-feedback-list]');const count=$s('[data-feedback-count]');if(count)count.textContent=d.newCount?`· ${d.newCount} новых`:'';list.replaceChildren();if(!d.feedback?.length){const p=document.createElement('p');p.className='muted';p.textContent='Пока нет идей и сообщений об ошибках.';list.append(p);return;}d.feedback.forEach(item=>{const card=document.createElement('article');card.className='app-store-card app-feedback-card'+(item.status==='new'?' is-new':'');const head=document.createElement('div');head.className='app-feedback-head';const title=document.createElement('strong');title.textContent=(item.feedback_type==='bug'?'🐞 Найден баг':'💡 Идея')+' · @'+item.author;const date=document.createElement('small');date.textContent=new Date(String(item.created_at||'').replace(' ','T')+'Z').toLocaleString('ru-RU');head.append(title,date);const message=document.createElement('p');message.className='app-feedback-message';message.textContent=item.message;const status=document.createElement('small');status.className='muted';status.textContent=item.status==='new'?'Новое':'Просмотрено';const actions=document.createElement('div');actions.className='app-store-actions';const viewed=document.createElement('button');viewed.className='secondary';viewed.textContent=item.status==='new'?'Отметить просмотренным':'Вернуть в новые';viewed.addEventListener('click',async()=>{try{await api(`/api/app-store/feedback/${encodeURIComponent(item.id)}`,{method:'PATCH',body:JSON.stringify({status:item.status==='new'?'viewed':'new'})});await loadFeedback();}catch(e){showToast(e.message,'error');}});const remove=document.createElement('button');remove.className='secondary';remove.textContent='Удалить';remove.addEventListener('click',async()=>{const accepted=await confirmDialog({title:'Удалить сообщение?',message:'Это сообщение будет удалено без возможности восстановления.',confirmText:'Удалить',danger:true});if(!accepted)return;try{await api(`/api/app-store/feedback/${encodeURIComponent(item.id)}`,{method:'DELETE'});showToast('Сообщение удалено.','success');await loadFeedback();}catch(e){showToast(e.message,'error');}});actions.append(viewed,remove);card.append(head,message,status,actions);list.append(card);});}catch(e){$s('[data-feedback-list]').textContent=e.message;}}
  $s('[data-admin-tab="requests"]').addEventListener('click',()=>{ $s('[data-admin-pane="requests"]').classList.remove('hidden');$s('[data-admin-pane="feedback"]').classList.add('hidden');$s('[data-admin-tab="requests"]').classList.add('active');$s('[data-admin-tab="feedback"]').classList.remove('active');});
  $s('[data-admin-tab="feedback"]').addEventListener('click',()=>{ $s('[data-admin-pane="feedback"]').classList.remove('hidden');$s('[data-admin-pane="requests"]').classList.add('hidden');$s('[data-admin-tab="feedback"]').classList.add('active');$s('[data-admin-tab="requests"]').classList.remove('active');loadFeedback();});
  async function downloadReview(id,isUpdate=false){try{const endpoint=isUpdate?`/api/app-store/updates/${encodeURIComponent(id)}/download`:`/api/app-store/review/${encodeURIComponent(id)}/download`;const response=await fetch(apiUrl(endpoint),{cache:'no-store',credentials:API_BASE?'omit':'same-origin',headers:API_BASE&&getStoredApiToken()?{Authorization:`Bearer ${getStoredApiToken()}`}:{}});if(!response.ok){const error=await response.json().catch(()=>({}));throw new Error(error.error||`Ошибка скачивания (${response.status})`);}const blob=await response.blob();const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=isUpdate?`app-update-${id}.txt`:`app-request-${id}.txt`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(e){showToast(e.message,'error');}}
  async function decide(id,decision,isUpdate=false){try{const endpoint=isUpdate?`/api/app-store/updates/${encodeURIComponent(id)}/review`:`/api/app-store/review/${encodeURIComponent(id)}`;const result=await api(endpoint,{method:'POST',body:JSON.stringify({decision})});showToast(isUpdate?(decision==='approve'?`Обновление опубликовано. Новая версия: v${result.version}.`:'Обновление отклонено. Предыдущая версия осталась опубликованной.'):(decision==='approve'?(result.status==='site_published'?'Приложение добавлено в меню сайта.':'Приложение опубликовано в магазине.'):'Заявка отклонена, комиссия возвращена.'),'success');await load();}catch(e){showToast(e.message,'error');}}
  $s('[data-app-target]').addEventListener('change',()=>{$s('[data-app-fee]').textContent=$s('[data-app-target]').value==='site'?'При отправке удерживается 1000 монет; при отклонении комиссия возвращается.':'При отправке удерживается 100 монет; при отклонении комиссия возвращается.';});
  $s('[data-app-file]').addEventListener('change',async event=>{const file=event.target.files?.[0];if(!file)return;try{if(!/\.html?$/i.test(file.name))throw new Error('Выбери файл с расширением .html или .htm.');if(file.size>160000)throw new Error('HTML-файл слишком большой (максимум около 80 000 символов).');const content=await file.text();if(content.length>80000)throw new Error('HTML-файл превышает лимит 80 000 символов.');$s('[data-app-html]').value=content;$s('[data-app-file-name]').textContent=`Загружен: ${file.name} · ${content.length.toLocaleString('ru-RU')} символов`;}catch(error){event.target.value='';showToast(error.message,'error');}});
  $s('[data-store-submit]').addEventListener('click',()=>{resetStoreForm();form.classList.toggle('hidden');});$s('[data-store-refresh]').addEventListener('click',load);$s('[data-app-cancel]').addEventListener('click',()=>{form.classList.add('hidden');resetStoreForm();});
  $s('[data-app-send]').addEventListener('click',async()=>{const button=$s('[data-app-send]');button.disabled=true;const isUpdate=Boolean(updateTarget);button.textContent=isUpdate?'Отправляю обновление…':'Отправляю заявку…';try{const payload={name:$s('[data-app-name]').value,description:$s('[data-app-description]').value,environment:$s('[data-app-environment]').value,html:$s('[data-app-html]').value};const result=await api(isUpdate?`/api/app-store/apps/${encodeURIComponent(updateTarget)}/update`:'/api/app-store/submit',{method:'POST',body:JSON.stringify(isUpdate?payload:{...payload,publicationType:$s('[data-app-target]').value,accessMode:$s('[data-app-access]').value})});showToast(isUpdate?'Обновление отправлено на ручную проверку. До одобрения остаётся доступна текущая версия.':(result.charged?`Заявка отправлена @carplk. Удержано ${result.fee} монет; при отклонении они вернутся.`:'Заявка отправлена на ручную проверку.'),'success');form.classList.add('hidden');$s('[data-app-name]').value='';$s('[data-app-description]').value='';$s('[data-app-environment]').value='';resetStoreForm();await load();}catch(e){showToast(e.message,'error');}finally{button.disabled=false;button.textContent=updateTarget?'Отправить обновление на проверку':'Отправить на проверку';}});
  win._cleanup=()=>{};win._refreshAppStore=load;load();
}

async function renderSiteAppWindow(win,data){
  const body=$('.window-body',win);body.style.padding='0';body.style.overflow='hidden';
  const frame=document.createElement('iframe');frame.className='app-store-frame';frame.setAttribute('sandbox','allow-scripts');frame.title=data.name||'Приложение сайта';frame.style.height='100%';body.append(frame);
  win._cleanup=attachStoreAppBridge(data.id,frame);
  try{const token=await api(`/api/app-store/apps/${encodeURIComponent(data.id)}/launch-token`,{method:'POST'});if(!win.isConnected)return;await loadStoreAppRuntime(frame,token.url);}catch(error){body.textContent=error.message;}
}

async function refreshSiteAppsMenu(){try{
  const data=await api('/api/app-store/apps');const menu=document.querySelector('#siteAppsMenu');if(!menu)return;menu.replaceChildren();
  const visible=(data.siteApps||[]).filter(item=>isAdmin||!Number(item.coming_soon));if(!visible.length){menu.classList.add('hidden');return;}menu.classList.remove('hidden');
  const divider=document.createElement('div');divider.className='menu-divider';const label=document.createElement('div');label.className='site-apps-menu-label';label.textContent='Приложения сайта';menu.append(divider,label);
  visible.forEach(item=>{
    const row=document.createElement('div');row.className='site-app-menu-row';
    const button=document.createElement('button');button.type='button';button.className='site-app-menu-item';const icon=document.createElement('span');icon.textContent='▣';const name=document.createElement('span');name.textContent=item.name;button.append(icon,name);button.addEventListener('click',()=>{openWindow('siteApp',{id:item.id,name:item.name});closeStartMenu();});row.append(button);
    if(data.isAdmin){const remove=document.createElement('button');remove.type='button';remove.className='site-app-menu-delete';remove.title='Удалить приложение';remove.textContent='×';remove.addEventListener('click',event=>{event.stopPropagation();deleteStoreApp(item.id,item.name);});row.append(remove);}
    menu.append(row);
  });
}catch{}}

function renderGames(win) {
  const body=$('.window-body',win);
  body.classList.add('games-window-body');
  body.innerHTML=`<section class="games-app"><div class="games-home"><div class="utility-hero"><span class="utility-icon">🎮</span><div><h2>Игры</h2><p>Мини-игры в одном приложении. Выбери игру, а для возврата используй кнопку «Назад».</p></div></div>
    <div class="games-grid"><button class="game-card" data-game="snake"><span>🐍</span><b>Змейка</b><small>3 режима · управление под устройство</small></button><button class="game-card" data-game="mines"><span>💣</span><b>Сапёр</b><small>Ищи безопасные клетки и ставь флажки</small></button><button class="game-card" data-game="2048"><span>🔢</span><b>2048</b><small>Соединяй одинаковые числа</small></button><button class="game-card" data-game="ttt"><span>⭕</span><b>Крестики-нолики</b><small>Бот, онлайн или вдвоём</small></button><button class="game-card" data-game="chess"><span>♟</span><b>Шахматы</b><small>Бот, онлайн или вдвоём</small></button><button class="game-card" data-game="chase"><span>◇</span><b>Догонялки 3D</b><small>Онлайн-лобби · 2–8 игроков</small></button></div></div><div class="game-stage hidden"></div></section>`;
  const home=$('.games-home',body), stage=$('.game-stage',body); let gameCleanup=()=>{};
  function goHome(){gameCleanup();gameCleanup=()=>{};stage.classList.add('hidden');stage.replaceChildren();home.classList.remove('hidden');}
  function startStage(title,icon,markup){home.classList.add('hidden');stage.classList.remove('hidden');stage.innerHTML=`<div class="game-head"><button class="secondary game-back" type="button">← Назад</button><div><span>${icon}</span><b>${title}</b></div><button class="secondary game-restart" type="button">↻ Заново</button></div><div class="game-content">${markup}</div>`;$('.game-back',stage).addEventListener('click',goHome);}
  function drawChessBoard(grid,state,legalUcis,orientation,selected,interactive,onSquare){
    const legal=Array.isArray(legalUcis)?legalUcis:[],previousPieces=Array.isArray(grid._chessPreviousPieces)?grid._chessPreviousPieces:null;grid.replaceChildren();
    for(let r=0;r<8;r++)for(let f=0;f<8;f++){
      const rank=orientation==='b'?r:7-r,file=orientation==='b'?7-f:f,index=rank*16+file;
      const squareName=ChessEngine.squareName(index),piece=state.b[index],button=document.createElement('button');
      button.type='button';button.className='chess-square '+(((rank+file)%2===0)?'dark':'light');button.dataset.square=squareName;
      if(selected===index)button.classList.add('selected');
      if(previousPieces&&previousPieces[index]!==piece)button.classList.add('piece-changed');
      const targetMoves=selected>=0?legal.filter(move=>move.slice(0,2)===ChessEngine.squareName(selected)&&move.slice(2,4)===squareName):[];
      if(targetMoves.length)button.classList.add(piece==='.'?'legal-target':'capture-target');
      const glyph={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
      if(piece!=='.'){
        button.classList.add(piece===piece.toUpperCase()?'white-piece':'black-piece');
        const image=document.createElement('span');image.className='chess-piece';image.textContent=glyph[piece];button.append(image);
        if(previousPieces&&previousPieces[index]!==piece)image.classList.add('piece-arrive');
      }
      button.setAttribute('aria-label',`${squareName}${piece==='.'?' пустая клетка':` ${piece}`}`);
      button.disabled=!interactive;button.addEventListener('click',()=>onSquare(index,legal));grid.append(button);
    }
    grid._chessPreviousPieces=state.b.slice();
  }
  function startSnake(){
    let mode='classic',timer=null,paused=false,score=0,rewardSessionPromise=null,rewardSubmitted=false,dir={x:1,y:0},next={x:1,y:0},snake=[{x:8,y:10},{x:7,y:10},{x:6,y:10}],food={x:18,y:10},obstacles=[],previousSnake=snake.map(p=>({...p})),stepStarted=0,animationFrame=0;const cols=28,rows=18,stepDuration=125;
    const touchControls=isTouchGameDevice();
    const snakeControls=touchControls?`<div class="game-pad" aria-label="Управление змейкой"><button data-dir="up" aria-label="Вверх">↑</button><div><button data-dir="left" aria-label="Влево">←</button><button data-dir="down" aria-label="Вниз">↓</button><button data-dir="right" aria-label="Вправо">→</button></div></div>`:'';
    const snakeHint=touchControls?'Управление: кнопки на экране.':'Управление: стрелки или WASD.';
    const markup=`<div class="snake-toolbar"><label>Режим<select class="snake-mode"><option value="classic">Классика</option><option value="wrap">Сквозь стены</option><option value="obstacles">Препятствия</option></select></label><b class="snake-score">Счёт: 0</b><button class="secondary snake-pause" type="button">Пауза</button></div><canvas class="snake-canvas" width="560" height="360"></canvas>${snakeControls}<p class="game-hint">${snakeHint}</p>`;
    startStage('Змейка','🐍',markup);const canvas=$('.snake-canvas',stage),ctx=canvas.getContext('2d'),scoreEl=$('.snake-score',stage),pause=$('.snake-pause',stage),modeSelect=$('.snake-mode',stage);
    function makeFood(){let p;do{p={x:Math.floor(Math.random()*cols),y:Math.floor(Math.random()*rows)}}while(snake.some(s=>s.x===p.x&&s.y===p.y)||obstacles.some(s=>s.x===p.x&&s.y===p.y));food=p;}
    function reset(){clearInterval(timer);rewardSubmitted=false;rewardSessionPromise=api('/api/games/reward/start',{method:'POST',body:JSON.stringify({gameType:'snake'})});mode=modeSelect.value;score=0;dir={x:1,y:0};next={x:1,y:0};snake=[{x:8,y:10},{x:7,y:10},{x:6,y:10}];obstacles=[];if(mode==='obstacles'){while(obstacles.length<13){const p={x:Math.floor(Math.random()*cols),y:Math.floor(Math.random()*rows)};if(p.y===10&&p.x>=5&&p.x<=10)continue;if(!obstacles.some(o=>o.x===p.x&&o.y===p.y))obstacles.push(p);}}makeFood();previousSnake=snake.map(p=>({...p}));stepStarted=0;paused=false;pause.textContent='Пауза';scoreEl.textContent='Счёт: 0';draw();timer=setInterval(tick,stepDuration);if(!animationFrame)animationFrame=requestAnimationFrame(animate);}
    function draw(){ctx.fillStyle='#111522';ctx.fillRect(0,0,560,360);ctx.strokeStyle='rgba(255,255,255,.035)';for(let x=0;x<=cols;x++) {ctx.beginPath();ctx.moveTo(x*20,0);ctx.lineTo(x*20,360);ctx.stroke();}for(let y=0;y<=rows;y++){ctx.beginPath();ctx.moveTo(0,y*20);ctx.lineTo(560,y*20);ctx.stroke();}ctx.fillStyle='#f18b9a';ctx.beginPath();ctx.arc(food.x*20+10,food.y*20+10,8,0,Math.PI*2);ctx.fill();ctx.fillStyle='#8b90ab';obstacles.forEach(p=>ctx.fillRect(p.x*20+2,p.y*20+2,16,16));const progress=stepStarted?Math.min(1,(performance.now()-stepStarted)/stepDuration):1;snake.forEach((p,i)=>{const previous=previousSnake[i]||p;let dx=p.x-previous.x,dy=p.y-previous.y;if(mode==='wrap'){if(dx>cols/2)dx-=cols;if(dx< -cols/2)dx+=cols;if(dy>rows/2)dy-=rows;if(dy< -rows/2)dy+=rows;}let x=previous.x+dx*progress,y=previous.y+dy*progress;if(mode==='wrap'){x=(x+cols)%cols;y=(y+rows)%rows;}ctx.fillStyle=i?'#86d6b2':'#b9a8ff';ctx.fillRect(x*20+1,y*20+1,18,18);});}
    function animate(){if(!stage.isConnected){animationFrame=0;return;}if(timer)draw();animationFrame=requestAnimationFrame(animate);}
    function end(){clearInterval(timer);timer=null;if(!rewardSubmitted){rewardSubmitted=true;Promise.resolve(rewardSessionPromise).then(session=>api('/api/games/reward/complete',{method:'POST',body:JSON.stringify({sessionId:session.sessionId,result:'over',score})})).then(result=>{if(result.earned)showToast(`Змейка: +${result.earned} монет`,'success');}).catch(()=>{});}ctx.fillStyle='rgba(0,0,0,.62)';ctx.fillRect(0,0,560,360);ctx.fillStyle='#fff';ctx.font='bold 25px system-ui';ctx.textAlign='center';ctx.fillText('Игра окончена',280,170);ctx.font='16px system-ui';ctx.fillText('Счёт: '+score,280,202);if(animationFrame)cancelAnimationFrame(animationFrame);animationFrame=0;}
    function tick(){if(paused)return;dir=next;let h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};if(mode==='wrap'){h.x=(h.x+cols)%cols;h.y=(h.y+rows)%rows;}else if(h.x<0||h.y<0||h.x>=cols||h.y>=rows){end();return;}if(snake.some((p,i)=>i>0&&p.x===h.x&&p.y===h.y)||obstacles.some(p=>p.x===h.x&&p.y===h.y)){end();return;}previousSnake=snake.map(p=>({...p}));snake.unshift(h);if(h.x===food.x&&h.y===food.y){score+=10;scoreEl.textContent='Счёт: '+score;makeFood();}else snake.pop();stepStarted=performance.now();draw();}
    function setDir(d){if(d==='up'&&next.y!==1)next={x:0,y:-1};if(d==='down'&&next.y!==-1)next={x:0,y:1};if(d==='left'&&next.x!==1)next={x:-1,y:0};if(d==='right'&&next.x!==-1)next={x:1,y:0};}
    const key=e=>{if(win.classList.contains('minimized')||!win.classList.contains('mobile-active'))return;const keys={ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'};const direction=keys[e.code]||({w:'up',W:'up',s:'down',S:'down',a:'left',A:'left',d:'right',D:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'}[e.key]);if(direction){e.preventDefault();setDir(direction);}};if(!touchControls)document.addEventListener('keydown',key);stage.querySelectorAll('[data-dir]').forEach(b=>b.addEventListener('click',()=>setDir(b.dataset.dir)));pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'Продолжить':'Пауза';});modeSelect.addEventListener('change',reset);$('.game-restart',stage).addEventListener('click',reset);reset();gameCleanup=()=>{clearInterval(timer);if(animationFrame)cancelAnimationFrame(animationFrame);animationFrame=0;if(!touchControls)document.removeEventListener('keydown',key);};
  }
  function startMines(){
    const size=9,mines=10;let board=[],revealed=0,flags=0,ended=false,flagMode=false,rewardSessionPromise=null,rewardSubmitted=false;
    startStage('Сапёр','💣',`<div class="mines-toolbar"><b class="mines-status">Найди ${mines} мин</b><button class="secondary mines-flag" type="button">⚑ Режим флажков: выкл.</button></div><div class="mines-board"></div><p class="game-hint">Нажми клетку, чтобы открыть. Включи режим флажков или используй правую кнопку мыши.</p>`);
    const grid=$('.mines-board',stage),status=$('.mines-status',stage),flag=$('.mines-flag',stage);let firstReveal=true;
    function placeMines(exclude){board.forEach(c=>{c.mine=false;c.n=0;});let placed=0;while(placed<mines){const i=Math.floor(Math.random()*board.length);if(i===exclude||board[i].mine)continue;board[i].mine=true;placed++;}board.forEach((c,i)=>{if(c.mine)return;const x=i%size,y=Math.floor(i/size);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx>=0&&ny>=0&&nx<size&&ny<size&&board[ny*size+nx].mine)c.n++;}});}
    function init(){rewardSubmitted=false;rewardSessionPromise=api('/api/games/reward/start',{method:'POST',body:JSON.stringify({gameType:'mines'})});board=Array.from({length:size*size},()=>({mine:false,open:false,flag:false,n:0}));revealed=0;flags=0;ended=false;flagMode=false;firstReveal=true;placeMines(-1);flag.textContent='⚑ Режим флажков: выкл.';flag.classList.remove('active');render();}
    function render(){const previousOpen=Array.isArray(grid._minePreviousOpen)?grid._minePreviousOpen:[];grid.replaceChildren();board.forEach((c,i)=>{const b=document.createElement('button');b.className='mine-cell'+(c.open?' open':'');if(c.open&&!previousOpen[i])b.classList.add('mine-just-opened');b.type='button';b.textContent=c.flag?'⚑':c.open?(c.mine?'✹':(c.n||'')):'';b.dataset.index=i;if(c.open&&c.n)b.dataset.n=c.n;b.disabled=ended||(c.open&&c.n===0);b.addEventListener('click',()=>{if(ended)return;if(flagMode){toggleFlag(i);return;}if(board[i].open){if(board[i].n)chord(i);return;}reveal(i);});b.addEventListener('dblclick',e=>{e.preventDefault();if(board[i].open&&board[i].n)chord(i);});b.addEventListener('contextmenu',e=>{e.preventDefault();toggleFlag(i);});grid.append(b);});grid._minePreviousOpen=board.map(c=>c.open);status.textContent=ended?(board.some(c=>c.mine&&c.open)?'Игра окончена — попробуй ещё раз!':'Победа! Все безопасные клетки открыты.'): `Мины: ${mines} · Флажки: ${flags}`;}
    function toggleFlag(i){if(ended||board[i].open)return;board[i].flag=!board[i].flag;flags+=board[i].flag?1:-1;render();}
    function floodReveal(starts){const queue=[...starts],queued=new Set(queue);for(let head=0;head<queue.length;head++){const k=queue[head],c=board[k];if(c.open||c.flag||c.mine)continue;c.open=true;revealed++;if(c.n===0){const x=k%size,y=Math.floor(k/size);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=size||ny>=size)continue;const ni=ny*size+nx;if(!queued.has(ni)&&!board[ni].open&&!board[ni].flag&&!board[ni].mine){queued.add(ni);queue.push(ni);}}}}if(revealed>=size*size-mines)ended=true;}
    async function claimMinesReward(){if(rewardSubmitted||!ended||board.some(c=>c.mine&&c.open)===true)return;rewardSubmitted=true;try{const session=await rewardSessionPromise;const result=await api('/api/games/reward/complete',{method:'POST',body:JSON.stringify({sessionId:session.sessionId,result:'won'})});if(result.earned)showToast(`Победа! +${result.earned} монет за ${result.reason}`,'success');}catch{/* Reward service may be unavailable; game itself remains completed. */}}
    function reveal(i){if(ended||board[i].open||board[i].flag)return;if(firstReveal){firstReveal=false;if(board[i].mine)placeMines(i);}if(board[i].mine){board[i].open=true;ended=true;board.forEach(c=>{if(c.mine)c.open=true;});render();return;}floodReveal([i]);render();if(ended)claimMinesReward();}
    function chord(i){if(ended||!board[i].open||!board[i].n)return;const x=i%size,y=Math.floor(i/size),neighbors=[];let adjacentFlags=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=size||ny>=size)continue;const ni=ny*size+nx;if(board[ni].flag)adjacentFlags++;else if(!board[ni].open)neighbors.push(ni);}if(adjacentFlags!==board[i].n)return;if(neighbors.some(ni=>board[ni].mine)){neighbors.forEach(ni=>{if(board[ni].mine)board[ni].open=true;});ended=true;board.forEach(c=>{if(c.mine)c.open=true;});render();return;}floodReveal(neighbors);render();if(ended)claimMinesReward();}
    flag.addEventListener('click',()=>{flagMode=!flagMode;flag.textContent=`⚑ Режим флажков: ${flagMode?'вкл.':'выкл.'}`;flag.classList.toggle('active',flagMode);});$('.game-restart',stage).addEventListener('click',init);init();gameCleanup=()=>{};
  }
  function start2048(){
    let board=Array(16).fill(0),score=0,rewardSessionPromise=null,rewardSubmitted=false;
    const touchControls=isTouchGameDevice();
    const mergeControls=touchControls?`<div class="merge-pad" aria-label="Управление 2048"><button data-move="up" aria-label="Вверх">↑</button><div><button data-move="left" aria-label="Влево">←</button><button data-move="down" aria-label="Вниз">↓</button><button data-move="right" aria-label="Вправо">→</button></div></div>`:'';
    const mergeHint=touchControls?'Управление: кнопки на экране.':'Управление: стрелки на клавиатуре.';
    startStage('2048','🔢',`<div class="merge-toolbar"><b class="merge-score">Счёт: 0</b><span>Объедини одинаковые числа</span></div><div class="merge-board"></div>${mergeControls}<p class="game-hint">${mergeHint}</p>`);
    const grid=$('.merge-board',stage),scoreEl=$('.merge-score',stage);
    function beginRewardSession(){rewardSubmitted=false;rewardSessionPromise=api('/api/games/reward/start',{method:'POST',body:JSON.stringify({gameType:'2048'})});}
    async function claim2048Reward(){if(rewardSubmitted)return;rewardSubmitted=true;try{const session=await rewardSessionPromise;const maxTile=Math.max(...board);const result=await api('/api/games/reward/complete',{method:'POST',body:JSON.stringify({sessionId:session.sessionId,result:'won',maxTile,score})});if(result.earned)showToast(`2048: +${result.earned} монет`,'success');}catch{/* No reward if the session could not be validated. */}}
    beginRewardSession();
    function addTile(){const empty=board.map((v,i)=>v?null:i).filter(v=>v!==null);if(empty.length)board[empty[Math.floor(Math.random()*empty.length)]]=Math.random()<.9?2:4;}
    function render(){const previous=Array.isArray(grid._mergePrevious)?grid._mergePrevious:[];grid.replaceChildren();board.forEach((v,i)=>{const cell=document.createElement('div');cell.className='merge-cell'+(v?' v'+Math.min(v,2048):'');if(v&&previous[i]!==v)cell.classList.add('tile-arrive');cell.textContent=v||'';grid.append(cell);});grid._mergePrevious=board.slice();scoreEl.textContent='Счёт: '+score;}
    function move(dir){const before=board.join(',');for(let line=0;line<4;line++){let ids=Array.from({length:4},(_,k)=>dir==='left'?line*4+k:dir==='right'?line*4+(3-k):dir==='up'?k*4+line:(3-k)*4+line);let vals=ids.map(i=>board[i]).filter(Boolean),out=[];for(let i=0;i<vals.length;i++){if(vals[i]===vals[i+1]){out.push(vals[i]*2);score+=vals[i]*2;i++;}else out.push(vals[i]);}while(out.length<4)out.push(0);ids.forEach((id,i)=>board[id]=out[i]);}if(before!==board.join(',')){addTile();render();if(!rewardSubmitted&&Math.max(...board)>=2048)claim2048Reward();}}
    const key=e=>{if(win.classList.contains('minimized')||!win.classList.contains('mobile-active'))return;const m={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};if(m[e.key]){e.preventDefault();move(m[e.key]);}};if(!touchControls)document.addEventListener('keydown',key);stage.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>move(b.dataset.move)));$('.game-restart',stage).addEventListener('click',()=>{board=Array(16).fill(0);score=0;beginRewardSession();addTile();addTile();render();});addTile();addTile();render();gameCleanup=()=>{if(!touchControls)document.removeEventListener('keydown',key);};
  }
/*
 * Догонялки 3D — расширенный клиентский фрагмент.
 * Совместим с оболочкой Чата: startChaseLobby(), startChaseGame(roomId),
 * маршруты /api/games/chase/* и формат JSON не менялись.
 *
 * Оболочка предоставляет: $, stage, api(), startStage(), gameCleanup,
 * goHome(), showToast(), escapeHTML(), isTouchGameDevice(), при необходимости window.THREE.
 */

function chaseClamp(v, a, b){ return Math.max(a, Math.min(b, v)); }
function chaseLerp(a, b, t){ return a + (b - a) * t; }
function chaseLerpAngle(a, b, t){
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
function chaseHash(id){
  const s = String(id);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function chaseColorFromId(id){
  const palette = [0x2f9d78, 0xd0893a, 0x6d63d6, 0x3b86c8, 0xc45d86, 0x6aaa3a, 0xb86b4a, 0x3aa0a8];
  return palette[chaseHash(id) % palette.length];
}
function chaseRng(seed){
  let a = seed >>> 0;
  return function(){
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function chaseRadial(x, y, dz){
  const m = Math.hypot(x, y);
  if (m < dz || m === 0) return { x: 0, y: 0 };
  const s = ((m - dz) / (1 - dz)) / m;
  return { x: x * s, y: y * s };
}
function chaseFormatTime(sec){
  sec = Math.max(0, Math.floor(Number(sec) || 0));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function chaseDetectQuality(touch){
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 8;
  const save = !!(navigator.connection && navigator.connection.saveData);
  const small = Math.min(screen.width || 1280, screen.height || 800) < 720;
  if (save || cores <= 2) return 'low';
  if ((touch || small) && (cores <= 4 || mem <= 3)) return 'low';
  if (touch || small) return 'med';
  return 'high';
}
function chaseLoadThree(){
  if (window.THREE) return Promise.resolve(window.THREE);
  if (window.__chaseThreePromise) return window.__chaseThreePromise;
  window.__chaseThreePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/three@0.160.0/build/three.min.js';
    script.async = true;
    script.onload = () => window.THREE ? resolve(window.THREE) : reject(new Error('3D-движок недоступен. Проверь подключение к интернету.'));
    script.onerror = () => { window.__chaseThreePromise = null; reject(new Error('Не удалось загрузить 3D-движок. Проверь подключение к интернету.')); };
    document.head.append(script);
  });
  return window.__chaseThreePromise;
}
function chaseRoundRect(g, x, y, w, h, r){
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
function chaseNameSprite(T, text){
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  const label = String(text || 'Игрок').slice(0, 16);
  g.clearRect(0, 0, 256, 64);
  g.font = '600 28px system-ui, sans-serif';
  const tw = Math.min(236, Math.ceil(g.measureText(label).width + 28));
  const x = (256 - tw) / 2;
  g.fillStyle = 'rgba(14, 22, 30, 0.62)';
  chaseRoundRect(g, x, 10, tw, 42, 14);
  g.fill();
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 128, 32);
  const tex = new T.CanvasTexture(c);
  tex.needsUpdate = true;
  if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearFilter;
  tex.magFilter = T.LinearFilter;
  const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  mat.userData.unique = true;
  const sprite = new T.Sprite(mat);
  sprite.scale.set(2.15, 0.54, 1);
  sprite.position.y = 2.22;
  return sprite;
}
function chaseCreateAudio(){
  let ctx = null, master = null, muted = false, dead = false, noiseBuf = null;
  const timers = [];
  try { muted = sessionStorage.getItem('chase-muted') === '1'; } catch (e) {}
  function ensure(){
    if (dead || muted) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx){
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.2;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function env(peak, dur){
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.03, dur));
    g.connect(master);
    return g;
  }
  function tone(freq, dur, type, peak, slideTo){
    if (!ensure()) return;
    const o = ctx.createOscillator();
    o.type = type || 'sine';
    const t = ctx.currentTime;
    o.frequency.setValueAtTime(Math.max(1, freq), t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    o.connect(env(peak, dur));
    o.start(t);
    o.stop(t + dur + 0.03);
  }
  function noise(dur, peak, freq){
    if (!ensure()) return;
    if (!noiseBuf){
      const len = Math.floor(ctx.sampleRate * 0.2);
      noiseBuf = ctx.createBuffer(1, Math.max(1, len), ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let s = 0x1234567;
      for (let i = 0; i < data.length; i++){
        s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
        data[i] = (s / 4294967296) * 2 - 1;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 700;
    const g = env(peak, dur);
    src.connect(filter);
    filter.connect(g);
    src.start();
    src.stop(ctx.currentTime + dur + 0.02);
  }
  function later(ms, fn){
    const id = setTimeout(() => { if (!dead) fn(); }, ms);
    timers.push(id);
  }
  return {
    resume(){ ensure(); },
    isMuted(){ return muted; },
    setMuted(v){
      muted = !!v;
      try { sessionStorage.setItem('chase-muted', muted ? '1' : '0'); } catch (e) {}
      if (master) master.gain.value = muted ? 0 : 0.2;
      if (!muted) ensure();
    },
    step(){ noise(0.045, 0.04, 360); },
    jump(){ tone(200, 0.12, 'sine', 0.07, 540); },
    boing(){ tone(165, 0.2, 'triangle', 0.1, 780); },
    land(){ noise(0.07, 0.08, 210); tone(90, 0.06, 'sine', 0.045); },
    tick(){ tone(880, 0.055, 'square', 0.03); },
    heart(){ tone(62, 0.08, 'sine', 0.055); },
    caught(){ tone(300, 0.1, 'sawtooth', 0.045); later(90, () => tone(180, 0.16, 'triangle', 0.05)); },
    success(){ tone(523, 0.09, 'sine', 0.06); later(85, () => tone(659, 0.09, 'sine', 0.055)); later(170, () => tone(784, 0.15, 'sine', 0.05)); },
    finish(){ [523, 659, 784, 1046].forEach((f, i) => later(i * 105, () => tone(f, 0.16, 'sine', 0.06))); },
    dispose(){
      dead = true;
      timers.forEach(clearTimeout);
      if (ctx){ const c = ctx; ctx = null; c.close().catch(() => {}); }
    }
  };
}
function chaseInjectStyles(){
  if (document.getElementById('chase-enhanced-styles')) return;
  const style = document.createElement('style');
  style.id = 'chase-enhanced-styles';
  style.textContent = [
    '.chase-v2,.chase-v2 *{box-sizing:border-box}',
    '.chase-lobby.chase-v2{width:100%;max-width:720px;margin:0 auto;padding:10px 12px calc(12px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}',
    '.chase-v2 .chase-lobby-top{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}',
    '.chase-v2 .chase-lobby-top p{flex:1 1 100%;margin:0;line-height:1.4}',
    '.chase-v2 .chase-lobby-top label{flex:1 1 140px;display:flex;flex-direction:column;gap:4px;font-size:13px}',
    '.chase-v2 .chase-max,.chase-v2 .chase-duration,.chase-v2 .chase-code{min-height:44px;width:100%;border-radius:12px;padding:8px 10px}',
    '.chase-v2 .chase-create{flex:1 1 180px;min-height:48px}',
    '.chase-v2 .chase-rooms-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px}',
    '.chase-v2 .chase-rooms{display:flex;flex-direction:column;gap:8px;max-height:min(42vh,380px);max-height:min(42dvh,380px);overflow:auto;-webkit-overflow-scrolling:touch}',
    '.chase-v2 .chase-room-row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:14px;border:1px solid color-mix(in srgb, currentColor 14%, transparent);background:color-mix(in srgb, currentColor 6%, transparent)}',
    '.chase-v2 .chase-room-info{min-width:0;display:flex;flex-direction:column;gap:3px;flex:1}',
    '.chase-v2 .chase-room-info b,.chase-v2 .chase-room-info small{overflow-wrap:anywhere}',
    '.chase-v2 .chase-cap-track{display:block;height:5px;border-radius:99px;background:color-mix(in srgb, currentColor 12%, transparent);overflow:hidden;margin-top:4px}',
    '.chase-v2 .chase-cap{display:block;height:100%;background:#3d9a68;border-radius:inherit}',
    '.chase-v2 .chase-join-form{display:flex;gap:8px;flex-wrap:wrap;margin:0}',
    '.chase-v2 .chase-join-form .chase-code{flex:1 1 160px}',
    '.chase-v2 .chase-join-form button{min-height:44px}',
    '.chase-v2 .game-hint{font-size:12.5px;line-height:1.35;margin:0}',
    '.chase-v2 .chase-lobby-status{min-height:1.2em;margin:0;font-size:13px}',
    '@media (max-width:640px){.chase-v2 .chase-join-form,.chase-v2 .chase-room-row{flex-direction:column;align-items:stretch}.chase-v2 .chase-create,.chase-v2 .chase-join-form button,.chase-v2 .chase-room-row button{width:100%}}',
    '.chase-game-content.chase-v2{width:100%;max-width:1100px;margin:0 auto;padding-bottom:calc(8px + env(safe-area-inset-bottom))}',
    '.chase-v2 .chase-game-toolbar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:2px 0 8px}',
    '.chase-v2 .chase-state-wrap{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 180px}',
    '.chase-v2 .chase-state{display:block;overflow-wrap:anywhere;font-size:14px;line-height:1.3}',
    '.chase-v2 .chase-toolbar-actions{display:flex;flex-wrap:wrap;gap:6px}',
    '.chase-v2 .chase-toolbar-actions button{min-height:40px}',
    '.chase-v2 .chase-size-control{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.9}',
    '.chase-v2 .chase-size-select{min-height:38px;max-width:150px;border-radius:9px;padding:5px 8px}',
    '@media (pointer:coarse),(max-width:700px){.chase-v2 .chase-size-control{display:none}}',
    '.chase-v2 .chase-stamina{height:7px;width:min(240px,52vw);border-radius:99px;overflow:hidden;background:color-mix(in srgb, currentColor 14%, transparent)}',
    '.chase-v2 .chase-stamina i{display:block;height:100%;width:100%;background:linear-gradient(90deg,#2fba78,#e0d36a)}',
    '.chase-v2 .chase-stamina.is-low i{background:#e15b5b}',
    '.chase-v2 .chase-canvas-wrap{position:relative;width:100%;height:min(48vh,540px);height:min(48dvh,540px);min-height:180px;border-radius:16px;overflow:hidden;background:#8eb6d4;touch-action:none}',
    '@media (max-height:720px){.chase-v2 .chase-canvas-wrap{height:min(40vh,420px);height:min(40dvh,420px);min-height:160px}}',
    '.chase-v2 .chase-canvas{width:100%!important;height:100%!important;display:block!important;touch-action:none!important}',
    '.chase-v2 .chase-minimap{position:absolute;right:8px;bottom:8px;width:98px;height:98px;border-radius:12px;border:1px solid rgba(255,255,255,.35);background:rgba(10,20,16,.45);pointer-events:none}',
    '@media (max-width:380px){.chase-v2 .chase-minimap{width:74px;height:74px}}',
    '.chase-v2 .chase-banner{position:absolute;left:50%;top:10px;transform:translateX(-50%);max-width:92%;padding:6px 12px;border-radius:999px;background:rgba(12,18,26,.72);color:#fff;font-size:13px;text-align:center;pointer-events:none;line-height:1.3}',
    '.chase-v2 .chase-banner.is-urgent{background:#9d2436}',
    '.chase-v2 .chase-teach{position:absolute;left:8px;right:8px;bottom:8px;text-align:center;color:#fff;font-size:12.5px;line-height:1.35;background:rgba(10,16,22,.56);border-radius:10px;padding:6px 8px;pointer-events:none}',
    '.chase-v2 .chase-tracker{position:absolute;left:50%;top:46px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:1px;pointer-events:none;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.65);font-size:12px}',
    '.chase-v2 .chase-tracker-arrow{font-size:16px;line-height:1;display:block}',
    '.chase-v2 .chase-vignette,.chase-v2 .chase-flash{position:absolute;inset:0;pointer-events:none}',
    '.chase-v2 .chase-vignette{opacity:0;transition:opacity .25s;background:radial-gradient(circle at center, transparent 42%, rgba(168,32,52,.48) 100%)}',
    '.chase-v2 .chase-canvas-wrap.is-tagged .chase-vignette{opacity:1}',
    '.chase-v2 .chase-flash{opacity:0}',
    '.chase-v2 .chase-flash.is-bad{animation:chaseFlashBad .45s ease}',
    '.chase-v2 .chase-flash.is-good{animation:chaseFlashGood .45s ease}',
    '@keyframes chaseFlashBad{0%{opacity:.5;background:#d94e61}100%{opacity:0}}',
    '@keyframes chaseFlashGood{0%{opacity:.4;background:#86f0c2}100%{opacity:0}}',
    '@media (prefers-reduced-motion:reduce){.chase-v2 .chase-flash.is-bad,.chase-v2 .chase-flash.is-good{animation:none}}',
    '.chase-v2 .chase-mobile-control-dock{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;padding:8px 2px calc(4px + env(safe-area-inset-bottom));touch-action:none;user-select:none;-webkit-user-select:none}',
    '.chase-v2 .chase-joystick{width:132px;height:128px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:4px;touch-action:none}',
    '.chase-v2 .chase-joystick-base{width:112px;height:112px;border-radius:50%;position:relative;touch-action:none;background:radial-gradient(circle at 50% 42%, color-mix(in srgb, #fff 55%, transparent), color-mix(in srgb, currentColor 18%, transparent));border:2px solid color-mix(in srgb, currentColor 28%, transparent)}',
    '.chase-v2 .chase-joystick-stick{position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:50%;background:#fff;box-shadow:0 6px 14px rgba(0,0,0,.25)}',
    '.chase-v2 .chase-joystick-caption{font-size:10px;letter-spacing:.08em;opacity:.7}',
    '.chase-v2 .chase-action-pad{display:flex;flex-direction:column;align-items:center;gap:8px;touch-action:none}',
    '.chase-v2 .chase-run-toggle{min-width:112px;min-height:48px;border-radius:999px;touch-action:none}',
    '.chase-v2 .chase-run-toggle.is-active{background:color-mix(in srgb, #2fba78 38%, transparent)}',
    '.chase-v2 .chase-jump{width:84px;height:84px;border-radius:50%;font-weight:700;touch-action:none}',
    '.chase-v2 .chase-jump.is-active{transform:scale(.96)}',
    '.chase-v2 .chase-player-list{display:flex;flex-wrap:wrap;gap:6px;max-height:84px;overflow:auto;margin-top:8px}',
    '.chase-v2 .chase-player-chip{display:inline-flex;align-items:center;padding:4px 8px;border-radius:999px;font-size:12px;line-height:1.3;border:1px solid color-mix(in srgb, currentColor 14%, transparent);background:color-mix(in srgb, currentColor 6%, transparent)}',
    '.chase-v2 .chase-player-chip.tagged{background:color-mix(in srgb, #d94e61 24%, transparent)}',
    '.chase-v2 .chase-player-chip.is-me{outline:1px solid color-mix(in srgb, currentColor 35%, transparent)}',
    '.chase-v2 button:focus-visible,.chase-v2 select:focus-visible,.chase-v2 input:focus-visible{outline:2px solid #2f6fed;outline-offset:2px}'
  ].join('');
  document.head.append(style);
}
function chaseBuzz(ms){
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {}
}
function chaseCapture(el, id){
  try { if (el && el.setPointerCapture) el.setPointerCapture(id); } catch (e) {}
}

/**
 * Расширенная карта:
 * - edge = 112 (полный мир ~224x224)
 * - панельные дома (panels): подъезд со входом, лестничные марши + площадки, этажи, выход на крышу
 * - батуты (trampolines): круглые и прямоугольные батуты с упругим отскоком
 * - домики, здания с открытым входом (walks), пруд с мостиком, спортплощадка, дворы
 */
function chaseMapData(){
  return {
    edge: 112,
    houses: [
      { x: -31, z: -28, w: 8, d: 8, color: 0xd8c4a0 },
      { x: -19, z: -34, w: 7, d: 8, color: 0xc5d6cb },
      { x: -33, z: -13, w: 8, d: 7, color: 0xd8b1a4 },
      { x: -18, z: -17, w: 7, d: 7, color: 0xe0d5b3 },
      { x: -86, z: -26, w: 9, d: 8, color: 0xd2c39e },
      { x: -86, z: 24, w: 9, d: 9, color: 0xb9cfc4 },
      { x: 86, z: 22, w: 9, d: 8, color: 0xd9b5a6 }
    ],
    walks: [
      { x: -57, z: -35, w: 13, d: 11, color: 0xd9c4a0, kind: 'shop' },
      { x: -57, z: 3, w: 14, d: 12, color: 0xc7d6ce, kind: 'cafe' },
      { x: 55, z: -49, w: 14, d: 12, color: 0xd8c2ac, kind: 'home' },
      { x: 55, z: -13, w: 13, d: 11, color: 0xd7d3bb, kind: 'library' },
      { x: 56, z: 28, w: 14, d: 12, color: 0xd2c7df, kind: 'home' },
      { x: 18, z: 61, w: 13, d: 11, color: 0xe0c5a8, kind: 'shop' },
      { x: -64, z: 76, w: 14, d: 12, color: 0xc5d4c8, kind: 'cafe' },
      { x: 66, z: -84, w: 14, d: 12, color: 0xdec7ad, kind: 'shop' }
    ],
    panels: [
      // Панелька 1: 3 этажа + крыша, вход с юга (+Z), лестница поднимает на 1-й, 2-й этажи и крышу
      { x: -24, z: 72, w: 23, d: 18, floors: 4, floorH: 3.1, color: 0xb7c3cc, accent: 0x6b8299, entrySide: 'south' },
      // Панелька 2: 3 этажа + крыша, вход с севера (-Z)
      { x: 84, z: -56, w: 19, d: 23, floors: 4, floorH: 3.1, color: 0xc8c2b6, accent: 0x7a7468, entrySide: 'north' },
      // Панелька 3: 4 этажа + крыша в северо-западном квартале, вход с юга (+Z)
      { x: -84, z: -72, w: 23, d: 18, floors: 5, floorH: 3.0, color: 0xb3c4be, accent: 0x5c7d74, entrySide: 'south' }
    ],
    trampolines: [
      { x: -12, z: 12, r: 2.3, bounce: 15.5, color: 0x2ec4b6 },
      { x: -18, z: 12, r: 2.0, bounce: 13.8, color: 0xff9f1c },
      { x: -15, z: 18, r: 2.5, bounce: 17.0, color: 0x3a86ff },
      { x: 48, z: 6, r: 2.4, bounce: 16.0, color: 0xff595e },
      { x: -56, z: 46, r: 2.4, bounce: 16.0, color: 0x8ac926 },
      { x: 14, z: -54, r: 2.3, bounce: 15.5, color: 0xffca3a },
      { x: 76, z: 74, r: 2.6, bounce: 17.5, color: 0x9b5de5 }
    ],
    lamps: [
      [-9, 0], [9, 0], [0, -9], [0, 9], [-30, 1], [8, 30],
      [-70, -10], [-70, 40], [70, -30], [70, 35], [0, 70], [-42, 22], [42, -22],
      [-86, 0], [86, 0], [0, -86], [0, 86], [-24, 58], [72, -56], [-84, -56]
    ],
    benches: [
      [-7, 8], [7, -8], [8, 8], [-8, -8], [-36, -20], [36, 18],
      [-14, 56], [56, 46], [-64, -56], [24, 86]
    ],
    posts: [[17, -19], [35, -19], [17, -37], [35, -37]]
  };
}

async function startChaseLobby(){
  chaseInjectStyles();
  startStage('Догонялки 3D', '◇', `<section class="chase-lobby chase-v2"><div class="chase-lobby-top"><p>Создай комнату или присоединись к другим игрокам. Когда соберутся хотя бы двое, начнутся догонялки.</p><label>Игроков максимум<select class="chase-max"><option>2</option><option>3</option><option>4</option><option>5</option><option>6</option><option>7</option><option selected>8</option></select></label><label>Время раунда<select class="chase-duration"><option value="60">1 минута</option><option value="120">2 минуты</option><option value="180" selected>3 минуты</option><option value="300">5 минут</option><option value="600">10 минут</option></select></label><button class="primary chase-create" type="button">Создать лобби</button></div><div class="chase-rooms-head"><b>Открытые комнаты</b><small class="chase-lobby-meta muted"></small></div><div class="chase-rooms"><small class="muted">Загружаю лобби…</small></div><form class="chase-join-form"><input class="chase-code" maxlength="8" placeholder="Код комнаты" autocomplete="off" enterkeyhint="go"><button class="secondary" type="submit">Войти по коду</button></form><p class="game-hint">На компьютере: WASD или стрелки, Shift — бег, пробел — прыжок. На телефоне: джойстик, кнопки «Бег» и «Прыжок» можно держать одновременно. Камера — жест по полю.</p><p class="chase-lobby-status" aria-live="polite"></p></section>`);
  const restart = $('.game-restart', stage);
  if (restart) restart.classList.add('hidden');
  const rooms = $('.chase-rooms', stage);
  const status = $('.chase-lobby-status', stage);
  const meta = $('.chase-lobby-meta', stage);
  const createBtn = $('.chase-create', stage);
  let timer = null, loading = false, joining = false, lastSig = '';
  function stop(){ if (timer){ clearInterval(timer); timer = null; } }
  async function load(){
    if (loading) return;
    loading = true;
    try {
      const d = await api('/api/games/chase/lobby');
      const list = d.rooms || [];
      const sig = JSON.stringify(list);
      if (sig !== lastSig){
        lastSig = sig;
        rooms.replaceChildren();
        if (!list.length){
          const p = document.createElement('p');
          p.className = 'muted';
          p.textContent = 'Открытых лобби пока нет.';
          rooms.append(p);
        }
        list.forEach(room => {
          const row = document.createElement('div');
          row.className = 'chase-room-row';
          const info = document.createElement('div');
          info.className = 'chase-room-info';
          const title = document.createElement('b');
          title.innerHTML = 'Комната ' + escapeHTML(String(room.id ?? ''));
          const small = document.createElement('small');
          const mins = Math.round((Number(room.duration_seconds) || 0) / 60);
          small.innerHTML = (room.players || 0) + '/' + (room.max_players || 0) + ' игроков · ' + mins + ' мин · @' + escapeHTML(String(room.host || '—'));
          const track = document.createElement('span');
          track.className = 'chase-cap-track';
          const bar = document.createElement('i');
          bar.className = 'chase-cap';
          const max = Number(room.max_players) || 1;
          bar.style.width = chaseClamp(Math.round((Number(room.players) || 0) / max * 100), 0, 100) + '%';
          track.append(bar);
          info.append(title, small, track);
          const join = document.createElement('button');
          join.type = 'button';
          join.className = 'secondary';
          const full = max > 0 && Number(room.players) >= max;
          join.disabled = full;
          join.textContent = full ? 'Мест нет' : 'Присоединиться';
          join.addEventListener('click', () => joinRoom(room.id));
          row.append(info, join);
          rooms.append(row);
        });
      }
      if (meta){
        const people = list.reduce((s, r) => s + (Number(r.players) || 0), 0);
        meta.textContent = list.length ? (list.length + ' комн. · ' + people + ' в игре') : '';
      }
      if (status) status.textContent = '';
    } catch (e) {
      if (status) status.textContent = e.message || 'Не удалось загрузить лобби';
    } finally {
      loading = false;
    }
  }
  async function joinRoom(id){
    if (joining || !id) return;
    joining = true;
    try {
      await api('/api/games/chase/rooms/' + encodeURIComponent(id) + '/join', { method: 'POST' });
      stop();
      startChaseGame(id);
    } catch (e) {
      joining = false;
      createBtn.disabled = false;
      showToast(e.message || 'Не удалось войти', 'error');
    }
  }
  createBtn.addEventListener('click', async () => {
    if (createBtn.disabled) return;
    createBtn.disabled = true;
    try {
      const d = await api('/api/games/chase/rooms', { method: 'POST', body: JSON.stringify({ maxPlayers: Number($('.chase-max', stage).value), durationSeconds: Number($('.chase-duration', stage).value) }) });
      joinRoom(d.id);
    } catch (e) {
      createBtn.disabled = false;
      showToast(e.message || 'Не удалось создать комнату', 'error');
    }
  });
  $('.chase-join-form', stage).addEventListener('submit', e => {
    e.preventDefault();
    const id = $('.chase-code', stage).value.trim().toUpperCase();
    if (id) joinRoom(id);
  });
  const codeInput = $('.chase-code', stage);
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase(); });
  load();
  timer = setInterval(load, 3000);
  gameCleanup = () => { stop(); };
}

async function startChaseGame(roomId){
  chaseInjectStyles();
  const touch = isTouchGameDevice();
  const quality = chaseDetectQuality(touch);
  const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const controls = touch ? `<div class="chase-mobile-control-dock" aria-label="Мобильное управление"><div class="chase-joystick" data-chase-joystick role="application" aria-label="Джойстик движения"><div class="chase-joystick-base"><span class="chase-joystick-stick"></span></div><span class="chase-joystick-caption">ДВИЖЕНИЕ</span></div><div class="chase-action-pad"><button type="button" class="chase-run-toggle" data-chase-action="run" aria-pressed="false">Бег: выкл</button><button type="button" class="chase-jump" data-chase-action="jump">Прыжок</button></div></div>` : '';
  const hint = touch
    ? 'Джойстик — движение, «Бег» и «Прыжок» справа. Прыгай на батуты и поднимайся по лестницам в панельках до крыши!'
    : 'WASD/стрелки — движение, Shift — бег, Space — прыжок. Заходи в подъезды панелек, поднимайся по лестницам на крышу и прыгай на батутах!';
  startStage('Догонялки 3D', '◇', `<div class="chase-game-toolbar"><div class="chase-state-wrap"><b class="chase-state">Подключение…</b><div class="chase-stamina" hidden><i></i></div></div><div class="chase-toolbar-actions"><label class="chase-size-control">Размер игры <select class="chase-size-select" aria-label="Размер окна игры"><option value="compact">Компактный</option><option value="normal" selected>Обычный</option><option value="large">Большой</option><option value="wide">На весь экран</option></select></label><button type="button" class="secondary chase-mute">Звук</button><button type="button" class="secondary chase-copy">Код</button><button type="button" class="secondary chase-leave">Покинуть</button></div></div><div class="chase-canvas-wrap"><canvas class="chase-canvas"></canvas><canvas class="chase-minimap" width="160" height="160" aria-hidden="true"></canvas><div class="chase-banner" hidden></div><div class="chase-tracker" hidden><span class="chase-tracker-arrow">▲</span><span class="chase-tracker-label"></span></div><div class="chase-teach"></div><div class="chase-vignette"></div><div class="chase-flash"></div></div>${controls}<div class="chase-player-list"></div><p class="game-hint chase-hint">${hint}</p>`);
  const content = $('.game-content', stage);
  if (content) content.classList.add('chase-game-content', 'chase-v2');
  const restart = $('.game-restart', stage);
  if (restart) restart.classList.add('hidden');
  const canvas = $('.chase-canvas', stage);
  const canvasWrap = $('.chase-canvas-wrap', stage);
  const sizeSelect = $('.chase-size-select', stage);
  if (sizeSelect && !touch){
    const sizes = { compact: ['900px','42vh'], normal: ['1100px','52vh'], large: ['1400px','64vh'], wide: ['none','72vh'] };
    sizeSelect.addEventListener('change', () => {
      const preset = sizes[sizeSelect.value] || sizes.normal;
      if (content){ content.style.maxWidth = preset[0]; content.style.width = sizeSelect.value === 'wide' ? '100%' : '100%'; }
      canvasWrap.style.height = 'min(' + preset[1] + ', 760px)';
      requestAnimationFrame(() => { if (renderer && camera){ const w=Math.max(1,canvas.clientWidth||640), h=Math.max(1,canvas.clientHeight||360); renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); } });
    });
  }
  const stateEl = $('.chase-state', stage);
  const list = $('.chase-player-list', stage);
  const banner = $('.chase-banner', stage);
  const teach = $('.chase-teach', stage);
  const tracker = $('.chase-tracker', stage);
  const trackerArrow = $('.chase-tracker-arrow', stage);
  const trackerLabel = $('.chase-tracker-label', stage);
  const staminaEl = $('.chase-stamina', stage);
  const minimap = $('.chase-minimap', stage);
  const flashEl = $('.chase-flash', stage);
  const minimapCtx = minimap.getContext('2d');
  stateEl.setAttribute('aria-live', 'polite');
  if (teach) teach.textContent = 'Большой город: заходи в панельки, иди по лестницам на крышу и прыгай на батутах!';
  let renderer = null, scene = null, camera = null, raf = 0, poll = null, moveTimer = null, resizeObserver = null, teachTimer = 0;
  let players = [], x = 0, z = 0, y = 0, rotation = 0, cameraYaw = 0.4, targetYaw = 0.4, cameraPitch = 0.46, targetPitch = 0.46;
  let verticalVelocity = 0, dead = false, cleaned = false, hasInitialPosition = false, moveInFlight = false, refreshInFlight = false;
  let lastFrame = 0, draggingCamera = false, lastPointerX = 0, lastPointerY = 0, joystickX = 0, joystickY = 0, joystickPointerId = null;
  let mobileSprintHold = false, mobileSprintLock = false, runPointer = null, sprintDownAt = 0;
  let vx = 0, vz = 0, stamina = 100, jumpBuffer = 0, coyote = 0, wasAir = false, camShake = 0, camSnap = true, fovBlend = 0;
  let roundOver = false, roomStatus = '', roundFinishedNotified = false, meIsTagged = false, heartAcc = 0, miniAcc = 0;
  let seenTag = false, prevTagId = '', prevMeTag = false, lastBeepSec = -1, fancy = quality !== 'low', renderPaused = false;
  let fpsFrames = 0, fpsSamples = 0, fpsAccum = 0, fpsChecked = false, padJumpWas = false;
  let freePoint = (px, pz) => ({ x: px, z: pz });
  const keys = { forward: false, backward: false, left: false, right: false, sprint: false };
  /**
   * obstacles:
   * - circle: { type: 'circle', x, z, r, minY, maxY }
   * - box:    { type: 'box', x, z, hx, hz, minY, maxY }
   * surfaces:
   * - { x, z, hx, hz, topY, bottomY }
   * ramps (лестничные марши):
   * - { x, z, hx, hz, y0, y1, axis: 'x' | 'z', dir: 1 | -1 }
   * trampolines:
   * - { x, z, r, bounce, padMesh, springAnim }
   */
  // Радиус физического хитбокса игрока при столкновениях с окружением.
  // Дистанция передачи роли водящего задаётся сервером отдельно и не меняется.
  const PLAYER_HITBOX_RADIUS = 0.32;
  const obstacles = [];
  const surfaces = [];
  const ramps = [];
  const trampolines = [];
  const meshes = new Map();
  const drift = [];
  const audio = chaseCreateAudio();
  const mapData = chaseMapData();
  const edge = mapData.edge || 112;
  const worldSpan = edge * 2;
  let lakeMesh = null, fountainMesh = null, points = null, pGeo = null, pPos = null, pVel = null, pLife = null, pCursor = 0;
  const KEYMAP = { ArrowUp: 'forward', KeyW: 'forward', ArrowDown: 'backward', KeyS: 'backward', ArrowLeft: 'right', KeyA: 'right', ArrowRight: 'left', KeyD: 'left', ShiftLeft: 'sprint', ShiftRight: 'sprint' };

  function hideTeach(){ if (teach && teach.isConnected) teach.hidden = true; if (teachTimer){ clearTimeout(teachTimer); teachTimer = 0; } }
  function syncMute(){
    const btn = $('.chase-mute', stage);
    if (!btn) return;
    btn.textContent = audio.isMuted() ? 'Без звука' : 'Звук';
    btn.setAttribute('aria-pressed', audio.isMuted() ? 'true' : 'false');
  }
  function syncSprint(){
    const runButton = stage.querySelector('.chase-run-toggle');
    if (!runButton) return;
    const on = mobileSprintHold || mobileSprintLock;
    runButton.setAttribute('aria-pressed', mobileSprintLock ? 'true' : 'false');
    runButton.classList.toggle('is-active', on);
    runButton.textContent = mobileSprintLock ? 'Бег: вкл' : (mobileSprintHold ? 'Бег…' : 'Бег: выкл');
  }
  function clearControls(){
    keys.forward = keys.backward = keys.left = keys.right = keys.sprint = false;
    joystickX = 0; joystickY = 0; joystickPointerId = null; mobileSprintHold = false; mobileSprintLock = false; runPointer = null;
    const stick = stage.querySelector('.chase-joystick-stick');
    if (stick) stick.style.transform = 'translate(0px, 0px)';
    const jumpButton = stage.querySelector('.chase-jump');
    if (jumpButton) jumpButton.classList.remove('is-active');
    syncSprint();
  }
  function onWindowBlur(){ clearControls(); }
  function onVisibilityChange(){
    if (document.hidden){
      clearControls();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      renderPaused = true;
    } else if (renderPaused && !dead){
      renderPaused = false;
      lastFrame = performance.now();
      animate(lastFrame);
    }
  }
  function endJoystickListeners(){
    window.removeEventListener('pointermove', onJoyMove);
    window.removeEventListener('pointerup', onJoyEnd);
    window.removeEventListener('pointercancel', onJoyEnd);
  }
  function onJoyMove(e){
    if (joystickPointerId === null || e.pointerId !== joystickPointerId) return;
    e.preventDefault();
    const joystick = stage.querySelector('[data-chase-joystick]');
    const stick = stage.querySelector('.chase-joystick-stick');
    if (!joystick) return;
    const base = joystick.querySelector('.chase-joystick-base') || joystick;
    const rect = base.getBoundingClientRect();
    const radius = Math.max(24, Math.min(rect.width, rect.height) * 0.36);
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy) || 1;
    if (dist > radius){ dx = dx / dist * radius; dy = dy / dist * radius; }
    const n = chaseRadial(dx / radius, dy / radius, 0.14);
    joystickX = n.x; joystickY = n.y;
    if (stick) stick.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
  }
  function onJoyEnd(e){
    if (joystickPointerId === null || (e && e.pointerId !== undefined && e.pointerId !== joystickPointerId)) return;
    joystickPointerId = null; joystickX = 0; joystickY = 0;
    endJoystickListeners();
    const stick = stage.querySelector('.chase-joystick-stick');
    if (stick) stick.style.transform = 'translate(0px, 0px)';
  }
  function flash(kind){
    if (!flashEl || reducedMotion) return;
    flashEl.classList.remove('is-good', 'is-bad');
    void flashEl.offsetWidth;
    flashEl.classList.add(kind === 'good' ? 'is-good' : 'is-bad');
  }
  function disposePlayer(m){
    m.traverse(obj => {
      const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
      mats.forEach(mat => {
        if (mat && mat.userData && mat.userData.unique){
          if (mat.map) mat.map.dispose();
          mat.dispose();
        }
      });
    });
    if (scene) scene.remove(m);
  }
  function cleanup(){
    if (cleaned) return;
    cleaned = true;
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    if (poll) clearInterval(poll);
    if (moveTimer) clearInterval(moveTimer);
    if (teachTimer) clearTimeout(teachTimer);
    if (resizeObserver) resizeObserver.disconnect();
    document.removeEventListener('keydown', keyDown);
    document.removeEventListener('keyup', keyUp);
    window.removeEventListener('blur', onWindowBlur);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    endJoystickListeners();
    audio.dispose();
    meshes.forEach(disposePlayer);
    meshes.clear();
    if (scene){
      const seenG = new Set(), seenM = new Set(), seenT = new Set();
      scene.traverse(obj => {
        if (obj.geometry && !seenG.has(obj.geometry)){ seenG.add(obj.geometry); obj.geometry.dispose(); }
        const mats = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
        mats.forEach(mat => {
          if (!mat || seenM.has(mat)) return;
          seenM.add(mat);
          if (mat.map && !seenT.has(mat.map)){ seenT.add(mat.map); mat.map.dispose(); }
          mat.dispose();
        });
      });
    }
    if (renderer) renderer.dispose();
  }
  gameCleanup = cleanup;
  async function leave(){
    cleanup();
    try { await api('/api/games/chase/rooms/' + encodeURIComponent(roomId) + '/leave', { method: 'POST' }); } catch (e) {}
    goHome();
  }
  $('.chase-leave', stage).addEventListener('click', leave);
  $('.chase-copy', stage).addEventListener('click', async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(String(roomId));
      showToast('Код ' + roomId + ' скопирован', 'success');
    } catch (e) {
      showToast('Код комнаты: ' + roomId, 'success');
    }
  });
  $('.chase-mute', stage).addEventListener('click', () => { audio.setMuted(!audio.isMuted()); syncMute(); });
  syncMute();
  function keyDown(e){
    const el = e.target;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
    if (e.code === 'Space'){
      if (!e.repeat) jumpBuffer = 0.12;
      e.preventDefault();
      hideTeach();
      audio.resume();
      return;
    }
    const act = KEYMAP[e.code];
    if (!act) return;
    keys[act] = true;
    e.preventDefault();
    hideTeach();
    audio.resume();
  }
  function keyUp(e){
    const act = KEYMAP[e.code];
    if (act) keys[act] = false;
  }
  function readPad(){
    const out = { x: 0, y: 0, lookX: 0, lookY: 0, jump: false, sprint: false };
    try {
      const list = navigator.getGamepads ? navigator.getGamepads() : null;
      if (!list) return out;
      for (let i = 0; i < list.length; i++){
        const gp = list[i];
        if (!gp) continue;
        let ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (gp.buttons[14] && gp.buttons[14].pressed) ax -= 1;
        if (gp.buttons[15] && gp.buttons[15].pressed) ax += 1;
        if (gp.buttons[12] && gp.buttons[12].pressed) ay -= 1;
        if (gp.buttons[13] && gp.buttons[13].pressed) ay += 1;
        const d = chaseRadial(chaseClamp(ax, -1, 1), chaseClamp(ay, -1, 1), 0.18);
        out.x = chaseClamp(out.x + d.x, -1, 1);
        out.y = chaseClamp(out.y + d.y, -1, 1);
        const look = chaseRadial(gp.axes[2] || 0, gp.axes[3] || 0, 0.2);
        out.lookX = chaseClamp(out.lookX + look.x, -1, 1);
        out.lookY = chaseClamp(out.lookY + look.y, -1, 1);
        if (gp.buttons[0] && gp.buttons[0].pressed) out.jump = true;
        if ((gp.buttons[1] && gp.buttons[1].pressed) || (gp.buttons[7] && gp.buttons[7].value > 0.45)) out.sprint = true;
      }
    } catch (e) {}
    return out;
  }

  try {
    await chaseLoadThree();
    if (dead || !stage.isConnected) return;
    if (!window.THREE) throw new Error('3D-движок недоступен. Проверь подключение к интернету.');
    const T = window.THREE;
    const shadows = quality !== 'low';
    renderer = new T.WebGLRenderer({ canvas, antialias: quality === 'high', alpha: false, powerPreference: 'high-performance' });
    const dprCap = quality === 'high' ? 1.5 : quality === 'med' ? 1.2 : 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(canvas.clientWidth || 640, canvas.clientHeight || 360, false);
    if (shadows){ renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; }
    if (T.SRGBColorSpace) renderer.outputColorSpace = T.SRGBColorSpace;
    if (T.ACESFilmicToneMapping){ renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; }
    scene = new T.Scene();
    scene.background = new T.Color(0x9fc8e6);
    scene.fog = new T.Fog(0x9fc8e6, quality === 'low' ? 92 : 70, quality === 'low' ? 185 : 225);
    camera = new T.PerspectiveCamera(66, 1, 0.1, 340);
    scene.add(new T.HemisphereLight(0xd7ecff, 0x6d8a58, 1.55));
    scene.add(new T.AmbientLight(0xfff4e4, 0.28));
    const sun = new T.DirectionalLight(0xfff1d4, 1.85);
    sun.position.set(-34, 62, -24);
    if (shadows){
      sun.castShadow = true;
      const sm = quality === 'high' ? 1024 : 512;
      sun.shadow.mapSize.set(sm, sm);
      const sc = edge + 10;
      sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc; sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
      sun.shadow.camera.near = 2; sun.shadow.camera.far = 200;
      sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035;
    }
    scene.add(sun);

    const worldRng = chaseRng(0xD060A1);
    const texRng = chaseRng(0x71C0FE);
    function makeTex(size, draw, rx, ry){
      const c = document.createElement('canvas');
      c.width = c.height = size;
      draw(c.getContext('2d'), size, texRng);
      const tex = new T.CanvasTexture(c);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(rx, ry);
      if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = Math.min(quality === 'high' ? 6 : 2, renderer.capabilities.getMaxAnisotropy());
      return tex;
    }
    const grassTex = makeTex(128, (g, s, rnd) => {
      g.fillStyle = '#6e9a5e'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 900; i++){
        g.fillStyle = rnd() > 0.5 ? 'rgba(86,132,68,.5)' : 'rgba(150,184,96,.4)';
        g.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 2, 1 + rnd() * 3);
      }
    }, 38, 38);
    const pathTex = makeTex(64, (g, s) => {
      g.fillStyle = '#c6b089'; g.fillRect(0, 0, s, s);
      g.fillStyle = 'rgba(116,92,58,.18)';
      for (let i = 0; i < s; i += 8) g.fillRect(0, i, s, 2);
    }, 10, 26);
    const panelTex = makeTex(64, (g, s) => {
      g.fillStyle = 'rgba(255,255,255,0.06)';
      g.fillRect(0, 0, s, s);
      g.strokeStyle = 'rgba(40,52,64,0.22)';
      g.lineWidth = 2;
      g.strokeRect(1, 1, s - 2, s - 2);
      g.beginPath();
      g.moveTo(0, s / 2); g.lineTo(s, s / 2);
      g.moveTo(s / 2, 0); g.lineTo(s / 2, s);
      g.stroke();
    }, 3, 2);
    const grassMat = new T.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 1 });
    const pathMat = new T.MeshStandardMaterial({ map: pathTex, color: 0xffffff, roughness: 0.95 });
    pathMat.polygonOffset = true; pathMat.polygonOffsetFactor = -1; pathMat.polygonOffsetUnits = -1;

    const matCache = new Map();
    function std(hex, rough, metal, opacity){
      const k = hex + ':' + rough + ':' + (metal || 0) + ':' + (opacity || 1);
      let m = matCache.get(k);
      if (!m){
        m = new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal || 0 });
        if (opacity && opacity < 1){ m.transparent = true; m.opacity = opacity; }
        matCache.set(k, m);
      }
      return m;
    }
    const geoCache = new Map();
    function boxGeo(w, h, d){
      const k = w + 'x' + h + 'x' + d;
      let g = geoCache.get(k);
      if (!g){ g = new T.BoxGeometry(w, h, d); geoCache.set(k, g); }
      return g;
    }
    function addBox(w, h, d, material, px, py, pz, cast){
      const mesh = new T.Mesh(boxGeo(w, h, d), material);
      mesh.position.set(px, py, pz);
      mesh.castShadow = !!(cast && shadows);
      mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    }
    function blockBox(px, pz, hx, hz, minY, maxY){
      obstacles.push({
        type: 'box',
        x: px,
        z: pz,
        hx: hx,
        hz: hz,
        minY: minY !== undefined ? minY : 0,
        maxY: maxY !== undefined ? maxY : 999
      });
    }
    function blockCircle(px, pz, r, minY, maxY){
      obstacles.push({
        type: 'circle',
        x: px,
        z: pz,
        r: r,
        minY: minY !== undefined ? minY : 0,
        maxY: maxY !== undefined ? maxY : 999
      });
    }
    function addSurface(px, pz, hx, hz, topY, bottomY){
      surfaces.push({
        x: px,
        z: pz,
        hx: hx,
        hz: hz,
        topY: topY,
        bottomY: bottomY !== undefined ? bottomY : topY - 0.35
      });
    }
    function addCircleSurface(px, pz, r, topY, bottomY){
      surfaces.push({
        type: 'circle', x: px, z: pz, r: r, topY: topY,
        bottomY: bottomY !== undefined ? bottomY : topY - 0.35
      });
    }
    function addRamp(px, pz, hx, hz, y0, y1, axis, dir){
      ramps.push({ x: px, z: pz, hx: hx, hz: hz, y0: y0, y1: y1, axis: axis, dir: dir });
    }

    // Земля и сеть дорог
    const ground = new T.Mesh(new T.PlaneGeometry(worldSpan + 24, worldSpan + 24), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const roadLen = worldSpan - 12;
    addBox(8.2, 0.08, roadLen, pathMat, 0, 0.04, 0, false);
    addBox(roadLen, 0.08, 8.2, pathMat, 0, 0.045, 0, false);
    addBox(6.4, 0.08, roadLen - 6, pathMat, -42, 0.04, 0, false);
    addBox(6.4, 0.08, roadLen - 6, pathMat, 42, 0.04, 0, false);
    addBox(6.4, 0.08, roadLen - 6, pathMat, -84, 0.04, 0, false);
    addBox(6.4, 0.08, roadLen - 6, pathMat, 84, 0.04, 0, false);
    addBox(roadLen - 6, 0.08, 6.4, pathMat, 0, 0.05, 43, false);
    addBox(roadLen - 6, 0.08, 6.4, pathMat, 0, 0.05, -65, false);
    addBox(roadLen - 6, 0.08, 6.4, pathMat, 0, 0.05, 92, false);
    addBox(roadLen - 6, 0.08, 6.4, pathMat, 0, 0.05, -92, false);

    const stone = std(0x8e9aa2, 0.92);
    const wood = std(0x805a3e, 0.84);
    const roofMat = std(0x9d5947, 0.8);
    const white = std(0xe7e2d4, 0.7);
    const dark = std(0x58636a, 0.7);
    const sand = std(0xd9bd87, 0.95);
    const waterMat = std(0x3e94b0, 0.18, 0.08, 0.8);
    const stairMat = std(0x7c868e, 0.85);
    const railMat = std(0x4c5863, 0.55, 0.25);
    const winMat = std(0x88bdd6, 0.18, 0.1, 0.65);

    // Центральная площадь и фонтан
    addBox(24, 0.12, 24, stone, 0, 0.08, 0, false);
    for (let i = -1; i <= 1; i++){
      addBox(0.16, 0.04, 20, white, i * 7, 0.16, 0, false);
      addBox(20, 0.04, 0.16, white, 0, 0.16, i * 7, false);
    }
    addBox(1.7, 0.7, 1.7, stone, 10, 0.45, 10, true);
    fountainMesh = addBox(1.15, 0.22, 1.15, waterMat, 10, 0.82, 10, false);
    blockCircle(10, 10, 1.15, 0, 1.2);
    addCircleSurface(10, 10, 1.05, 1.2, 1.0);

    // Обычные домики
    function house(b){
      const body = std(b.color, 0.86);
      const trim = std(0xf0e8d6, 0.8);
      const glass = std(0x8ec5db, 0.2, 0, 0.72);
      addBox(b.w, 3.3, b.d, body, b.x, 1.7, b.z, true);
      const roof = new T.Mesh(new T.ConeGeometry(Math.max(b.w, b.d) * 0.74, 2.3, 4), roofMat);
      roof.position.set(b.x, 4.35, b.z);
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = shadows;
      scene.add(roof);
      const frontZ = b.z - b.d / 2 - 0.08;
      addBox(1.15, 1.7, 0.12, wood, b.x, 0.95, frontZ, true);
      addBox(1.05, 0.9, 0.1, trim, b.x - b.w * 0.22, 2.15, frontZ - 0.03, false);
      addBox(0.91, 0.76, 0.12, glass, b.x - b.w * 0.22, 2.15, frontZ - 0.09, false);
      addBox(0.92, 0.1, 0.12, trim, b.x + b.w * 0.22, 1.62, frontZ - 0.03, false);
      addBox(0.92, 0.1, 0.12, trim, b.x + b.w * 0.22, 2.52, frontZ - 0.03, false);
      addBox(0.1, 1.0, 0.12, trim, b.x + b.w * 0.22 - 0.46, 2.07, frontZ - 0.03, false);
      addBox(0.1, 1.0, 0.12, trim, b.x + b.w * 0.22 + 0.46, 2.07, frontZ - 0.03, false);
      addBox(1.05, 0.14, 0.82, wood, b.x, 1.82, frontZ - 0.35, false);
      addBox(b.w + 0.14, 0.12, b.d + 0.14, trim, b.x, 3.23, b.z, false);
      addBox(0.7, 0.55, 0.7, std(0x8a9094, 0.9), b.x + b.w * 0.28, 3.55, b.z + b.d * 0.2, true);
      blockBox(b.x, b.z, b.w / 2, b.d / 2, 0, 5.5);
    }
    mapData.houses.forEach(house);

    // Здания с открытым входом
    function walkIn(b){
      const wall = std(b.color, 0.88);
      const floor = std(0xb9ad98, 0.9);
      const inside = std(0x8e7762, 0.86);
      const glass = std(0x9fd4e8, 0.15, 0.05, 0.5);
      const thick = 0.52, height = 4.15, frontZ = b.z - b.d / 2, backZ = b.z + b.d / 2;
      addBox(b.w, 0.2, b.d, floor, b.x, 0.1, b.z, false);
      function solid(ww, dd, x0, z0){
        addBox(ww, height, dd, wall, x0, height / 2, z0, true);
        blockBox(x0, z0, ww / 2, dd / 2, 0, height + 0.5);
      }
      solid(thick, b.d, b.x - b.w / 2, b.z);
      solid(thick, b.d, b.x + b.w / 2, b.z);
      solid(b.w, thick, b.x, backZ);
      const door = 2.8, side = (b.w - door) / 2;
      solid(side, thick, b.x - (door / 2 + side / 2), frontZ);
      solid(side, thick, b.x + (door / 2 + side / 2), frontZ);
      addBox(door, 0.5, thick, wall, b.x, height - 0.22, frontZ, true);
      addBox(0.16, 3.2, 0.18, wood, b.x - door / 2, 1.6, frontZ - 0.12, true);
      addBox(0.16, 3.2, 0.18, wood, b.x + door / 2, 1.6, frontZ - 0.12, true);
      addBox(b.w + 0.4, 0.22, b.d + 0.4, wood, b.x, height + 0.12, b.z, false);
      addBox(1.35, 1.25, 0.08, glass, b.x - b.w * 0.26, 2.3, frontZ - 0.1, false);
      addBox(1.35, 1.25, 0.08, glass, b.x + b.w * 0.26, 2.3, frontZ - 0.1, false);
      if (b.kind === 'shop' || b.kind === 'cafe'){
        addBox(b.w * 0.5, 1.02, 0.9, inside, b.x, 0.62, b.z + 1.2, true);
        blockBox(b.x, b.z + 1.2, b.w * 0.25, 0.5, 0, 1.2);
        addBox(2.1, 0.7, 0.42, wood, b.x, 2.4, b.z + b.d * 0.28, false);
      } else if (b.kind === 'library'){
        addBox(0.6, 2.2, b.d * 0.48, wood, b.x - b.w * 0.28, 1.2, b.z + 0.4, true);
        addBox(0.6, 2.2, b.d * 0.48, wood, b.x + b.w * 0.28, 1.2, b.z + 0.4, true);
        blockBox(b.x - b.w * 0.28, b.z + 0.4, 0.36, b.d * 0.24, 0, 2.4);
        blockBox(b.x + b.w * 0.28, b.z + 0.4, 0.36, b.d * 0.24, 0, 2.4);
        addBox(2.2, 0.85, 1, inside, b.x, 0.52, b.z - 0.7, true);
        blockBox(b.x, b.z - 0.7, 1.15, 0.55, 0, 1.0);
      } else {
        addBox(2.4, 0.7, 1.15, inside, b.x, 0.46, b.z + 0.85, true);
        blockBox(b.x, b.z + 0.85, 1.25, 0.62, 0, 0.9);
        addBox(1.4, 0.8, 0.75, wood, b.x - 2.4, 0.5, b.z - 1.1, true);
        blockBox(b.x - 2.4, b.z - 1.1, 0.75, 0.42, 0, 1.0);
      }
    }
    mapData.walks.forEach(walkIn);

    /**
     * Дома-панельки с открытым подъездом, лестничными маршами, площадками и выходом на крышу.
     * Внутри подъезда устроена двухмаршевая лестница от этажа к этажу и на крышу.
     * На крыше есть парапет по краю (с проёмом у лестничного выхода) и вентиляционные блоки.
     */
    function panelBuilding(b){
      const wallMat = new T.MeshStandardMaterial({
        map: panelTex,
        color: b.color,
        roughness: 0.86
      });
      const accMat = std(b.accent || 0x6b8299, 0.78);
      const slabMat = std(0x9aa3ab, 0.88);
      const lobbyFloorMat = std(0x7d858c, 0.9);
      const roofTopMat = std(0x6d7780, 0.92);
      const trimMat = std(0xe3e7e9, 0.74);
      const balconyMat = std(0x485761, 0.68, 0.22);

      const floors = b.floors || 3;
      const floorH = b.floorH || 3.1;
      const slabT = 0.34;
      const wallT = 0.48;
      const totalH = floors * floorH;
      const hw = b.w / 2;
      const hd = b.d / 2;

      // Поворачиваем систему координат через локальные функции toWorld / addLocalBox / addLocalWall / addLocalSlab / addLocalRamp
      // entrySide: 'south' (+Z наружу), 'north' (-Z наружу), 'east' (+X наружу), 'west' (-X наружу)
      const side = b.entrySide || 'south';
      const yaw = side === 'south' ? 0 : side === 'north' ? Math.PI : side === 'east' ? Math.PI / 2 : -Math.PI / 2;
      const cosY = Math.cos(yaw), sinY = Math.sin(yaw);

      function toWorld(lx, lz){
        return {
          x: b.x + lx * cosY + lz * sinY,
          z: b.z - lx * sinY + lz * cosY
        };
      }
      function localSize(lw, ld){
        return {
          w: Math.abs(lw * cosY) + Math.abs(ld * sinY),
          d: Math.abs(lw * sinY) + Math.abs(ld * cosY)
        };
      }
      // Локальные координаты: lx в [-hw..hw], lz в [-hd..hd], где +lz — фасад с входом в подъезд
      function addLocalBox(lw, lh, ld, mat, lx, ly, lz, cast){
        const wp = toWorld(lx, lz);
        const sz = localSize(lw, ld);
        const m = addBox(sz.w, lh, sz.d, mat, wp.x, ly, wp.z, cast);
        return m;
      }
      function addLocalWall(lw, lh, ld, mat, lx, lyBottom, lz, minY, maxY, cast){
        const wp = toWorld(lx, lz);
        const sz = localSize(lw, ld);
        addBox(sz.w, lh, sz.d, mat, wp.x, lyBottom + lh / 2, wp.z, cast);
        blockBox(wp.x, wp.z, sz.w / 2, sz.d / 2, minY, maxY);
      }
      function addLocalSlab(lw, lt, ld, mat, lx, topY, lz, hole){
        // topY — верхняя отметка перекрытия/крыши
        const wp = toWorld(lx, lz);
        const sz = localSize(lw, ld);
        addBox(sz.w, lt, sz.d, mat, wp.x, topY - lt / 2, wp.z, true);
        if (!hole){
          addSurface(wp.x, wp.z, sz.w / 2, sz.d / 2, topY, topY - lt);
        }
      }
      // Лестничный марш идёт от (lz0, y0) к (lz1, y1). Направление учитывается,
      // чтобы оба пролёта U-образной лестницы поднимались в правильную сторону.
      function addLocalRamp(lw, lz0, lz1, y0, y1, mat, lx){
        const midLz = (lz0 + lz1) / 2;
        const deltaLz = lz1 - lz0;
        const len = Math.abs(deltaLz);
        const dy = y1 - y0;
        const slopeLen = Math.hypot(len, dy);
        const angle = Math.atan2(Math.abs(dy), Math.max(0.01, len));
        const rotationX = (deltaLz >= 0 ? -1 : 1) * angle;
        const wp = toWorld(lx, midLz);

        const group = new T.Group();
        group.position.set(wp.x, (y0 + y1) / 2 - 0.12, wp.z);
        group.rotation.y = yaw;
        const rampMesh = new T.Mesh(boxGeo(lw, 0.24, slopeLen), mat);
        rampMesh.rotation.x = rotationX;
        rampMesh.castShadow = shadows;
        rampMesh.receiveShadow = true;
        group.add(rampMesh);

        // Отдельные ступени поверх несущего марша.
        const stepsCount = Math.max(8, Math.min(14, Math.ceil(len / 0.72)));
        const treadDepth = len / stepsCount * 0.9;
        for (let i = 0; i < stepsCount; i++){
          const t = (i + 0.5) / stepsCount;
          const stepY = -dy / 2 + t * dy + 0.06;
          const stepZ = (deltaLz >= 0 ? -len / 2 : len / 2) + (deltaLz >= 0 ? 1 : -1) * t * len;
          const step = new T.Mesh(boxGeo(Math.max(0.5, lw - 0.08), 0.12, treadDepth), slabMat);
          step.position.set(0, stepY, stepZ);
          step.castShadow = false;
          step.receiveShadow = true;
          group.add(step);
        }
        scene.add(group);

        // Уклон является несущей поверхностью, а не только картинкой.
        const p0 = toWorld(lx, lz0);
        const p1 = toWorld(lx, lz1);
        const dxW = p1.x - p0.x, dzW = p1.z - p0.z;
        if (Math.abs(dzW) >= Math.abs(dxW)){
          const minZ = Math.min(p0.z, p1.z), maxZ = Math.max(p0.z, p1.z);
          ramps.push({ x: wp.x, z: wp.z, hx: lw / 2, hz: Math.max(0.4, (maxZ - minZ) / 2), y0, y1, axis: 'z', dir: p1.z >= p0.z ? 1 : -1, solid: true });
        } else {
          const minX = Math.min(p0.x, p1.x), maxX = Math.max(p0.x, p1.x);
          ramps.push({ x: wp.x, z: wp.z, hx: Math.max(0.4, (maxX - minX) / 2), hz: lw / 2, y0, y1, axis: 'x', dir: p1.x >= p0.x ? 1 : -1, solid: true });
        }
      }

      function addStairRail(lx, lz0, lz1, y0, y1){
        const midLz = (lz0 + lz1) / 2;
        const len = Math.abs(lz1 - lz0);
        const slopeAngle = Math.atan2(Math.abs(y1 - y0), Math.max(0.01, len));
        const delta = lz1 - lz0;
        const wp = toWorld(lx, midLz);
        const railGroup = new T.Group();
        railGroup.position.set(wp.x, (y0 + y1) / 2 + 0.78, wp.z);
        railGroup.rotation.y = yaw;
        const beam = new T.Mesh(boxGeo(0.09, 0.11, Math.hypot(len, y1 - y0)), railMat);
        beam.rotation.x = (delta >= 0 ? -1 : 1) * slopeAngle;
        beam.castShadow = shadows;
        railGroup.add(beam);
        scene.add(railGroup);

        // Стойки перил также получают коллизии, поэтому через них нельзя пройти.
        const posts = Math.max(4, Math.ceil(len / 1.8));
        for (let i = 0; i <= posts; i++){
          const t = i / posts;
          const lz = lz0 + delta * t;
          const y = y0 + (y1 - y0) * t;
          addLocalBox(0.09, 0.78, 0.09, railMat, lx, y + 0.38, lz, true);
        }
        blockBox(wp.x, wp.z, 0.09, len / 2 + 0.08, Math.min(y0, y1) - 0.05, Math.max(y0, y1) + 0.86);
      }

      // Наружная пожарная лестница на боковом фасаде.
      // Игровая поверхность сделана пологим несущим маршем, поэтому по ней
      // действительно можно подняться пешком, а не только запрыгнуть на модель.
      function addExteriorFireLadder(){
        const ladderX = hw + 1.18;
        const ladderZ0 = -hd + 1.0;
        const ladderZ1 = hd - 1.0;
        const ladderY0 = 0.18;
        const ladderY1 = totalH;
        const len = ladderZ1 - ladderZ0;
        if (len < 4 || ladderY1 <= ladderY0) return;

        const wp = toWorld(ladderX, (ladderZ0 + ladderZ1) / 2);
        const p0 = toWorld(ladderX, ladderZ0);
        const p1 = toWorld(ladderX, ladderZ1);
        const dxW = p1.x - p0.x, dzW = p1.z - p0.z;
        const ladderWidth = 1.72;
        if (Math.abs(dzW) >= Math.abs(dxW)){
          ramps.push({ x: wp.x, z: wp.z, hx: ladderWidth / 2, hz: Math.abs(dzW) / 2, y0: ladderY0, y1: ladderY1, axis: 'z', dir: dzW >= 0 ? 1 : -1, solid: true });
        } else {
          ramps.push({ x: wp.x, z: wp.z, hx: Math.abs(dxW) / 2, hz: ladderWidth / 2, y0: ladderY0, y1: ladderY1, axis: 'x', dir: dxW >= 0 ? 1 : -1, solid: true });
        }

        const ladderGroup = new T.Group();
        ladderGroup.position.set(wp.x, (ladderY0 + ladderY1) / 2, wp.z);
        ladderGroup.rotation.y = yaw;
        const angle = Math.atan2(ladderY1 - ladderY0, Math.max(0.01, len));
        const slopedLength = Math.hypot(len, ladderY1 - ladderY0);
        const railMatFire = std(0x46525b, 0.62, 0.28);
        const rungMatFire = std(0x87939b, 0.58, 0.22);
        for (const railX of [-0.72, 0.72]){
          const rail = new T.Mesh(boxGeo(0.13, 0.13, slopedLength), railMatFire);
          rail.position.set(railX, 0, 0);
          rail.rotation.x = -angle;
          rail.castShadow = shadows;
          rail.receiveShadow = true;
          ladderGroup.add(rail);
        }
        const rungCount = Math.max(18, Math.ceil(len / 0.48));
        for (let i = 0; i <= rungCount; i++){
          const t = i / rungCount;
          const rung = new T.Mesh(boxGeo(1.38, 0.11, 0.14), rungMatFire);
          rung.position.set(0, -(ladderY1 - ladderY0) / 2 + t * (ladderY1 - ladderY0), -len / 2 + t * len);
          rung.castShadow = shadows;
          ladderGroup.add(rung);
        }
        scene.add(ladderGroup);

        // Небольшие площадки у земли и на крыше показывают точки входа/выхода.
        addLocalBox(2.05, 0.16, 1.35, stairMat, ladderX, 0.12, ladderZ0 - 0.42, false);
        addLocalBox(2.05, 0.16, 1.35, roofTopMat, ladderX, totalH + 0.04, ladderZ1 + 0.42, false);
        // Верхняя площадка соединяется с крышей как полноценная поверхность.
        const roofLanding = toWorld(ladderX, ladderZ1 + 0.42);
        addSurface(roofLanding.x, roofLanding.z, 1.03, 0.68, totalH + 0.12, totalH - 0.05);
      }
      addExteriorFireLadder();

      // Пол первого этажа
      addLocalSlab(b.w, 0.24, b.d, lobbyFloorMat, 0, 0.12, 0, false);

      // Лестничная клетка располагается в левой части каждого здания.
      // Два параллельных марша идут в противоположных направлениях и соединяются широкой площадкой.
      const stairX = -hw + 2.8;
      const stairLaneOffset = 1.15;
      const stairLeftX = stairX - stairLaneOffset;
      const stairRightX = stairX + stairLaneOffset;
      const stairWidth = 2.0;
      const doorHalfW = 1.85;
      const sideWallW = hw - doorHalfW;

      for (let f = 0; f < floors; f++){
        const baseY = f * floorH;
        const midY = baseY + floorH * 0.5;
        const topY = baseY + floorH;

        // Внешние стены этажа
        // Левая стена (-hw)
        addLocalWall(wallT, floorH, b.d, wallMat, -hw + wallT / 2, baseY, 0, baseY, topY, true);
        // Правая стена (+hw)
        addLocalWall(wallT, floorH, b.d, wallMat, hw - wallT / 2, baseY, 0, baseY, topY, true);
        // Задняя стена (-hd)
        addLocalWall(b.w, floorH, wallT, wallMat, 0, baseY, -hd + wallT / 2, baseY, topY, true);

        // Передняя стена (+hd): на 0-м этаже дверной проём в подъезд, на верхних этажах — глухая панельная стена с окнами
        if (f === 0){
          addLocalWall(sideWallW, floorH, wallT, wallMat, -doorHalfW - sideWallW / 2, baseY, hd - wallT / 2, baseY, topY, true);
          addLocalWall(sideWallW, floorH, wallT, wallMat, doorHalfW + sideWallW / 2, baseY, hd - wallT / 2, baseY, topY, true);
          // Козырёк, обрамление входа и небольшие светильники у подъезда.
          addLocalBox(doorHalfW * 2 + 0.6, 0.22, 1.4, accMat, 0, 2.55, hd + 0.55, true);
          addLocalBox(0.16, 2.45, 0.16, trimMat, -doorHalfW + 0.08, 1.23, hd + 0.12, false);
          addLocalBox(0.16, 2.45, 0.16, trimMat, doorHalfW - 0.08, 1.23, hd + 0.12, false);
          addLocalBox(doorHalfW * 2, 0.16, 0.16, trimMat, 0, 2.42, hd + 0.12, false);
          addLocalBox(0.34, 0.12, 0.22, std(0xffe6a0, 0.35, 0, 0.95), -1.25, 2.68, hd + 0.72, false);
          addLocalBox(0.34, 0.12, 0.22, std(0xffe6a0, 0.35, 0, 0.95), 1.25, 2.68, hd + 0.72, false);
        } else {
          addLocalWall(b.w, floorH, wallT, wallMat, 0, baseY, hd - wallT / 2, baseY, topY, true);
        }

        // Декоративные окна на фасадах и боках
        if (f > 0){
          addLocalBox(1.72, 1.34, 0.12, accMat, -2.7, baseY + 1.72, hd + 0.035, false);
          addLocalBox(1.48, 1.1, 0.16, winMat, -2.7, baseY + 1.72, hd + 0.09, false);
          addLocalBox(1.72, 1.34, 0.12, accMat, 2.7, baseY + 1.72, hd + 0.035, false);
          addLocalBox(1.48, 1.1, 0.16, winMat, 2.7, baseY + 1.72, hd + 0.09, false);
          // Балконы на фасаде каждого этажа — одинаково на всех трёх панельках.
          [-2.7, 2.7].forEach(bx => {
            addLocalBox(2.15, 0.13, 0.86, slabMat, bx, baseY + 1.0, hd + 0.42, false);
            addLocalBox(2.15, 0.08, 0.08, balconyMat, bx, baseY + 1.48, hd + 0.82, false);
            addLocalBox(0.08, 0.48, 0.78, balconyMat, bx - 1.03, baseY + 1.25, hd + 0.42, false);
            addLocalBox(0.08, 0.48, 0.78, balconyMat, bx + 1.03, baseY + 1.25, hd + 0.42, false);
            for (let railPost = -3; railPost <= 3; railPost++){
              addLocalBox(0.055, 0.45, 0.055, balconyMat, bx + railPost * 0.29, baseY + 1.25, hd + 0.82, false);
            }
          });
        }
        addLocalBox(1.5, 1.15, 0.14, winMat, 4.5, baseY + 1.65, hd + 0.02, false);
        addLocalBox(1.5, 1.15, 0.14, winMat, -4.5, baseY + 1.65, -hd - 0.02, false);
        addLocalBox(1.5, 1.15, 0.14, winMat, 3.5, baseY + 1.65, -hd - 0.02, false);
        // Светлые межэтажные пояса подчёркивают этажность и делают фасад менее плоским.
        addLocalBox(b.w - 0.2, 0.12, 0.12, trimMat, 0, topY - 0.12, hd + 0.04, false);
        addLocalBox(b.w - 0.2, 0.12, 0.12, trimMat, 0, topY - 0.12, -hd - 0.04, false);

        // Перегородка, отделяющая лестничную шахту от остального этажа, с широким проёмом
        // Шахта расширена по lx от -hw + 0.4 до -hw + 5.6; внутри остаётся проход к обоим маршам.
        addLocalWall(0.32, floorH, b.d * 0.42, wallMat, -hw + 5.6, baseY, -hd * 0.68, baseY, topY, true);
        addLocalWall(0.32, floorH, b.d * 0.28, wallMat, -hw + 5.6, baseY, hd * 0.72, baseY, topY, true);

        // Промежуточная площадка в дальней части подъезда. Она соединяет два марша.
        const lowerLz = hd - 1.6;
        const turnLz = -hd + 2.8;
        const upperLz = hd - 1.6;
        const landLen = 3.4;
        const landLz = turnLz;
        addLocalSlab(4.7, 0.26, landLen, slabMat, stairX, midY, landLz, false);

        // Два отдельных лестничных пролёта: первый уходит в глубину, второй возвращается к выходу.
        addLocalRamp(stairWidth, lowerLz, turnLz, baseY, midY, stairMat, stairLeftX);
        addLocalRamp(stairWidth, turnLz, upperLz, midY, topY, stairMat, stairRightX);

        // По перилам снаружи каждого марша и общий центральный поручень.
        addStairRail(stairLeftX - stairWidth / 2 - 0.12, lowerLz, turnLz, baseY, midY);
        addStairRail(stairLeftX + stairWidth / 2 + 0.12, lowerLz, turnLz, baseY, midY);
        addStairRail(stairRightX - stairWidth / 2 - 0.12, turnLz, upperLz, midY, topY);
        addStairRail(stairRightX + stairWidth / 2 + 0.12, turnLz, upperLz, midY, topY);

        // Межэтажное перекрытие / крыша с люком-выходом над лестничной площадкой (lx в [-hw..-hw+4.6], lz в [0..hd])
        const isRoof = f === floors - 1;
        const ceilMat = isRoof ? roofTopMat : slabMat;
        // Основная плита перекрытия (правая и задняя зоны)
        addLocalSlab(b.w - 4.4, slabT, b.d, ceilMat, 2.2, topY, 0, false);
        addLocalSlab(5.6, slabT, hd, ceilMat, -hw + 2.8, topY, -hd / 2, false);
        // Над расширенной лестничной шахтой оставляем полноценный проём для прохода на следующий этаж.
        addLocalSlab(0.4, slabT, hd, ceilMat, -hw + 0.2, topY, hd / 2, false);

        // Если это крыша — делаем низкий парапет по краю с проходами, чтобы не падать случайно, и вентблоки
        if (isRoof){
          const parapetH = 0.85;
          addLocalBox(b.w, parapetH, 0.36, accMat, 0, topY + parapetH / 2, -hd + 0.18, true);
          addLocalBox(0.36, parapetH, b.d, accMat, -hw + 0.18, topY + parapetH / 2, 0, true);
          addLocalBox(0.36, parapetH, b.d, accMat, hw - 0.18, topY + parapetH / 2, 0, true);
          addLocalBox(b.w * 0.65, parapetH, 0.36, accMat, b.w * 0.17, topY + parapetH / 2, hd - 0.18, true);

          // Вентшахты на крыше (работают как укрытия в догонялках)
          addLocalBox(2.2, 1.35, 2.2, slabMat, 2.5, topY + 0.675, -1.5, true);
          blockBox(toWorld(2.5, -1.5).x, toWorld(2.5, -1.5).z, 1.1, 1.1, topY, topY + 1.4);
          addLocalBox(1.8, 1.15, 1.8, slabMat, 3.5, topY + 0.575, 2.2, true);
          blockBox(toWorld(3.5, 2.2).x, toWorld(3.5, 2.2).z, 0.9, 0.9, topY, topY + 1.2);
        }
      }
    }
    mapData.panels.forEach(panelBuilding);

    /**
     * Батуты: прочная основа с пружинами + яркое упругое полотно.
     * Прыжок на батуте даёт высокий вертикальный импульс, звук и частицы.
     */
    function addTrampoline(tr){
      const r = tr.r || 2.3;
      const frameMat = std(0x2d343c, 0.5, 0.5);
      const padMat = new T.MeshStandardMaterial({
        color: tr.color || 0x2ec4b6,
        roughness: 0.45,
        metalness: 0.05
      });
      const baseRing = new T.Mesh(new T.CylinderGeometry(r, r * 1.03, 0.36, 24), frameMat);
      baseRing.position.set(tr.x, 0.18, tr.z);
      baseRing.castShadow = shadows;
      baseRing.receiveShadow = true;
      scene.add(baseRing);

      const matMesh = new T.Mesh(new T.CylinderGeometry(r * 0.84, r * 0.84, 0.1, 24), padMat);
      matMesh.position.set(tr.x, 0.36, tr.z);
      matMesh.receiveShadow = true;
      scene.add(matMesh);

      // Опорные ножки по периметру
      for (let i = 0; i < 6; i++){
        const a = (i / 6) * Math.PI * 2;
        const leg = new T.Mesh(boxGeo(0.14, 0.34, 0.14), frameMat);
        leg.position.set(tr.x + Math.cos(a) * (r * 0.95), 0.17, tr.z + Math.sin(a) * (r * 0.95));
        leg.castShadow = shadows;
        scene.add(leg);
      }

      // Поверхность полотна батута на высоте 0.41
      addSurface(tr.x, tr.z, r * 0.86, r * 0.86, 0.41, 0);
      trampolines.push({
        x: tr.x,
        z: tr.z,
        r: r * 0.88,
        topY: 0.41,
        bounce: tr.bounce || 15.5,
        padMesh: matMesh,
        spring: 0
      });
    }
    mapData.trampolines.forEach(addTrampoline);

    // Спортивная площадка
    addBox(30, 0.08, 24, sand, 26, 0.05, -28, false);
    addBox(12, 0.1, 12, std(0x759aaf, 0.8), 26, 0.14, -28, false);
    mapData.posts.forEach(p => { addBox(0.42, 3, 0.42, wood, p[0], 1.55, p[1], true); blockCircle(p[0], p[1], 0.36, 0, 3.2); });
    addBox(18, 0.28, 0.4, roofMat, 26, 3.05, -19, true);
    addBox(18, 0.28, 0.4, roofMat, 26, 3.05, -37, true);
    addBox(0.4, 0.28, 18, roofMat, 17, 3.05, -28, true);
    addBox(0.4, 0.28, 18, roofMat, 35, 3.05, -28, true);

    // Пруд с мостиком
    const shore = new T.Mesh(new T.CylinderGeometry(13.2, 13.2, 0.22, quality === 'low' ? 20 : 36), sand);
    shore.position.set(29, 0.08, 25); shore.scale.z = 0.88; shore.receiveShadow = true; scene.add(shore);
    lakeMesh = new T.Mesh(new T.CircleGeometry(11.2, quality === 'low' ? 20 : 40), waterMat);
    lakeMesh.rotation.x = -Math.PI / 2; lakeMesh.position.set(29, 0.22, 25); lakeMesh.scale.y = 0.88; scene.add(lakeMesh);
    addBox(16, 0.28, 3.1, wood, 29, 0.32, 25, true);
    addSurface(29, 25, 8.0, 1.55, 0.46, 0.1);
    for (let i = 0; i < 8; i++) addBox(0.18, 0.08, 3.2, white, 22 + i * 2, 0.5, 25, false);
    function overlapsBridge(px, pz, r){
      return Math.abs(px - 29) < 8 + r + 0.5 && Math.abs(pz - 25) < 1.55 + r + 0.5;
    }
    for (let i = 0; i < 12; i++){
      const a = i * 0.52, rad = 1.65;
      const px = 29 + Math.cos(a) * 7.2, pz = 25 + Math.sin(a) * 7.2 * 0.88;
      if (overlapsBridge(px, pz, rad)) continue;
      blockCircle(px, pz, rad, 0, 1.2);
    }
    for (let i = 0; i < 10; i++){
      const a = i * 0.62, rr = 12.4 + (i % 3) * 0.7;
      const px = 29 + Math.cos(a) * rr, pz = 25 + Math.sin(a) * rr * 0.88;
      if (overlapsBridge(px, pz, 0.7)) continue;
      const rock = new T.Mesh(new T.DodecahedronGeometry(0.55 + (i % 3) * 0.16, 0), stone);
      rock.position.set(px, 0.42, pz); rock.scale.y = 0.72; rock.castShadow = shadows; scene.add(rock);
      blockCircle(px, pz, 0.54, 0, 0.98);
      addCircleSurface(px, pz, 0.5, 0.98, 0.82);
    }

    const hill = new T.Mesh(new T.ConeGeometry(6.4, 4.2, 8), std(0x7f9a64, 1));
    hill.position.set(64, 2.05, 68); hill.castShadow = shadows; scene.add(hill);
    blockCircle(64, 68, 3.3, 0, 4.3);

    function decorBlocked(px, pz){
      if (Math.abs(px) > edge - 3 || Math.abs(pz) > edge - 3) return true;
      if (Math.abs(px) < 6.2 && Math.abs(pz) < edge + 2) return true;
      if (Math.abs(pz) < 6.2 && Math.abs(px) < edge + 2) return true;
      if (Math.abs(px + 42) < 4.8 && Math.abs(pz) < edge) return true;
      if (Math.abs(px - 42) < 4.8 && Math.abs(pz) < edge) return true;
      if (Math.abs(px + 84) < 4.8 && Math.abs(pz) < edge) return true;
      if (Math.abs(px - 84) < 4.8 && Math.abs(pz) < edge) return true;
      if (Math.abs(pz - 43) < 4.8 && Math.abs(px) < edge) return true;
      if (Math.abs(pz + 65) < 4.8 && Math.abs(px) < edge) return true;
      if (Math.abs(pz - 92) < 4.8 && Math.abs(px) < edge) return true;
      if (Math.abs(pz + 92) < 4.8 && Math.abs(px) < edge) return true;
      if (Math.hypot(px, pz) < 15) return true;
      if (Math.hypot(px - 10, pz - 10) < 3) return true;
      if (Math.hypot(px - 29, (pz - 25) / 0.88) < 15) return true;
      if (Math.abs(px - 26) < 16 && Math.abs(pz + 28) < 14) return true;
      if (Math.hypot(px - 64, pz - 68) < 6.5) return true;
      for (let i = 0; i < mapData.houses.length; i++){
        const b = mapData.houses[i];
        if (Math.abs(px - b.x) < b.w * 0.78 && Math.abs(pz - b.z) < b.d * 0.78) return true;
      }
      for (let i = 0; i < mapData.walks.length; i++){
        const b = mapData.walks[i];
        if (Math.abs(px - b.x) < b.w * 0.72 && Math.abs(pz - b.z) < b.d * 0.72) return true;
      }
      for (let i = 0; i < mapData.panels.length; i++){
        const b = mapData.panels[i];
        if (Math.abs(px - b.x) < b.w * 0.65 && Math.abs(pz - b.z) < b.d * 0.65) return true;
      }
      for (let i = 0; i < mapData.trampolines.length; i++){
        const t = mapData.trampolines[i];
        if (Math.hypot(px - t.x, pz - t.z) < (t.r || 2.4) + 1.4) return true;
      }
      return false;
    }

    const trees = [];
    let guard = 0;
    while (trees.length < 64 && guard < 8000){
      guard++;
      const px = worldRng() * (worldSpan - 12) - (edge - 6);
      const pz = worldRng() * (worldSpan - 12) - (edge - 6);
      const s = 0.82 + worldRng() * 0.65;
      const ry = worldRng() * Math.PI * 2;
      if (decorBlocked(px, pz)) continue;
      let close = false;
      for (let i = 0; i < trees.length; i++){
        const t = trees[i];
        if ((t.x - px) * (t.x - px) + (t.z - pz) * (t.z - pz) < 5.6) { close = true; break; }
      }
      if (close) continue;
      trees.push({ x: px, z: pz, s: s, ry: ry });
      blockCircle(px, pz, 0.55 * s, 0, 3.5 * s);
    }

    function addInstances(geo, mat, items, tint){
      if (!items.length) return;
      if (T.InstancedMesh){
        const mesh = new T.InstancedMesh(geo, mat, items.length);
        mesh.castShadow = shadows;
        mesh.receiveShadow = true;
        const dummy = new T.Object3D();
        const col = new T.Color();
        for (let i = 0; i < items.length; i++){
          const it = items[i];
          dummy.position.set(it.x, it.y || 0, it.z);
          dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
          dummy.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          if (tint && mesh.setColorAt){ tint(col, it, i); mesh.setColorAt(i, col); }
        }
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        scene.add(mesh);
        return;
      }
      items.forEach(it => {
        const mesh = new T.Mesh(geo, mat);
        mesh.position.set(it.x, it.y || 0, it.z);
        mesh.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        mesh.scale.set(it.sx || 1, it.sy || 1, it.sz || 1);
        mesh.castShadow = shadows; mesh.receiveShadow = true; scene.add(mesh);
      });
    }
    const trunkGeo = new T.CylinderGeometry(0.18, 0.28, 1.6, 6);
    const crownGeo = new T.ConeGeometry(1.15, 2.8, 7);
    const puffGeo = new T.SphereGeometry(0.7, quality === 'low' ? 6 : 8, 6);
    const leafMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const trunks = [], crowns = [], puffs = [];
    trees.forEach(t => {
      trunks.push({ x: t.x, y: 0.8 * t.s, z: t.z, sx: t.s, sy: t.s, sz: t.s, ry: t.ry });
      crowns.push({ x: t.x, y: 2.45 * t.s, z: t.z, sx: t.s, sy: t.s, sz: t.s });
      puffs.push({ x: t.x, y: 2.7 * t.s, z: t.z, sx: t.s, sy: t.s * 0.9, sz: t.s });
    });
    addInstances(trunkGeo, wood, trunks);
    addInstances(crownGeo, leafMat, crowns, (col, it, i) => col.setHex(i % 2 ? 0x4d8648 : 0x67a056));
    addInstances(puffGeo, leafMat, puffs, (col, it, i) => col.setHex(i % 2 ? 0x3f7340 : 0x588c49));

    const lampPole = new T.CylinderGeometry(0.09, 0.13, 3.2, 6);
    const lampBulb = new T.SphereGeometry(0.26, 8, 6);
    const bulbMat = new T.MeshStandardMaterial({ color: 0xffedb2, emissive: 0xffd27a, emissiveIntensity: 0.85, roughness: 0.4 });
    addInstances(lampPole, dark, mapData.lamps.map(p => ({ x: p[0], y: 1.6, z: p[1] })));
    addInstances(lampBulb, bulbMat, mapData.lamps.map(p => ({ x: p[0], y: 3.25, z: p[1] })));

    mapData.benches.forEach(p => {
      addBox(2.2, 0.18, 0.62, wood, p[0], 0.62, p[1], true);
      addBox(0.12, 0.55, 0.12, dark, p[0] - 0.8, 0.32, p[1], true);
      addBox(0.12, 0.55, 0.12, dark, p[0] + 0.8, 0.32, p[1], true);
      blockBox(p[0], p[1], 1.15, 0.42, 0, 0.72);
      addSurface(p[0], p[1], 1.08, 0.31, 0.72, 0.58);
    });

    const hedge = std(0x6e8f62, 1);
    const wall = std(0x8c98a0, 0.95);
    const fenceSpan = edge * 2 + 8;
    const fencePos = edge + 3.2;
    addBox(fenceSpan, 1.15, 1.1, hedge, 0, 0.6, -fencePos, true);
    addBox(fenceSpan, 1.15, 1.1, hedge, 0, 0.6, fencePos, true);
    addBox(1.1, 1.15, fenceSpan, hedge, -fencePos, 0.6, 0, true);
    addBox(1.1, 1.15, fenceSpan, hedge, fencePos, 0.6, 0, true);
    addBox(fenceSpan, 1.5, 0.7, wall, 0, 1.7, -(fencePos + 0.3), true);
    addBox(fenceSpan, 1.5, 0.7, wall, 0, 1.7, fencePos + 0.3, true);
    addBox(0.7, 1.5, fenceSpan, wall, -(fencePos + 0.3), 1.7, 0, true);
    addBox(0.7, 1.5, fenceSpan, wall, fencePos + 0.3, 1.7, 0, true);
    blockBox(0, -(fencePos + 0.2), fenceSpan / 2, 0.7, 0, 3);
    blockBox(0, fencePos + 0.2, fenceSpan / 2, 0.7, 0, 3);
    blockBox(-(fencePos + 0.2), 0, 0.7, fenceSpan / 2, 0, 3);
    blockBox(fencePos + 0.2, 0, 0.7, fenceSpan / 2, 0, 3);

    if (quality !== 'low'){
      const flowerRng = chaseRng(0xF10EE5);
      const flowers = [];
      let fg = 0;
      while (flowers.length < 44 && fg < 600){
        fg++;
        const px = flowerRng() * (worldSpan - 16) - (edge - 8);
        const pz = flowerRng() * (worldSpan - 16) - (edge - 8);
        if (decorBlocked(px, pz)) continue;
        flowers.push({ x: px, y: 0.18, z: pz, sx: 0.35, sy: 0.35 + flowerRng() * 0.2, sz: 0.35 });
      }
      addInstances(new T.ConeGeometry(0.28, 0.45, 5), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), flowers, (col, it, i) => col.setHex(i % 3 === 0 ? 0xe07aa0 : i % 3 === 1 ? 0xf2d36b : 0xe8eef2));
      const cloudMat = new T.MeshStandardMaterial({ color: 0xf7fbff, roughness: 1, transparent: true, opacity: 0.9 });
      [[-55, 32, -30], [20, 36, 40], [75, 30, -55], [-30, 34, 75], [0, 38, -85]].forEach((c, i) => {
        const mesh = new T.Mesh(new T.SphereGeometry(5.2, 8, 6), cloudMat);
        mesh.position.set(c[0], c[1], c[2]);
        mesh.scale.set(2.5, 0.55, 1.35);
        scene.add(mesh);
        drift.push({ mesh: mesh, speed: 0.75 + i * 0.15 });
      });
    }

    const sky = new T.Mesh(new T.SphereGeometry(260, quality === 'low' ? 12 : 20, 10), new T.MeshBasicMaterial({
      map: makeTex(32, (g, s) => {
        const grd = g.createLinearGradient(0, 0, 0, s);
        grd.addColorStop(0, '#8ebbe0'); grd.addColorStop(0.55, '#c5e2f6'); grd.addColorStop(1, '#e7f4ea');
        g.fillStyle = grd; g.fillRect(0, 0, s, s);
      }, 1, 1),
      side: T.BackSide, depthWrite: false, fog: false
    }));
    sky.frustumCulled = false;
    scene.add(sky);

    const PCOUNT = quality === 'low' ? 20 : 48;
    pPos = new Float32Array(PCOUNT * 3);
    pVel = new Float32Array(PCOUNT * 3);
    pLife = new Float32Array(PCOUNT);
    for (let i = 0; i < PCOUNT; i++) pPos[i * 3 + 1] = -40;
    pGeo = new T.BufferGeometry();
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    points = new T.Points(pGeo, new T.PointsMaterial({ color: 0xe6d3b0, size: quality === 'low' ? 0.15 : 0.19, transparent: true, opacity: 0.82, depthWrite: false, sizeAttenuation: true }));
    points.frustumCulled = false;
    scene.add(points);

    function spawnBurst(px, py, pz, n, speed, up){
      if (!fancy && n > 2) n = 2;
      for (let i = 0; i < n; i++){
        const idx = pCursor; pCursor = (pCursor + 1) % PCOUNT;
        pLife[idx] = 0.3 + (i % 5) * 0.04;
        pPos[idx * 3] = px + (Math.random() - 0.5) * 0.35;
        pPos[idx * 3 + 1] = py;
        pPos[idx * 3 + 2] = pz + (Math.random() - 0.5) * 0.35;
        pVel[idx * 3] = (Math.random() - 0.5) * speed;
        pVel[idx * 3 + 1] = up * (0.45 + Math.random() * 0.65);
        pVel[idx * 3 + 2] = (Math.random() - 0.5) * speed;
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    const shared = {
      leg: boxGeo(0.16, 0.5, 0.16),
      arm: boxGeo(0.12, 0.46, 0.12),
      torso: boxGeo(0.44, 0.5, 0.26),
      shoe: boxGeo(0.17, 0.1, 0.24),
      head: new T.SphereGeometry(0.2, quality === 'low' ? 8 : 12, quality === 'low' ? 6 : 10),
      nose: new T.ConeGeometry(0.07, 0.18, 6),
      hat: new T.ConeGeometry(0.23, 0.3, 8),
      ring: new T.TorusGeometry(0.52, 0.04, 6, 14),
      blob: new T.CircleGeometry(0.48, quality === 'low' ? 10 : 16),
      skin: std(0xf0c9a7, 0.72),
      hair: new T.MeshStandardMaterial({ color: 0x3a2a24, roughness: 0.85 }),
      shoeMat: std(0x2c3138, 0.6),
      hatMat: new T.MeshStandardMaterial({ color: 0xffd35c, roughness: 0.45, emissive: 0x8a5a10, emissiveIntensity: 0.3 }),
      ringMat: new T.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffb020, emissiveIntensity: 0.85, roughness: 0.35 }),
      blobMat: new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: shadows ? 0.18 : 0.32, depthWrite: false })
    };

    function makePlayer(p){
      const group = new T.Group();
      const root = new T.Group();
      group.add(root);
      const base = p.me ? 0x4f62e0 : chaseColorFromId(p.id);
      const cloth = new T.MeshStandardMaterial({ color: base, roughness: 0.62 });
      cloth.userData.unique = true;
      function limb(geo, mat, px, py){
        const pivot = new T.Group();
        pivot.position.set(px, py, 0);
        const mesh = new T.Mesh(geo, mat);
        mesh.position.y = -0.24;
        mesh.castShadow = shadows;
        pivot.add(mesh);
        return { pivot: pivot, mesh: mesh };
      }
      const legL = limb(shared.leg, cloth, -0.12, 0.9);
      const legR = limb(shared.leg, cloth, 0.12, 0.9);
      const shoeL = new T.Mesh(shared.shoe, shared.shoeMat); shoeL.position.set(0, -0.22, 0.03); legL.mesh.add(shoeL);
      const shoeR = new T.Mesh(shared.shoe, shared.shoeMat); shoeR.position.set(0, -0.22, 0.03); legR.mesh.add(shoeR);
      const armL = limb(shared.arm, cloth, -0.32, 1.38);
      const armR = limb(shared.arm, cloth, 0.32, 1.38);
      const torso = new T.Mesh(shared.torso, cloth); torso.position.y = 1.18; torso.castShadow = shadows;
      const head = new T.Mesh(shared.head, shared.skin); head.position.y = 1.62; head.castShadow = shadows;
      const hair = new T.Mesh(shared.head, shared.hair); hair.scale.set(1.02, 0.5, 1.02); hair.position.y = 0.12; head.add(hair);
      const nose = new T.Mesh(shared.nose, shared.skin); nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.02, 0.2); head.add(nose);
      const hat = new T.Mesh(shared.hat, shared.hatMat); hat.position.y = 0.28; hat.visible = false; head.add(hat);
      const ring = new T.Mesh(shared.ring, shared.ringMat); ring.rotation.x = Math.PI / 2; ring.visible = false;
      const blob = new T.Mesh(shared.blob, shared.blobMat); blob.rotation.x = -Math.PI / 2;
      root.add(legL.pivot, legR.pivot, armL.pivot, armR.pivot, torso, head);
      group.add(ring, blob);
      group.userData = {
        cloth: cloth, base: base, root: root, head: head, torso: torso, hat: hat, ring: ring, blob: blob, label: null,
        legL: legL.pivot, legR: legR.pivot, armL: armL.pivot, armR: armR.pivot,
        phase: (chaseHash(p.id) % 628) / 100, lastStep: 0, ready: false, color: base
      };
      group.userData.lastStep = Math.floor(group.userData.phase / Math.PI);
      scene.add(group);
      meshes.set(p.id, group);
      return group;
    }

    function animateAvatar(u, dt, speed, grounded, vy, tagged, now){
      const moving = speed > 0.45;
      const run = speed > 6.25;
      if (moving) u.phase += dt * (run ? 13.5 : 8.2) * chaseClamp(speed / (run ? 8.8 : 5.2), 0.6, 1.3);
      const amp = reducedMotion ? (moving ? 0.28 : 0) : (moving ? (run ? 0.95 : 0.6) : 0);
      const swing = Math.sin(u.phase) * amp;
      if (!grounded){
        const lift = vy > 0 ? -1.2 : -0.65;
        u.armL.rotation.x = lift; u.armR.rotation.x = lift;
        u.legL.rotation.x = 0.4; u.legR.rotation.x = vy > 0 ? -0.25 : 0.5;
      } else {
        u.armL.rotation.x = moving ? swing : 0.15;
        u.armR.rotation.x = moving ? -swing : 0.15;
        u.legL.rotation.x = -swing;
        u.legR.rotation.x = swing;
        u.armL.rotation.z = moving ? 0 : 0.1;
        u.armR.rotation.z = moving ? 0 : -0.1;
      }
      const breath = (!moving && !reducedMotion) ? 1 + Math.sin(now * 0.003) * 0.018 : 1;
      u.torso.scale.y = breath;
      u.root.rotation.x = moving && grounded ? (run ? 0.16 : 0.08) : 0;
      u.root.position.y = (grounded && moving && !reducedMotion) ? Math.abs(Math.sin(u.phase)) * (run ? 0.07 : 0.035) : 0;
      u.hat.visible = !!tagged;
      u.ring.visible = !!tagged;
      if (tagged && !reducedMotion){
        const s = 1 + Math.sin(now * 0.008) * 0.08;
        u.ring.scale.set(s, s, 1);
        u.hat.rotation.y = now * 0.002;
      }
      const step = Math.floor(u.phase / Math.PI);
      const stepped = moving && grounded && step !== u.lastStep;
      u.lastStep = step;
      return stepped;
    }

    /**
     * Вычисляет высоту опоры (земля, площадка, перекрытие/крыша или лестничный марш)
     * в точке (px, pz) при текущей высоте игрока py.
     */
    function getSupportHeight(px, pz, py){
      let sup = 0;
      const footMargin = 0.24;

      for (let i = 0; i < surfaces.length; i++){
        const s = surfaces[i];
        const inside = s.type === 'circle'
          ? Math.hypot(px - s.x, pz - s.z) <= s.r + footMargin
          : Math.abs(px - s.x) <= s.hx + footMargin && Math.abs(pz - s.z) <= s.hz + footMargin;
        if (inside){
          // Опираемся на поверхность, если ноги не намного выше или если поднимаемся снизу.
          if (s.topY <= py + 0.65 && s.topY > sup){
            sup = s.topY;
          }
        }
      }

      for (let i = 0; i < ramps.length; i++){
        const r = ramps[i];
        if (Math.abs(px - r.x) <= r.hx + footMargin && Math.abs(pz - r.z) <= r.hz + footMargin){
          let t = 0;
          if (r.axis === 'z'){
            const span = Math.max(0.01, r.hz * 2);
            const raw = (pz - (r.z - r.hz)) / span;
            t = r.dir > 0 ? raw : (1 - raw);
          } else {
            const span = Math.max(0.01, r.hx * 2);
            const raw = (px - (r.x - r.hx)) / span;
            t = r.dir > 0 ? raw : (1 - raw);
          }
          t = chaseClamp(t, 0, 1);
          const ry = r.y0 + (r.y1 - r.y0) * t;
          if (ry <= py + 0.24 && ry > sup){
            sup = ry;
          }
        }
      }

      return sup;
    }

    function overlapsObstacle(o, px, pz, pad){
      const dx = px - o.x, dz = pz - o.z;
      if (o.type === 'circle') return dx * dx + dz * dz < (o.r + pad) * (o.r + pad);
      return Math.abs(dx) < o.hx + pad && Math.abs(dz) < o.hz + pad;
    }

    function isBlocked(px, pz, curY){
      const pad = PLAYER_HITBOX_RADIUS;
      const py = curY !== undefined ? curY : y;
      const headY = py + 1.65;
      for (let i = 0; i < obstacles.length; i++){
        const o = obstacles[i];
        if (headY <= o.minY + 0.08 || py >= o.maxY - 0.08) continue;
        if (overlapsObstacle(o, px, pz, pad)) return true;
      }

      // Несущие марши закрывают пространство снизу: игрок не может провалиться сквозь ступени.
      for (let i = 0; i < ramps.length; i++){
        const r = ramps[i];
        if (!r.solid) continue;
        if (Math.abs(px - r.x) > r.hx + pad || Math.abs(pz - r.z) > r.hz + pad) continue;
        let t = r.axis === 'z'
          ? (pz - (r.z - r.hz)) / Math.max(0.01, r.hz * 2)
          : (px - (r.x - r.hx)) / Math.max(0.01, r.hx * 2);
        t = chaseClamp(r.dir > 0 ? t : 1 - t, 0, 1);
        const rampY = r.y0 + (r.y1 - r.y0) * t;
        if (py < rampY - 0.20 && headY > rampY - 0.18) return true;
      }
      return false;
    }

    // Проверка линии от игрока к камере по 3D-объёмам стен и объектов.
    // Камера сокращает дистанцию до первого препятствия, поэтому не заглядывает сквозь стены.
    function cameraPathBlocked(ax, ay, az, bx, by, bz){
      const dx=bx-ax, dy=by-ay, dz=bz-az;
      const distance=Math.hypot(dx,dy,dz);
      const steps=Math.max(2,Math.ceil(distance/0.22));
      for(let step=2;step<=steps;step++){
        const t=step/steps, px=ax+dx*t, py=ay+dy*t, pz=az+dz*t;
        for(let i=0;i<obstacles.length;i++){
          const o=obstacles[i];
          if(py<o.minY-0.12 || py>o.maxY+0.12) continue;
          if(o.type==='circle'){
            const ox=px-o.x, oz=pz-o.z;
            if(ox*ox+oz*oz<(o.r+0.12)*(o.r+0.12)) return t;
          } else if(Math.abs(px-o.x)<o.hx+0.12 && Math.abs(pz-o.z)<o.hz+0.12) return t;
        }
      }
      return 1;
    }

    // Проверяем весь вертикальный отрезок прыжка, а не только конечную позицию кадра.
    // Это не позволяет проскочить сквозь камни, лавки и другие препятствия на высокой скорости.
    function isVerticalPathBlocked(px, pz, fromY, toY){
      const pad = PLAYER_HITBOX_RADIUS;
      const lowerFeet = Math.min(fromY, toY);
      const upperHead = Math.max(fromY, toY) + 1.65;
      for (let i = 0; i < obstacles.length; i++){
        const o = obstacles[i];
        if (upperHead <= o.minY + 0.08 || lowerFeet >= o.maxY - 0.08) continue;
        if (overlapsObstacle(o, px, pz, pad)) return true;
      }
      // Вертикальный прыжок также не может прошить нижнюю сторону лестничного марша.
      for (let i = 0; i < ramps.length; i++){
        const r = ramps[i];
        if (!r.solid) continue;
        if (Math.abs(px - r.x) > r.hx + pad || Math.abs(pz - r.z) > r.hz + pad) continue;
        let t = r.axis === 'z'
          ? (pz - (r.z - r.hz)) / Math.max(0.01, r.hz * 2)
          : (px - (r.x - r.hx)) / Math.max(0.01, r.hx * 2);
        t = chaseClamp(r.dir > 0 ? t : 1 - t, 0, 1);
        const rampY = r.y0 + (r.y1 - r.y0) * t;
        if (lowerFeet < rampY - 0.20 && upperHead > rampY - 0.18) return true;
      }
      return false;
    }

    freePoint = function(px, pz){
      if (!isBlocked(px, pz, 0)) return { x: px, z: pz };
      for (let r = 0.6; r <= 10; r += 0.6){
        for (let a = 0; a < 12; a++){
          const ang = a / 12 * Math.PI * 2;
          const nx = chaseClamp(px + Math.cos(ang) * r, -edge, edge);
          const nz = chaseClamp(pz + Math.sin(ang) * r, -edge, edge);
          if (!isBlocked(nx, nz, 0)) return { x: nx, z: nz };
        }
      }
      return { x: px, z: pz };
    };

    function resize(){
      const w = Math.max(1, canvas.clientWidth || canvasWrap.clientWidth || 640);
      const h = Math.max(1, canvas.clientHeight || canvasWrap.clientHeight || 360);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvasWrap);
    resize();

    function onCamDown(e){
      if (e.button !== undefined && e.button !== 0) return;
      draggingCamera = true;
      lastPointerX = e.clientX; lastPointerY = e.clientY;
      chaseCapture(canvas, e.pointerId);
      hideTeach();
      audio.resume();
    }
    function onCamMove(e){
      if (!draggingCamera) return;
      const dx = e.clientX - lastPointerX, dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX; lastPointerY = e.clientY;
      targetYaw -= dx * 0.0052;
      targetPitch = chaseClamp(targetPitch + dy * 0.0034, 0.14, 1.12);
    }
    function onCamUp(){ draggingCamera = false; }
    canvas.addEventListener('pointerdown', onCamDown);
    canvas.addEventListener('pointermove', onCamMove);
    canvas.addEventListener('pointerup', onCamUp);
    canvas.addEventListener('pointercancel', onCamUp);
    canvas.addEventListener('lostpointercapture', onCamUp);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('keydown', keyDown);
    document.addEventListener('keyup', keyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);

    if (touch){
      const joystick = stage.querySelector('[data-chase-joystick]');
      const runButton = stage.querySelector('.chase-run-toggle');
      const jumpButton = stage.querySelector('.chase-jump');
      joystick?.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        joystickPointerId = e.pointerId;
        chaseCapture(joystick, e.pointerId);
        window.addEventListener('pointermove', onJoyMove, { passive: false });
        window.addEventListener('pointerup', onJoyEnd);
        window.addEventListener('pointercancel', onJoyEnd);
        onJoyMove(e);
        hideTeach();
        audio.resume();
      });
      const dock = stage.querySelector('.chase-mobile-control-dock');
      dock?.addEventListener('contextmenu', e => e.preventDefault());
      runButton?.addEventListener('pointerdown', e => {
        if (runPointer !== null || (e.button !== undefined && e.button !== 0)) return;
        e.preventDefault();
        runPointer = e.pointerId;
        mobileSprintHold = true;
        sprintDownAt = performance.now();
        chaseCapture(runButton, e.pointerId);
        syncSprint();
        audio.resume();
      });
      function endRun(e){
        if (runPointer === null || (e && e.pointerId !== undefined && e.pointerId !== runPointer)) return;
        const short = performance.now() - sprintDownAt < 280;
        runPointer = null;
        mobileSprintHold = false;
        if (short && e && e.type === 'pointerup') mobileSprintLock = !mobileSprintLock;
        syncSprint();
      }
      runButton?.addEventListener('pointerup', endRun);
      runButton?.addEventListener('pointercancel', e => { mobileSprintHold = false; runPointer = null; syncSprint(); });
      jumpButton?.addEventListener('pointerdown', e => {
        if (e.button !== undefined && e.button !== 0) return;
        e.preventDefault();
        jumpBuffer = 0.12;
        jumpButton.classList.add('is-active');
        audio.resume();
        chaseBuzz(10);
      });
      jumpButton?.addEventListener('pointerup', () => jumpButton.classList.remove('is-active'));
      jumpButton?.addEventListener('pointercancel', () => jumpButton.classList.remove('is-active'));
    }

    const desiredCam = new T.Vector3();
    const desiredLook = new T.Vector3();
    const smoothCam = new T.Vector3();
    const smoothLook = new T.Vector3();

    function drawMinimap(){
      if (!minimapCtx) return;
      const w = minimap.width, h = minimap.height, g = minimapCtx;
      const span = edge * 2 + 8;
      const off = edge + 4;
      g.clearRect(0, 0, w, h);
      g.fillStyle = 'rgba(18, 40, 28, 0.55)';
      g.fillRect(0, 0, w, h);
      const pt = (wx, wz) => [(wx + off) / span * w, (1 - (wz + off) / span) * h];

      g.strokeStyle = 'rgba(214, 196, 150, 0.85)';
      g.lineWidth = 2.5;
      g.beginPath();
      [
        [-edge, 0, edge, 0], [0, -edge, 0, edge],
        [-42, -edge, -42, edge], [42, -edge, 42, edge],
        [-84, -edge, -84, edge], [84, -edge, 84, edge],
        [-edge, 43, edge, 43], [-edge, -65, edge, -65],
        [-edge, 92, edge, 92], [-edge, -92, edge, -92]
      ].forEach(seg => {
        const a = pt(seg[0], seg[1]), b = pt(seg[2], seg[3]);
        g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]);
      });
      g.stroke();

      g.fillStyle = 'rgba(70, 160, 190, 0.85)';
      const lake = pt(29, 25);
      g.beginPath(); g.ellipse(lake[0], lake[1], 11 / span * w, 10 / span * h, 0, 0, Math.PI * 2); g.fill();

      g.fillStyle = 'rgba(190, 170, 140, 0.9)';
      mapData.houses.concat(mapData.walks).forEach(b => {
        const p = pt(b.x, b.z);
        g.fillRect(p[0] - b.w / span * w / 2, p[1] - b.d / span * h / 2, b.w / span * w, b.d / span * h);
      });

      g.fillStyle = 'rgba(145, 175, 205, 0.95)';
      mapData.panels.forEach(b => {
        const p = pt(b.x, b.z);
        g.fillRect(p[0] - b.w / span * w / 2, p[1] - b.d / span * h / 2, b.w / span * w, b.d / span * h);
      });

      g.fillStyle = '#38e8c6';
      mapData.trampolines.forEach(t => {
        const p = pt(t.x, t.z);
        g.beginPath(); g.arc(p[0], p[1], Math.max(2, (t.r || 2.3) / span * w), 0, Math.PI * 2); g.fill();
      });

      players.forEach(p => {
        const px = p.me ? x : (meshes.get(p.id) ? meshes.get(p.id).position.x : Number(p.x) || 0);
        const pz = p.me ? z : (meshes.get(p.id) ? meshes.get(p.id).position.z : Number(p.z) || 0);
        const mp = pt(px, pz);
        g.fillStyle = p.tagged ? '#ff5d73' : (p.me ? '#7d8cff' : '#3ddeaf');
        g.beginPath(); g.arc(mp[0], mp[1], p.me ? 4 : 3, 0, Math.PI * 2); g.fill();
      });
    }

    function animate(now){
      if (dead || !stage.isConnected) return;
      raf = requestAnimationFrame(animate);
      now = now || performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000 || 0.016));
      lastFrame = now;

      if (!fpsChecked){
        fpsFrames++;
        if (fpsFrames > 90){ fpsAccum += dt; fpsSamples++; }
        if (fpsSamples > 100){
          fpsChecked = true;
          const fps = fpsSamples / Math.max(0.001, fpsAccum);
          if (fps < 24 && renderer.shadowMap.enabled){
            renderer.shadowMap.enabled = false;
            renderer.setPixelRatio(1);
            fancy = false;
            scene.traverse(o => { if (o.castShadow) o.castShadow = false; });
          }
        }
      }

      const pad = readPad();
      if (pad.jump && !padJumpWas) jumpBuffer = 0.12;
      padJumpWas = pad.jump;
      if (pad.lookX || pad.lookY){
        targetYaw += pad.lookX * dt * 2.15;
        targetPitch = chaseClamp(targetPitch + pad.lookY * dt * 1.35, 0.14, 1.12);
      }

      const turnK = 1 - Math.exp(-dt * (reducedMotion ? 28 : 16));
      cameraYaw = chaseLerpAngle(cameraYaw, targetYaw, turnK);
      cameraPitch = chaseLerp(cameraPitch, targetPitch, turnK);

      const activeRound = roomStatus !== 'waiting' && roomStatus !== 'finished' && roomStatus !== '';
      if (roundOver){ vx = 0; vz = 0; }

      const kf = (keys.forward ? 1 : 0) - (keys.backward ? 1 : 0);
      const ks = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const forward = roundOver ? 0 : chaseClamp(kf - joystickY - pad.y, -1, 1);
      const side = roundOver ? 0 : chaseClamp(ks - joystickX + pad.x, -1, 1);
      const inputMag = Math.hypot(forward, side);

      const currentFloor = getSupportHeight(x, z, y);
      const nearGround = (y - currentFloor) <= 0.12;

      const sprintRequested = !roundOver && inputMag > 0.2 && nearGround && (keys.sprint || mobileSprintHold || mobileSprintLock || pad.sprint);
      let sprinting = false;
      if (sprintRequested && stamina > 8){
        stamina = Math.max(0, stamina - dt * 32);
        sprinting = stamina > 0.5;
      } else {
        stamina = Math.min(100, stamina + dt * (stamina < 25 ? 14 : 22));
      }

      const maxSpeed = sprinting ? 8.8 : 5.2;
      let wishX = 0, wishZ = 0;
      if (inputMag > 0.001){
        const inv = 1 / inputMag;
        const fx = forward * inv, sx = side * inv;
        const forwardX = Math.sin(cameraYaw), forwardZ = Math.cos(cameraYaw);
        const rightX = Math.cos(cameraYaw), rightZ = -Math.sin(cameraYaw);
        wishX = forwardX * fx + rightX * sx;
        wishZ = forwardZ * fx + rightZ * sx;
      }

      const accel = 1 - Math.exp(-dt * (!nearGround ? 3.2 : 12));
      vx += (wishX * maxSpeed - vx) * accel;
      vz += (wishZ * maxSpeed - vz) * accel;
      if (!inputMag && nearGround){
        const damp = 1 - Math.exp(-dt * 14);
        vx -= vx * damp; vz -= vz * damp;
        if (Math.hypot(vx, vz) < 0.05){ vx = 0; vz = 0; }
      }

      const nx = chaseClamp(x + vx * dt, -edge, edge);
      const nz = chaseClamp(z + vz * dt, -edge, edge);
      // Проверяем проход с учётом подъёма по лестнице прямо перед собой
      const probeY = Math.max(y, getSupportHeight(nx, z, y + 0.35));
      if (!isBlocked(nx, z, probeY)) x = nx; else vx = 0;
      const probeYZ = Math.max(y, getSupportHeight(x, nz, y + 0.35));
      if (!isBlocked(x, nz, probeYZ)) z = nz; else vz = 0;

      const speed = Math.hypot(vx, vz);
      if (inputMag > 0.12 && speed > 0.2) rotation = chaseLerpAngle(rotation, Math.atan2(wishX, wishZ), 1 - Math.exp(-dt * 12));

      const floorAtPos = getSupportHeight(x, z, y);
      const grounded = y <= floorAtPos + 0.025 && verticalVelocity <= 0.05;
      if (grounded){
        y = floorAtPos;
        coyote = 0.09;
      } else {
        coyote = Math.max(0, coyote - dt);
      }
      if (jumpBuffer > 0) jumpBuffer = Math.max(0, jumpBuffer - dt);

      // Проверка попадания на батут
      let bouncedOnTrampoline = false;
      for (let i = 0; i < trampolines.length; i++){
        const tr = trampolines[i];
        const dist = Math.hypot(x - tr.x, z - tr.z);
        if (dist <= tr.r && y <= tr.topY + 0.25 && verticalVelocity <= 1.0){
          verticalVelocity = tr.bounce;
          y = tr.topY + 0.02;
          coyote = 0;
          jumpBuffer = 0;
          wasAir = true;
          bouncedOnTrampoline = true;
          tr.spring = 1.0;
          audio.boing();
          if (!reducedMotion) camShake = Math.max(camShake, 0.14);
          if (fancy) spawnBurst(x, tr.topY + 0.15, z, 10, 3.2, 3.4);
          break;
        }
      }

      if (!bouncedOnTrampoline && !roundOver && jumpBuffer > 0 && (grounded || coyote > 0)){
        verticalVelocity = 7.2;
        y = floorAtPos + 0.01;
        coyote = 0;
        jumpBuffer = 0;
        wasAir = true;
        audio.jump();
        if (fancy) spawnBurst(x, floorAtPos + 0.12, z, 5, 1.4, 1.6);
      }

      if (!bouncedOnTrampoline && (!grounded || verticalVelocity > 0)){
        const previousY = y;
        const nextY = y + verticalVelocity * dt;
        if (verticalVelocity > 0 && isVerticalPathBlocked(x, z, previousY, nextY)){
          // Голова/тело упёрлись в препятствие сверху или снизу — гасим импульс.
          verticalVelocity = 0;
        } else {
          y = nextY;
          verticalVelocity -= 19 * dt;
        }
        const newFloor = getSupportHeight(x, z, y);
        if (y <= newFloor && verticalVelocity <= 0){
          y = newFloor;
          verticalVelocity = 0;
          if (wasAir){
            wasAir = false;
            audio.land();
            if (fancy) spawnBurst(x, newFloor + 0.1, z, 8, 2.2, 2.4);
            if (!reducedMotion) camShake = Math.max(camShake, 0.1);
          }
        }
      }

      // Анимация пружин батутов
      for (let i = 0; i < trampolines.length; i++){
        const tr = trampolines[i];
        if (tr.spring > 0){
          tr.spring = Math.max(0, tr.spring - dt * 3.8);
          const s = Math.sin(tr.spring * Math.PI * 2) * tr.spring * 0.14;
          tr.padMesh.position.y = 0.36 - s;
        }
      }

      if (staminaEl){
        const show = stamina < 99.2;
        staminaEl.hidden = !show;
        staminaEl.classList.toggle('is-low', stamina < 28);
        const bar = staminaEl.firstElementChild;
        if (bar) bar.style.width = stamina.toFixed(1) + '%';
      }

      const own = players.find(p => p.me);
      if (own){ own.x = x; own.z = z; own.y = y; own.rotation = rotation; }

      const live = new Set();
      for (let i = 0; i < players.length; i++){
        const p = players[i];
        live.add(String(p.id));
        let m = meshes.get(p.id);
        if (!m) m = makePlayer(p);
        const u = m.userData;
        const px = Number(p.x) || 0, pz = Number(p.z) || 0, py = Number(p.y) || 0;
        let animSpeed = speed, animVy = verticalVelocity;
        let animGround = nearGround;
        if (p.me){
          m.position.set(x, y, z);
          m.rotation.y = rotation;
        } else {
          animSpeed = chaseClamp(Math.hypot(px - m.position.x, pz - m.position.z) / Math.max(dt, 0.016), 0, 12);
          animVy = (py - (u.prevY || py)) / Math.max(dt, 0.016);
          const otherFloor = getSupportHeight(px, pz, py);
          animGround = (py - otherFloor) <= 0.12;
          if (!u.ready){
            m.position.set(px, py, pz);
            m.rotation.y = Number(p.rotation) || 0;
            u.ready = true;
          } else {
            const k = 1 - Math.exp(-dt * 12);
            m.position.x = chaseLerp(m.position.x, px, k);
            m.position.y = chaseLerp(m.position.y, py, k);
            m.position.z = chaseLerp(m.position.z, pz, k);
            if (u.lx !== undefined){
              const fdx = px - u.lx, fdz = pz - u.lz;
              if (fdx * fdx + fdz * fdz > 0.0008) u.face = Math.atan2(fdx, fdz);
            }
            u.lx = px; u.lz = pz;
            const face = u.face !== undefined ? u.face : (Number(p.rotation) || 0);
            m.rotation.y = chaseLerpAngle(m.rotation.y, face, 1 - Math.exp(-dt * 10));
          }
        }
        u.prevY = p.me ? y : py;
        const stepped = animateAvatar(u, dt, p.me ? speed : animSpeed, animGround, p.me ? verticalVelocity : animVy, p.tagged, now);
        if (p.me && stepped && speed > 1.2 && !roundOver){
          audio.step();
          if (fancy) spawnBurst(x, y + 0.08, z, 1, 0.8, 0.8);
        }
        const col = p.tagged ? 0xd94e61 : u.base;
        if (u.color !== col){ u.color = col; u.cloth.color.setHex(col); }
        if (p.tagged) u.cloth.emissive.setHex(0x5a1420); else u.cloth.emissive.setHex(0x000000);
        u.cloth.emissiveIntensity = p.tagged ? 0.28 + Math.sin(now * 0.01) * 0.12 : 0;
        const gy = 0.045;
        u.blob.position.y = gy;
        u.ring.position.y = gy + 0.02;
        const sc = chaseClamp(1 - (m.position.y - getSupportHeight(m.position.x, m.position.z, m.position.y)) * 0.12, 0.35, 1);
        u.blob.scale.setScalar(sc);
        if (!p.me && quality !== 'low' && !u.label && p.username){
          u.label = chaseNameSprite(T, p.username);
          m.add(u.label);
        }
        if (u.label) u.label.material.color.setHex(p.tagged ? 0xffd0d4 : 0xffffff);
      }

      for (const [id, m] of meshes){
        if (!live.has(String(id))){ disposePlayer(m); meshes.delete(id); }
      }

      if (pLife){
        let alive = false;
        for (let i = 0; i < pLife.length; i++){
          if (pLife[i] <= 0){ pPos[i * 3 + 1] = -40; continue; }
          alive = true;
          pLife[i] -= dt;
          pPos[i * 3] += pVel[i * 3] * dt;
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
          pVel[i * 3 + 1] -= 3.2 * dt;
        }
        if (alive) pGeo.attributes.position.needsUpdate = true;
      }

      for (let i = 0; i < drift.length; i++){
        const c = drift[i];
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > edge + 25) c.mesh.position.x = -(edge + 25);
      }

      if (lakeMesh) lakeMesh.position.y = 0.22 + Math.sin(now * 0.0016) * 0.035;
      if (fountainMesh) fountainMesh.position.y = 0.78 + Math.sin(now * 0.004) * 0.06;

      const orbit = 7.7 + fovBlend * 1.2;
      const distH = Math.max(0.4, Math.cos(cameraPitch) * orbit);
      let pull = distH;
      for (let i = 0; i < 5; i++){
        const vScaleTry = pull / distH;
        const cx = x - Math.sin(cameraYaw) * pull;
        const cy = y + 1.45 + Math.sin(cameraPitch) * orbit * vScaleTry;
        const cz = z - Math.cos(cameraYaw) * pull;
        const hitAt = cameraPathBlocked(x, y + 1.25, z, cx, cy, cz);
        if (hitAt >= 1) break;
        pull = Math.max(0.18, pull * Math.max(0.04, hitAt - 0.07));
      }
      const vScale = pull / distH;
      desiredCam.set(x - Math.sin(cameraYaw) * pull, y + 1.45 + Math.sin(cameraPitch) * orbit * vScale, z - Math.cos(cameraYaw) * pull);
      desiredLook.set(x, y + 1.0, z);

      if (camSnap && hasInitialPosition){
        smoothCam.copy(desiredCam);
        smoothLook.copy(desiredLook);
        camSnap = false;
      } else if (!camSnap){
        smoothCam.lerp(desiredCam, 1 - Math.exp(-dt * (reducedMotion ? 14 : 5.6)));
        smoothLook.lerp(desiredLook, 1 - Math.exp(-dt * (reducedMotion ? 16 : 8)));
      } else {
        smoothCam.copy(desiredCam);
        smoothLook.copy(desiredLook);
      }

      if (camShake > 0.001 && !reducedMotion){
        smoothCam.x += Math.sin(now * 0.05) * camShake;
        smoothCam.y += Math.cos(now * 0.07) * camShake * 0.55;
        camShake *= Math.exp(-dt * 5.5);
      } else camShake = 0;

      camera.position.copy(smoothCam);
      camera.lookAt(smoothLook);

      const wantFov = 66 + fovBlend * 7;
      if (Math.abs(camera.fov - wantFov) > 0.03){
        camera.fov = chaseLerp(camera.fov, wantFov, 1 - Math.exp(-dt * 5));
        camera.updateProjectionMatrix();
      }
      fovBlend = chaseLerp(fovBlend, sprinting ? 1 : 0, 1 - Math.exp(-dt * 4));

      let nearest = 999, nearestP = null, tagP = null;
      for (let i = 0; i < players.length; i++){
        const p = players[i];
        if (p.tagged) tagP = p;
        if (p.me) continue;
        const m = meshes.get(p.id);
        const px = m ? m.position.x : Number(p.x) || 0;
        const pz = m ? m.position.z : Number(p.z) || 0;
        const d = Math.hypot(px - x, pz - z);
        if (d < nearest){ nearest = d; nearestP = p; }
      }

      meIsTagged = !!(tagP && tagP.me);
      canvasWrap.classList.toggle('is-tagged', meIsTagged && !roundOver);
      if (meIsTagged && activeRound && nearest < 24){
        heartAcc += dt;
        const interval = chaseLerp(0.92, 0.4, 1 - chaseClamp(nearest / 24, 0, 1));
        if (heartAcc >= interval){ heartAcc = 0; audio.heart(); }
      } else heartAcc = 0;

      const trackTarget = meIsTagged ? nearestP : (tagP && !tagP.me ? tagP : null);
      if (tracker && trackTarget && activeRound){
        const m = meshes.get(trackTarget.id);
        const tx = m ? m.position.x : Number(trackTarget.x) || 0;
        const tz = m ? m.position.z : Number(trackTarget.z) || 0;
        const dx = tx - x, dz = tz - z;
        const dist = Math.hypot(dx, dz);
        const rel = Math.atan2(dx, dz) - cameraYaw;
        tracker.hidden = dist < 3.5;
        if (trackerArrow) trackerArrow.style.transform = 'rotate(' + rel + 'rad)';
        if (trackerLabel) trackerLabel.textContent = (meIsTagged ? 'ближайший ' : 'водящий ') + Math.round(dist) + ' м';
      } else if (tracker) tracker.hidden = true;

      miniAcc += dt;
      if (miniAcc > 0.08){ miniAcc = 0; drawMinimap(); }
      renderer.render(scene, camera);
    }

    teachTimer = setTimeout(hideTeach, 7500);
    animate(performance.now());

    async function refresh(){
      if (refreshInFlight || dead) return;
      refreshInFlight = true;
      try {
        const d = await api('/api/games/chase/rooms/' + encodeURIComponent(roomId));
        if (dead) return;
        if (!d || !d.room) throw new Error('Комната не найдена');
        players = d.players || [];
        roomStatus = d.room.status || '';
        roundOver = roomStatus === 'finished';
        const ranked = players.slice().sort((a, b) => (a.caught_count || 0) - (b.caught_count || 0) || (b.score || 0) - (a.score || 0));
        const tagP = players.find(p => p.tagged);
        const tagId = tagP ? String(tagP.id) : '';
        const meTag = !!(tagP && tagP.me);
        if (seenTag && tagId !== prevTagId){
          if (meTag){ audio.caught(); flash('bad'); chaseBuzz(35); camShake = Math.max(camShake, 0.16); }
          else if (prevMeTag){ audio.success(); flash('good'); chaseBuzz(18); }
        }
        seenTag = true; prevTagId = tagId; prevMeTag = meTag;
        if (roundOver && !roundFinishedNotified){
          roundFinishedNotified = true;
          const place = ranked.findIndex(p => p.me) + 1;
          if (place > 0){
            const prize = place === 1 ? 6 : place === 2 ? 4 : Math.max(1, Math.floor((13 - place) / 5));
            showToast('Раунд завершён! Место: ' + place + '. +' + prize + ' монет.', 'success');
            audio.finish();
            if (banner){ banner.hidden = false; banner.classList.remove('is-urgent'); banner.textContent = 'Раунд завершён · место ' + place + ' · +' + prize + ' монет'; }
          }
        }
        const self = players.find(p => p.me);
        if (self && !hasInitialPosition){
          const spot = freePoint(Number(self.x) || 0, Number(self.z) || 0);
          x = spot.x; z = spot.z;
          const sy = Number(self.y) || 0;
          y = Math.max(sy, getSupportHeight(x, z, sy));
          rotation = Number(self.rotation) || 0;
          hasInitialPosition = true;
          camSnap = true;
        }
        const rem = Math.max(0, Math.floor(Number(d.room.remainingSeconds) || 0));
        const who = (tagP && tagP.username) ? tagP.username : 'Игрок';
        if (roomStatus === 'waiting') stateEl.textContent = 'Комната ' + roomId + ' · ожидание игроков…';
        else if (roomStatus === 'finished') stateEl.textContent = 'Комната ' + roomId + ' · Раунд завершён';
        else stateEl.textContent = 'Комната ' + roomId + ' · ' + who + ' водит · ' + chaseFormatTime(rem);
        if (!roundFinishedNotified && banner){
          if (roomStatus === 'waiting'){ banner.hidden = false; banner.classList.remove('is-urgent'); banner.textContent = 'Ожидание игроков — нужно минимум двое'; }
          else if (roomStatus !== 'finished' && rem <= 10 && rem > 0){ banner.hidden = false; banner.classList.add('is-urgent'); banner.textContent = 'Осталось ' + rem + ' с'; }
          else banner.hidden = true;
        }
        if (roomStatus !== 'waiting' && roomStatus !== 'finished' && rem <= 10 && rem > 0 && rem !== lastBeepSec){
          lastBeepSec = rem;
          audio.tick();
        }
        list.replaceChildren();
        ranked.forEach((p, index) => {
          const b = document.createElement('span');
          b.className = 'chase-player-chip' + (p.tagged ? ' tagged' : '') + (p.me ? ' is-me' : '');
          b.textContent = (index + 1) + '. ' + (p.me ? 'Ты: ' : '@') + (p.username || 'Игрок') + (p.tagged ? ' · водит' : '') + ' · поймали: ' + (p.caught_count || 0);
          list.append(b);
        });
      } catch (e) {
        stateEl.textContent = e.message || 'Нет связи с комнатой';
      } finally {
        refreshInFlight = false;
      }
    }

    poll = setInterval(refresh, quality === 'low' ? 450 : 340);
    moveTimer = setInterval(async () => {
      if (dead || moveInFlight || !hasInitialPosition || roundOver) return;
      moveInFlight = true;
      try {
        await api('/api/games/chase/rooms/' + encodeURIComponent(roomId) + '/move', {
          method: 'POST',
          body: JSON.stringify({
            x: Math.round(x * 1000) / 1000,
            z: Math.round(z * 1000) / 1000,
            y: Math.round(y * 1000) / 1000,
            rotation: Math.round(rotation * 1000) / 1000
          })
        });
      } catch (e) {}
      finally { moveInFlight = false; }
    }, 120);
    await refresh();
  } catch (e) {
    if (stateEl) stateEl.textContent = e.message || 'Не удалось запустить игру';
  }
  gameCleanup = cleanup;
}
  function startTtt(){
    startStage('Крестики-нолики','⭕',`<div class="ttt-mode-chooser"><button class="primary ttt-bot-mode" type="button"><span>🤖</span><b>С ботом</b><small>Играй против компьютера</small></button><button class="secondary ttt-online-mode" type="button"><span>🌐</span><b>По интернету</b><small>Приглашение другого пользователя по юзернейму</small></button><button class="secondary ttt-local-mode" type="button"><span>👥</span><b>За одним устройством</b><small>Два игрока по очереди</small></button></div>`);
    $('.game-restart',stage).classList.add('hidden');
    $('.ttt-bot-mode',stage).addEventListener('click',()=>startLocalTtt(true));
    $('.ttt-local-mode',stage).addEventListener('click',()=>startLocalTtt(false));
    $('.ttt-online-mode',stage).addEventListener('click',()=>startOnlineLobby('ttt'));
  }
  function startLocalTtt(withBot=false){
    let board=Array(9).fill(''),turn='X',done=false,botTimer=null,thinking=false;
    startStage('Крестики-нолики','⭕',`<div class="ttt-status">Ходит: X</div><div class="ttt-board"></div><p class="game-hint">${withBot?'Ты играешь за X, бот — за O.':'Локальная игра на двоих за одним устройством.'}</p>`);const grid=$('.ttt-board',stage),status=$('.ttt-status',stage);
    const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    function result(){const winner=lines.find(line=>board[line[0]]&&board[line[0]]===board[line[1]]&&board[line[1]]===board[line[2]]);if(winner)return board[winner[0]];return board.every(Boolean)?'draw':null;}
    function minimax(player,depth){const outcome=result();if(outcome==='O')return 10-depth;if(outcome==='X')return depth-10;if(outcome==='draw')return 0;const choices=[];for(let i=0;i<9;i++)if(!board[i]){board[i]=player;const score=minimax(player==='O'?'X':'O',depth+1);board[i]='';choices.push({i,score});}return player==='O'?Math.max(...choices.map(c=>c.score)):Math.min(...choices.map(c=>c.score));}
    function botMove(){if(done||!withBot||turn!=='O')return;thinking=true;status.textContent='Бот думает…';botTimer=setTimeout(()=>{if(done)return;let best=-Infinity,opts=[];for(let i=0;i<9;i++)if(!board[i]){board[i]='O';const score=minimax('X',0);board[i]='';if(score>best){best=score;opts=[i];}else if(score===best)opts.push(i);}if(opts.length)board[opts[Math.floor(Math.random()*opts.length)]]='O';turn='X';thinking=false;check();render();},300);}
    function check(){const outcome=result();if(outcome==='X'||outcome==='O'){done=true;status.textContent=withBot?(outcome==='X'?'Ты победил!':'Бот победил!'):`Победили ${outcome}!`;return;}if(outcome==='draw'){done=true;status.textContent='Ничья!';return;}status.textContent=withBot?(turn==='X'?'Твой ход':'Бот думает…'):`Ходит: ${turn}`;}
    function render(){const previousMarks=Array.isArray(grid._tttPreviousMarks)?grid._tttPreviousMarks:[];grid.replaceChildren();board.forEach((v,i)=>{const b=document.createElement('button');b.type='button';b.className='ttt-cell'+(v==='X'?' mark-x':v==='O'?' mark-o':'');if(v&&previousMarks[i]!==v)b.classList.add('mark-arrive');b.textContent=v;b.disabled=!!v||done||thinking||(withBot&&turn==='O');b.addEventListener('click',()=>{if(done||thinking||board[i]|| (withBot&&turn!=='X'))return;board[i]=turn;turn=turn==='X'?'O':'X';check();render();if(withBot&&!done&&turn==='O')botMove();});grid.append(b);});grid._tttPreviousMarks=board.slice();}
    function reset(){if(botTimer)clearTimeout(botTimer);board=Array(9).fill('');turn='X';done=false;thinking=false;check();render();}$('.game-restart',stage).addEventListener('click',reset);reset();gameCleanup=()=>{if(botTimer)clearTimeout(botTimer);};
  }
  async function startOnlineLobby(gameType='ttt'){
    const isChess=gameType==='chess', routePrefix=`/api/games/${gameType}`;
    startStage(isChess?'Шахматы · онлайн':'Крестики-нолики · онлайн','🌐',`<div class="ttt-online"><form class="ttt-search-form"><label>Пригласить по юзернейму<input class="ttt-search-input" maxlength="24" autocomplete="off" placeholder="Например, player123"></label><button class="primary" type="submit">Найти</button></form><div class="ttt-search-results"></div><div class="ttt-lobby-grid"><section class="ttt-lobby-panel"><h3>Недавние собеседники</h3><div class="ttt-contact-list"><small class="muted">Загружаю…</small></div></section><section class="ttt-lobby-panel"><h3>Входящие приглашения</h3><div class="ttt-incoming-list"><small class="muted">Пока нет приглашений.</small></div><h3>Отправленные</h3><div class="ttt-outgoing-list"><small class="muted">Нет ожидающих приглашений.</small></div></section></div><section class="ttt-lobby-panel ttt-active-panel"><h3>Текущие игры</h3><div class="ttt-active-list"><small class="muted">Активных игр пока нет.</small></div></section><p class="game-hint ttt-lobby-status">Приглашение действует 15 минут. Ходы обновляются автоматически.</p></div>`);
    $('.game-restart',stage).classList.add('hidden');
    const searchForm=$('.ttt-search-form',stage), searchInput=$('.ttt-search-input',stage), searchResults=$('.ttt-search-results',stage);
    const contactList=$('.ttt-contact-list',stage), incomingList=$('.ttt-incoming-list',stage), outgoingList=$('.ttt-outgoing-list',stage), activeList=$('.ttt-active-list',stage), lobbyStatus=$('.ttt-lobby-status',stage);
    let lobbyTimer=null,searchTimer=null,refreshing=false;
    const stop=()=>{if(lobbyTimer)clearInterval(lobbyTimer);if(searchTimer)clearTimeout(searchTimer);lobbyTimer=null;searchTimer=null;};
    function empty(parent,text){const note=document.createElement('small');note.className='muted';note.textContent=text;parent.replaceChildren(note);}
    function userRow(parent,username,detail,buttonText,handler,isAdmin=false,displayUsername=username){
      const row=document.createElement('div');row.className='ttt-list-row';
      const copy=document.createElement('div');copy.className='ttt-list-copy';const name=document.createElement('b');name.textContent='@'+displayUsername;if(isAdmin){const badge=document.createElement('span');badge.className='admin-badge-mini';badge.textContent='♛';badge.title='Администратор';name.append(badge);}const sub=document.createElement('small');sub.textContent=detail||'';copy.append(name,sub);
      const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=buttonText;button.addEventListener('click',handler);row.append(copy,button);parent.append(row);return button;
    }
    async function sendInvite(username,button){
      if(button)button.disabled=true;
      try{const data=await api(`${routePrefix}/invites`,{method:'POST',body:JSON.stringify({username})});showToast(data.existing?'Приглашение уже ожидает ответа.':`Приглашение отправлено игроку ${data.username}.`,'success');await refreshLobby();}
      catch(error){showToast(error.message,'warning');if(button)button.disabled=false;}
    }
    async function loadContacts(){
      try{const data=await api('/api/people/conversations');contactList.replaceChildren();if(!data.conversations.length){empty(contactList,'Пока нет чатов. Найди игрока по юзернейму выше.');return;}
        for(const item of data.conversations)userRow(contactList,item.username,'Есть личный чат','Играть',event=>sendInvite(item.username,event.currentTarget),Boolean(item.is_admin));
      }catch(error){empty(contactList,error.message);}
    }
    async function searchPlayers(query){
      searchResults.replaceChildren();if(query.length<2)return;
      try{const data=await api(`/api/people/search?q=${encodeURIComponent(query)}`);if(!data.users.length){empty(searchResults,'Игроки не найдены. Проверь юзернейм.');return;}
        for(const user of data.users){userRow(searchResults,user.username,'Игрок найден','Пригласить',event=>sendInvite(user.username,event.currentTarget),Boolean(user.is_admin),user.display_username||user.username);}
      }catch(error){empty(searchResults,error.message);}
    }
    async function refreshLobby(){
      if(refreshing||!stage.isConnected)return;refreshing=true;
      try{const data=await api(`${routePrefix}/lobby`);
        incomingList.replaceChildren();if(!data.incoming.length)empty(incomingList,'Пока нет приглашений.');
        for(const item of data.incoming){const row=document.createElement('div');row.className='ttt-list-row';const copy=document.createElement('div');copy.className='ttt-list-copy';const name=document.createElement('b');name.textContent='@'+item.username;if(item.is_admin){const badge=document.createElement('span');badge.className='admin-badge-mini';badge.textContent='♛';badge.title='Администратор';name.append(badge);}const note=document.createElement('small');note.textContent='Приглашает сыграть';copy.append(name,note);const actions=document.createElement('div');actions.className='ttt-row-actions';const accept=document.createElement('button');accept.className='primary';accept.type='button';accept.textContent='Принять';accept.addEventListener('click',async()=>{accept.disabled=true;try{const result=await api(`${routePrefix}/invites/${item.id}/accept`,{method:'POST'});openOnlineGame(result.game);}catch(error){showToast(error.message,'error');accept.disabled=false;await refreshLobby();}});const decline=document.createElement('button');decline.className='secondary';decline.type='button';decline.textContent='Отклонить';decline.addEventListener('click',async()=>{try{await api(`${routePrefix}/invites/${item.id}/decline`,{method:'POST'});await refreshLobby();}catch(error){showToast(error.message,'error');}});actions.append(accept,decline);row.append(copy,actions);incomingList.append(row);}
        outgoingList.replaceChildren();if(!data.outgoing.length)empty(outgoingList,'Нет ожидающих приглашений.');
        for(const item of data.outgoing){const row=document.createElement('div');row.className='ttt-list-row';const copy=document.createElement('div');copy.className='ttt-list-copy';const name=document.createElement('b');name.textContent='@'+item.username;if(item.is_admin){const badge=document.createElement('span');badge.className='admin-badge-mini';badge.textContent='♛';badge.title='Администратор';name.append(badge);}const note=document.createElement('small');note.textContent='Ожидает ответа';copy.append(name,note);row.append(copy);outgoingList.append(row);}
        activeList.replaceChildren();if(!data.games.length)empty(activeList,'Активных игр пока нет.');
        for(const game of data.games){const mine=isChess?game.white_player===currentUser?.username:game.player_x===currentUser?.username;const opponent=isChess?(mine?game.black_player:game.white_player):(mine?game.player_o:game.player_x);userRow(activeList,opponent,'Игра не завершена','Продолжить',async()=>{try{const result=await api(`${routePrefix}/${encodeURIComponent(game.id)}`);openOnlineGame(result.game);}catch(error){showToast(error.message,'error');}},isChess?(mine?Boolean(game.black_is_admin):Boolean(game.white_is_admin)):(mine?Boolean(game.player_o_is_admin):Boolean(game.player_x_is_admin)));}
        lobbyStatus.textContent='Приглашение действует 15 минут. Ходы обновляются автоматически.';
      }catch(error){lobbyStatus.textContent=`Не удалось обновить список: ${error.message}`;}
      finally{refreshing=false;}
    }
    function openOnlineGame(initialGame){
      gameCleanup();gameCleanup=()=>{};
      const gameId=initialGame.id;
      if(isChess){openOnlineChessGame(initialGame);return;}
      startStage('Крестики-нолики · онлайн','🌐',`<div class="ttt-online-match"><p class="ttt-status"></p><div class="ttt-match-players"></div><div class="ttt-board"></div><p class="game-hint ttt-match-hint">Игра синхронизируется с сервером.</p></div>`);
      $('.game-restart',stage).classList.add('hidden');
      const grid=$('.ttt-board',stage),status=$('.ttt-status',stage),players=$('.ttt-match-players',stage),hint=$('.ttt-match-hint',stage);
      let game=initialGame,pollTimer=null,loadingMove=false,renderedKey='';
      function render(){
        const key=[game.board.join(''),game.status,game.turnUsername,game.winnerUsername,game.youAre].join('|');if(key===renderedKey)return;renderedKey=key;
        players.textContent=`X — @${game.playerX}${game.playerXIsAdmin?' ♛':''} · O — @${game.playerO}${game.playerOIsAdmin?' ♛':''} · Ты играешь за ${game.youAre}`;
        if(game.status==='won'){status.textContent=game.winnerUsername===currentUser?.username?'Ты победил!':`Победил @${game.winnerUsername}.`;if(game.winnerUsername===currentUser?.username&&!status.dataset.rewardNotified){status.dataset.rewardNotified='1';showToast('Победа! Начислено 4 монеты.','success');}}
        else if(game.status==='draw')status.textContent='Ничья!';
        else status.textContent=game.turnUsername===currentUser?.username?`Твой ход (${game.youAre})`:`Ходит @${game.turnUsername}.`;
        hint.textContent=game.status==='active'?'Поле обновляется автоматически на обоих устройствах.':'Партия завершена. Нажми «Назад», чтобы вернуться к списку игр.';
        grid.replaceChildren();game.board.forEach((value,index)=>{const cell=document.createElement('button');cell.type='button';cell.className='ttt-cell'+(value==='X'?' mark-x':value==='O'?' mark-o':'');cell.textContent=value||'';cell.disabled=Boolean(value)||game.status!=='active'||game.turnUsername!==currentUser?.username||loadingMove;cell.addEventListener('click',async()=>{if(loadingMove)return;loadingMove=true;renderedKey='';render();try{const result=await api(`/api/games/ttt/${encodeURIComponent(gameId)}/move`,{method:'POST',body:JSON.stringify({cell:index})});game=result.game;}catch(error){showToast(error.message,'warning');try{const latest=await api(`/api/games/ttt/${encodeURIComponent(gameId)}`);game=latest.game;}catch{/* Game may have been removed. */}}finally{loadingMove=false;renderedKey='';render();}});grid.append(cell);});
      }
      async function pollGame(){if(!stage.isConnected)return; if(loadingMove)return;try{const result=await api(`/api/games/ttt/${encodeURIComponent(gameId)}`);game=result.game;render();}catch(error){status.textContent=`Не удалось обновить игру: ${error.message}`;}}
      render();pollTimer=setInterval(pollGame,1400);gameCleanup=()=>{if(pollTimer)clearInterval(pollTimer);};
    }
    function openOnlineChessGame(initialGame){
      gameCleanup();gameCleanup=()=>{};const gameId=initialGame.id;
      startStage('Шахматы · онлайн','♟',`<div class="chess-match"><div class="chess-player-card chess-player-opponent"><span class="chess-player-avatar chess-opponent-icon">♚</span><span class="chess-player-info"><b class="chess-opponent-name">Соперник</b><small class="chess-opponent-side">Ожидание данных…</small></span></div><p class="chess-status"></p><div class="chess-board" role="group" aria-label="Шахматная доска"></div><div class="chess-player-card chess-player-self"><span class="chess-player-avatar chess-self-icon">♔</span><span class="chess-player-info"><b class="chess-self-name">Ты</b><small class="chess-self-side">Твоя сторона</small></span></div><div class="chess-promotion hidden"><span>Превратить пешку в:</span></div><p class="game-hint chess-match-hint">Партия синхронизируется с сервером.</p></div>`);
      $('.game-restart',stage).classList.add('hidden');
      const grid=$('.chess-board',stage),status=$('.chess-status',stage),hint=$('.chess-match-hint',stage),promotion=$('.chess-promotion',stage);
      const opponentNameEl=$('.chess-opponent-name',stage),opponentSideEl=$('.chess-opponent-side',stage),opponentIcon=$('.chess-opponent-icon',stage),selfNameEl=$('.chess-self-name',stage),selfSideEl=$('.chess-self-side',stage),selfIcon=$('.chess-self-icon',stage);
      let game=initialGame,pollTimer=null,loadingMove=false,selected=-1,renderedKey='';
      function render(){
        const key=[game.fen,game.status,game.turnUsername,game.winnerUsername,selected].join('|');if(key===renderedKey)return;renderedKey=key;
        const opponentIsBlack=game.youAre==='w',opponentName=opponentIsBlack?game.playerBlack:game.playerWhite,opponentAdmin=opponentIsBlack?game.playerBlackIsAdmin:game.playerWhiteIsAdmin,selfAdmin=opponentIsBlack?game.playerWhiteIsAdmin:game.playerBlackIsAdmin;
        opponentNameEl.textContent=`@${opponentName}${opponentAdmin?' ♛':''}`;opponentSideEl.textContent=`Соперник · ${opponentIsBlack?'чёрные':'белые'}`;opponentIcon.textContent=opponentIsBlack?'♚':'♔';
        selfNameEl.textContent=`@${currentUser?.username||'Ты'}${selfAdmin?' ♛':''}`;selfSideEl.textContent=`Ты · ${game.youAre==='w'?'белые':'чёрные'}`;selfIcon.textContent=game.youAre==='w'?'♔':'♚';
        if(game.status==='won'){status.textContent=game.winnerUsername===currentUser?.username?'Ты победил!':`Победил @${game.winnerUsername}.`;if(game.winnerUsername===currentUser?.username&&!status.dataset.rewardNotified){status.dataset.rewardNotified='1';showToast('Победа! Начислено 6 монет.','success');}}
        else if(game.status==='draw')status.textContent=game.resultText||'Ничья!';
        else status.textContent=game.turnUsername===currentUser?.username?`Твой ход${game.check?' · Шах':''}`:`Ходит @${game.turnUsername}${game.check?' · Шах':''}.`;
        hint.textContent=game.status==='active'?'Ходы проверяются сервером и синхронизируются на обоих устройствах.':'Партия завершена. Нажми «Назад», чтобы вернуться к играм.';
        const state=ChessEngine.parseFen(game.fen),mine=game.turnUsername===currentUser?.username&&game.status==='active'&&!loadingMove;
        drawChessBoard(grid,state,game.moves,game.youAre,selected,mine,(index,legal)=>{
          if(!mine)return;const piece=state.b[index],own=ChessEngine.colorOf(piece)===state.t;
          if(selected>=0){const candidates=legal.filter(move=>move.slice(0,2)===ChessEngine.squareName(selected)&&move.slice(2,4)===ChessEngine.squareName(index));
            if(candidates.length){if(candidates.length>1){showOnlinePromotion(candidates);return;}sendMove(candidates[0]);return;}}
          if(own){selected=selected===index?-1:index;renderedKey='';render();}else if(selected>=0){selected=-1;renderedKey='';render();}
        });
        promotion.classList.add('hidden');
      }
      function showOnlinePromotion(candidates){promotion.replaceChildren();promotion.classList.remove('hidden');const label=document.createElement('span');label.textContent='Превратить пешку в:';promotion.append(label);for(const type of ['q','r','b','n']){const move=candidates.find(value=>value.endsWith(type));if(!move)continue;const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=({q:'Ферзь',r:'Ладья',b:'Слон',n:'Конь'})[type];button.addEventListener('click',()=>{promotion.classList.add('hidden');sendMove(move);});promotion.append(button);}}
      async function sendMove(move){promotion.classList.add('hidden');loadingMove=true;selected=-1;renderedKey='';render();try{const result=await api(`/api/games/chess/${encodeURIComponent(gameId)}/move`,{method:'POST',body:JSON.stringify({move})});game=result.game;}catch(error){showToast(error.message,'warning');try{game=(await api(`/api/games/chess/${encodeURIComponent(gameId)}`)).game;}catch{/* game may have been removed */}}finally{loadingMove=false;renderedKey='';render();}}
      async function pollGame(){if(!stage.isConnected||loadingMove)return;try{const result=await api(`/api/games/chess/${encodeURIComponent(gameId)}`);game=result.game;render();}catch(error){status.textContent=`Не удалось обновить партию: ${error.message}`;}}
      render();pollTimer=setInterval(pollGame,1400);gameCleanup=()=>{if(pollTimer)clearInterval(pollTimer);};
    }
    searchForm.addEventListener('submit',event=>{event.preventDefault();const query=searchInput.value.trim();if(query.length<2){showToast('Введи минимум 2 символа логина.','warning');return;}searchPlayers(query);});
    searchInput.addEventListener('input',()=>{if(searchTimer)clearTimeout(searchTimer);const query=searchInput.value.trim();searchTimer=setTimeout(()=>searchPlayers(query),250);});
    await loadContacts();await refreshLobby();lobbyTimer=setInterval(refreshLobby,2200);gameCleanup=stop;
  }
  function startChess(){
    startStage('Шахматы','♟',`<div class="ttt-mode-chooser chess-mode-chooser"><button class="primary chess-bot-mode" type="button"><span>🤖</span><b>С ботом</b><small>Партия против компьютера</small></button><button class="secondary chess-online-mode" type="button"><span>🌐</span><b>По интернету</b><small>Приглашай игроков по юзернейму</small></button><button class="secondary chess-local-mode" type="button"><span>👥</span><b>За одним устройством</b><small>Два игрока за одним экраном</small></button></div>`);
    $('.game-restart',stage).classList.add('hidden');
    $('.chess-bot-mode',stage).addEventListener('click',()=>startLocalChess(true));
    $('.chess-online-mode',stage).addEventListener('click',()=>startOnlineLobby('chess'));
    $('.chess-local-mode',stage).addEventListener('click',()=>startLocalChess(false));
  }
  function startLocalChess(withBot=false){
    let fen=ChessEngine.START_FEN,history=[],selected=-1,botTimer=null,thinking=false,promotionFrom=-1,promotionTargets=[];
    const colorControl=withBot?`<label class="chess-color-choice">Играть за <select class="chess-human-color"><option value="w">Белых</option><option value="b">Чёрных</option></select></label>`:'';
    startStage('Шахматы','♟',`<div class="chess-match"><div class="chess-player-card chess-player-opponent"><span class="chess-player-avatar chess-opponent-icon">${withBot?'🤖':'♚'}</span><span class="chess-player-info"><b class="chess-opponent-name">${withBot?'Компьютер':'Игрок 2'}</b><small class="chess-opponent-side">${withBot?'Соперник':'Чёрные'}</small></span></div><div class="chess-toolbar">${colorControl}<span class="chess-status"></span></div><div class="chess-board" role="group" aria-label="Шахматная доска"></div><div class="chess-player-card chess-player-self"><span class="chess-player-avatar chess-self-icon">♔</span><span class="chess-player-info"><b class="chess-self-name">${withBot?'Ты':'Игрок 1'}</b><small class="chess-self-side">Белые</small></span></div><div class="chess-promotion hidden"><span>Превратить пешку в:</span></div><p class="game-hint chess-local-hint">${withBot?'Ты играешь против бота.':'Два игрока ходят по очереди за одним устройством.'}</p></div>`);
    const grid=$('.chess-board',stage),status=$('.chess-status',stage),hint=$('.chess-local-hint',stage),promotion=$('.chess-promotion',stage),colorSelect=$('.chess-human-color',stage);
    const opponentNameEl=$('.chess-opponent-name',stage),opponentSideEl=$('.chess-opponent-side',stage),opponentIcon=$('.chess-opponent-icon',stage),selfNameEl=$('.chess-self-name',stage),selfSideEl=$('.chess-self-side',stage),selfIcon=$('.chess-self-icon',stage);
    let humanColor=colorSelect?.value||'w';
    function state(){return ChessEngine.parseFen(fen);}
    function currentStatus(){return ChessEngine.gameStatus(state(),history);}
    function render(){
      const pos=state(),result=currentStatus(),humanTurn=!withBot||((pos.t===1?'w':'b')===humanColor&&!thinking);
      const opponentColor=withBot?(humanColor==='w'?'b':'w'):'b',selfColor=withBot?humanColor:'w';
      opponentNameEl.textContent=withBot?'Компьютер':'Игрок 2';opponentSideEl.textContent=`${withBot?'Бот':'Второй игрок'} · ${opponentColor==='w'?'белые':'чёрные'}`;opponentIcon.textContent=withBot?'🤖':(opponentColor==='w'?'♔':'♚');
      selfNameEl.textContent=withBot?'Ты':'Игрок 1';selfSideEl.textContent=`${withBot?'Твоя сторона':'Первый игрок'} · ${selfColor==='w'?'белые':'чёрные'}`;selfIcon.textContent=selfColor==='w'?'♔':'♚';
      if(result.done)status.textContent=result.text;
      else status.textContent=withBot?(humanTurn?`Твой ход (${humanColor==='w'?'белые':'чёрные'})${result.check?' · Шах':''}`:`Бот думает…${result.check?' · Шах':''}`):result.text;
      drawChessBoard(grid,pos,ChessEngine.legalMoves(pos).map(ChessEngine.moveToUci),humanColor,selected,humanTurn&&!result.done,(index,legal)=>{
        if(!humanTurn||result.done)return;const piece=pos.b[index],own=ChessEngine.colorOf(piece)===pos.t;
        if(selected>=0){const from=ChessEngine.squareName(selected),to=ChessEngine.squareName(index),options=legal.filter(m=>m.slice(0,2)===from&&m.slice(2,4)===to);
          if(options.length){if(options.length>1){showPromotion(options);return;}playMove(options[0]);return;}}
        if(own){selected=selected===index?-1:index;render();}else if(selected>=0){selected=-1;render();}
      });
      if(!result.done){hint.textContent=withBot?'Компьютер отвечает после твоего хода.':'Белые и чёрные ходят по очереди.';}else hint.textContent='Партия завершена. Нажми «Заново», чтобы сыграть ещё.';
    }
    function showPromotion(options){promotion.replaceChildren();promotion.classList.remove('hidden');const label=document.createElement('span');label.textContent='Превратить пешку в:';promotion.append(label);for(const type of ['q','r','b','n']){const move=options.find(m=>m.endsWith(type));if(!move)continue;const button=document.createElement('button');button.type='button';button.className='secondary';button.textContent=({q:'Ферзь',r:'Ладья',b:'Слон',n:'Конь'})[type];button.addEventListener('click',()=>{promotion.classList.add('hidden');playMove(move);});promotion.append(button);}}
    function playMove(uci){const next=ChessEngine.playUci(state(),uci);if(!next)return;fen=ChessEngine.toFen(next);history.push(ChessEngine.positionKey(next));selected=-1;promotion.classList.add('hidden');render();if(withBot&&!currentStatus().done&&(next.t===1?'w':'b')!==humanColor)queueBot();}
    function queueBot(){if(botTimer)clearTimeout(botTimer);thinking=true;render();botTimer=setTimeout(()=>{if(!stage.isConnected)return;const move=ChessEngine.chooseBotMove(state(),2);thinking=false;if(move)playMove(ChessEngine.moveToUci(move));else render();},300);}
    function reset(){if(botTimer)clearTimeout(botTimer);botTimer=null;fen=ChessEngine.START_FEN;history=[ChessEngine.positionKey(state())];selected=-1;thinking=false;promotion.classList.add('hidden');if(colorSelect)humanColor=colorSelect.value;if(withBot&&humanColor==='b')queueBot();else render();}
    colorSelect?.addEventListener('change',reset);$('.game-restart',stage).addEventListener('click',reset);reset();gameCleanup=()=>{if(botTimer)clearTimeout(botTimer);};
  }
  const handlers = {
    snake: startSnake,
    mines: startMines,
    '2048': start2048,
    ttt: startTtt,
    chess: startChess,
    chase: startChaseLobby
  };
  // These two game starters are not present in this build. Do not reference
  // undeclared identifiers here: that used to abort renderGames() before
  // click handlers were attached to every game card.
  if (typeof startTtt === 'function') handlers.ttt = startTtt;
  if (typeof startChess === 'function') handlers.chess = startChess;
  $$('.game-card', body).forEach(card => card.addEventListener('click', () => {
    try {
      gameCleanup();
      gameCleanup = () => {};
      const handler = handlers[card.dataset.game];
      if (handler) handler();
      else showToast('Эта игра временно недоступна. Попробуй другую.', 'error');
    } catch (error) {
      console.error('Не удалось запустить игру:', error);
      showToast('Не удалось запустить игру: ' + (error?.message || 'неизвестная ошибка'), 'error');
    }
  }));
  win._cleanup = () => { gameCleanup(); };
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
      <div class="notifications-hero"><span class="notifications-icon">♢</span><div><h2>Уведомления</h2><p>Получай push-уведомления о новых сообщениях и завершённых ответах ИИ, даже когда сайт не открыт.</p></div></div>
      <div class="notifications-status" aria-live="polite">Проверяю поддержку браузера…</div>
      <div class="notifications-actions"><button class="primary enable-push" type="button">Включить уведомления</button><button class="secondary disable-push" type="button">Отключить</button></div>
      <p class="notifications-note">Для этого нужны HTTPS, разрешение браузера, Service Worker и настроенный на сервере web-push (VAPID). Уведомления приходят о личных сообщениях и ответах ИИ.</p>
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
  const body=$('.window-body', win);
  body.innerHTML = `
    <div class="about">
      <h2>Чат</h2>
      <div class="about-list">
        <div><strong>Версия</strong><span>v1.40.31 beta</span></div>
        <div><strong>Интерфейс</strong><span>HTML · CSS · JavaScript</span></div>
        <div><strong>Сервер</strong><span>Node.js · Express</span></div>
        <div><strong>Хранилище</strong><span>SQLite · шифрование AES-256-GCM</span></div>
        <div><strong>Провайдеры</strong><span>DeepSeek · OpenAI · xAI · Gemini · Универсальный API</span></div>
      </div>
      <section class="about-feedback">
        <h3>Предложить идею или сообщить об ошибке</h3>
        <p class="muted">Сообщение отправится разработчику и появится в магазине приложений во вкладке «Идеи и баги».</p>
        <label>Тип сообщения<select data-about-feedback-type><option value="idea">💡 Предложить идею</option><option value="bug">🐞 Нашёл баг</option></select></label>
        <label>Сообщение<textarea data-about-feedback-message rows="5" maxlength="5000" placeholder="Опиши идею или подробно расскажи, что работает неправильно…"></textarea></label>
        <button class="primary" type="button" data-about-feedback-send>Отправить</button>
      </section>
    </div>`;
  const send=$('[data-about-feedback-send]',body), type=$('[data-about-feedback-type]',body), message=$('[data-about-feedback-message]',body);
  send.addEventListener('click',async()=>{
    const value=message.value.trim();
    if(value.length<5){showToast('Напиши хотя бы 5 символов.','error');return;}
    send.disabled=true;send.textContent='Отправляю…';
    try{await api('/api/feedback',{method:'POST',body:JSON.stringify({type:type.value,message:value})});message.value='';showToast('Спасибо! Сообщение отправлено разработчику.','success');}
    catch(error){showToast(error.message,'error');}
    finally{send.disabled=false;send.textContent='Отправить';}
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function closeStartMenu(){const menu=$('#startMenu');if(!menu||menu.classList.contains('hidden')||menu.classList.contains('is-closing'))return;menu.classList.add('is-closing');setTimeout(()=>{menu.classList.add('hidden');menu.classList.remove('is-closing');},245);}
$$('[data-open]').forEach(button => button.addEventListener('click', () => {
  openWindow(button.dataset.open);
  closeStartMenu();
}));
$('#startButton').addEventListener('click', () => {
  const menu=$('#startMenu');
  if(menu.classList.contains('hidden')){
    menu.classList.remove('hidden','is-closing');
    // Start the item list at the top; the logout action stays pinned in its own footer.
    const menuScroll = menu.querySelector('.start-menu-scroll') || menu;
    menuScroll.scrollTop = 0;
    requestAnimationFrame(() => {
      if (!menu.classList.contains('hidden')) menuScroll.scrollTop = 0;
    });
  } else closeStartMenu();
});
window.addEventListener('resize', layoutWindows);
$('#logoutButton').addEventListener('click', async () => {
  closeStartMenu();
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
  if (!event.target.closest('#startMenu') && !event.target.closest('#startButton')) closeStartMenu();
});
document.addEventListener('contextmenu', event => {
  // Right-click must never open the app launcher. Leave the browser's own
  // context menu available; individual apps may handle contextmenu locally.
  if ($('#desktop').classList.contains('hidden')) return;
});
function tickClock() {
  $('#clock').textContent = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
setInterval(tickClock, 15000);

(async function boot() {
  try {
    const result = await api('/api/me', {}, { silent: true });
    currentUser = result.user;
    void refreshSiteAppsMenu();
    addLog('success', `Восстановлена сессия: ${currentUser.username}`);
    updateCurrentUserDisplay();
    await showDesktop();
  } catch {
    // Not signed in yet; show the login screen.
  }
})();
