/* Chat app Web Push service worker. Keep this file at the frontend root. */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data?.text?.() || 'ИИ завершил ответ.' }; }
  const title = data.title || 'Чат · Новый ответ от ИИ';
  const options = {
    body: data.body || 'ИИ завершил ответ. Открой приложение, чтобы посмотреть его.',
    tag: data.chatId ? `ai-chat-${data.chatId}` : 'ai-reply',
    renotify: true,
    data: { chatId: data.chatId || '', title }
  };
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const visible = clients.filter(client => client.visibilityState === 'visible');
    if (visible.length) {
      for (const client of visible) client.postMessage({ type: 'ai-reply', title, chatId: data.chatId || '' });
      return;
    }
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const chatId = event.notification.data?.chatId;
  const target = new URL('./', self.registration.scope);
  if (chatId) target.searchParams.set('chat', chatId);
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of clients) {
      if ('focus' in client) {
        await client.focus();
        if (chatId) client.navigate(target.href);
        return;
      }
    }
    await self.clients.openWindow(target.href);
  })());
});
