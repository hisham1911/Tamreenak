/* global self, clients, URL */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'تمرينك',
    body: 'حان وقت جلستك الهادئة اليوم.',
    url: '/',
    sessionId: '',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url ? parsed.url : payload.url,
          sessionId: typeof parsed.sessionId === 'string' ? parsed.sessionId : '',
        };
      }
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  const targetUrl =
    payload.url && payload.url !== '/'
      ? payload.url
      : payload.sessionId
        ? `/play/${payload.sessionId}`
        : '/';

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icons/icon-192.svg',
      badge: '/icons/maskable-512.svg',
      dir: 'rtl',
      lang: 'ar',
      tag: payload.sessionId ? `tamreenak-session-${payload.sessionId}` : 'tamreenak-reminder',
      data: {
        url: targetUrl,
        sessionId: payload.sessionId,
      },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data;
  const rawUrl =
    data && typeof data.url === 'string' && data.url
      ? data.url
      : data && typeof data.sessionId === 'string' && data.sessionId
        ? `/play/${data.sessionId}`
        : '/';

  let targetUrl = `${self.location.origin}/`;
  try {
    const resolved = new URL(rawUrl, self.location.origin);
    if (resolved.origin === self.location.origin) {
      targetUrl = resolved.href;
    }
  } catch {
    targetUrl = `${self.location.origin}/`;
  }

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        try {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin) {
            if (typeof client.navigate === 'function' && client.url !== targetUrl) {
              return client.navigate(targetUrl).then((navigated) => {
                if (navigated && typeof navigated.focus === 'function') {
                  return navigated.focus();
                }
                return client.focus();
              });
            }
            if (typeof client.focus === 'function') {
              return client.focus();
            }
          }
        } catch {
          // Ignore malformed client URLs and continue checking remaining clients
        }
      }
      if (typeof clients.openWindow === 'function') {
        return clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
