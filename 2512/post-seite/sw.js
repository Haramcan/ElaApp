// zeigt die Mitteilungen von 2512 an; der Text kommt verschlüsselt an und wird erst hier gelesen
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let n = {};
  try {
    n = e.data.json().notification || {};
  } catch {
    // unlesbar: trotzdem etwas zeigen, sonst entzieht das Handy die Erlaubnis
  }
  e.waitUntil(self.registration.showNotification(n.title || '2512', { body: n.body || 'Es gibt etwas Neues.', icon: 'icon-192.png', badge: 'badge.png', lang: 'de', vibrate: [80, 60, 80], data: { link: n.navigate } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const link = e.notification.data && e.notification.data.link;
  const url = link && link.startsWith(self.registration.scope) ? link : self.registration.scope + '?go=%2F';
  e.waitUntil(
    (async () => {
      const open = (await self.clients.matchAll({ type: 'window' }))[0];
      if (open) {
        try {
          await (await open.navigate(url)).focus();
          return;
        } catch {
          // dann eben neu öffnen
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
