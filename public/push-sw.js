/*
 * Pengingat membaca (Web Push). Dimuat service worker Workbox lewat importScripts
 * (vite.config.ts: workbox.importScripts). Isi pesan dikirim Edge Function send-reading-reminders
 * (supabase/functions/send-reading-reminders/messages.ts): { title, body, url, tag }.
 */

const REMINDER_FALLBACK = {
  title: "Waktunya membaca Al-Qur'an",
  body: 'Luangkan waktu sejenak hari ini, walau hanya beberapa ayat.',
  url: '/qiraati',
  tag: 'pengingat-baca',
};

/** Hanya jalur di situs ini yang boleh dibuka dari notifikasi. */
function sameSitePath(value) {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : REMINDER_FALLBACK.url;
}

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === 'string' && data.title ? data.title : REMINDER_FALLBACK.title;
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === 'string' ? data.body : REMINDER_FALLBACK.body,
      icon: '/android-chrome-192x192.png',
      tag: typeof data.tag === 'string' && data.tag ? data.tag : REMINDER_FALLBACK.tag,
      data: { url: sameSitePath(data.url) },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(sameSitePath(event.notification.data && event.notification.data.url), self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        try {
          await open.navigate(url);
          return;
        } catch {
          // Jendela yang belum dikendalikan service worker ini tidak bisa dipindah: buka jendela baru.
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
