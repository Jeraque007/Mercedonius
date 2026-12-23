self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (error) {
    console.error('Unable to parse Mercedonius push payload', error);
  }

  const title = payload.title || 'A new Mercedonius day';
  const notificationUrl = new URL('/calendar', self.location.origin);
  notificationUrl.searchParams.set('view', 'mercedonius');
  if (typeof payload.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(payload.date)) {
    notificationUrl.searchParams.set('date', payload.date);
    notificationUrl.searchParams.set('openDate', '1');
  }
  const options = {
    body: payload.body || 'Open Mercedonius to see today’s date.',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'mercedonius-daily-date',
    data: { url: `${notificationUrl.pathname}${notificationUrl.search}` },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const notificationUrl = event.notification.data && event.notification.data.url;
    const target = new URL(notificationUrl || '/calendar?view=mercedonius', self.location.origin);
    if (target.origin !== self.location.origin) {
      target.href = new URL('/calendar?view=mercedonius', self.location.origin).href;
    }
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin) && 'focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(target.href);
        return;
      }
    }
    await self.clients.openWindow(target.href);
  })());
});
