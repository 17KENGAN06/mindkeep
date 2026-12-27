/* MindKeep service worker: only shows reminders. It caches nothing and touches no requests. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

const PAGES = { water: '/nutrition#nutrition-water', diary: '/diary', focus: '/tasks', back: '/dashboard' };

// Safari takes the permission back when a push shows nothing, so there it is always shown.
const mustShow = !/Chrome|Firefox/.test(self.navigator.userAgent);

const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Not ours: shown as a plain MindKeep notification.
  }
  event.waitUntil(
    (async () => {
      const open = await windows();
      // MindKeep is in front of the person: the page shows its own card with the sound.
      const watching = open.some(
        (client) => client.visibilityState === 'visible' && client.focused,
      );
      if (watching && !mustShow) return;
      await self.registration.showNotification(data.title || 'MindKeep', {
        body: data.body || '',
        icon: '/favicon.png',
        tag: data.tag || 'mindkeep',
        renotify: true,
        requireInteraction: data.kind === 'focus',
        data: { url: PAGES[data.kind] || '/dashboard' },
      });
    })(),
  );
});

/** Asks an open MindKeep page to go there by itself, so nothing typed on it is lost. */
function askPage(client, url) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(false), 800);
    channel.port1.onmessage = () => {
      clearTimeout(timer);
      resolve(true);
    };
    client.postMessage({ type: 'mindkeep-open', url }, [channel.port2]);
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/dashboard';
  event.waitUntil(
    (async () => {
      const open = await windows();
      const client = open.find((item) => item.visibilityState === 'visible') || open[0];
      if (client) {
        await client.focus().catch(() => undefined);
        if (await askPage(client, url)) return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
