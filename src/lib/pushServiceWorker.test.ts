import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

// public/push-sw.js dijalankan di lingkungan tiruan service worker: self, registration, clients.
const source = readFileSync(new URL('../../public/push-sw.js', import.meta.url), 'utf8');
const ORIGIN = 'https://almuhtadun.com';

interface FakeWindow {
  url: string;
  focused: boolean;
  navigatedTo: string | null;
  focus: () => Promise<void>;
  navigate: (url: string) => Promise<void>;
}

function load(windows: { url: string; navigable?: boolean }[] = []) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const shown: { title: string; options: Record<string, unknown> }[] = [];
  const opened: string[] = [];
  const clientWindows: FakeWindow[] = windows.map(({ url, navigable = true }) => {
    const client: FakeWindow = {
      url,
      focused: false,
      navigatedTo: null,
      focus: async () => {
        client.focused = true;
      },
      navigate: async (target: string) => {
        if (!navigable) throw new TypeError('not controlled');
        client.navigatedTo = target;
      },
    };
    return client;
  });
  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      handlers[type] = handler;
    },
    registration: {
      showNotification: async (title: string, options: Record<string, unknown>) => {
        shown.push({ title, options });
      },
    },
    clients: {
      matchAll: async () => clientWindows,
      openWindow: async (url: string) => {
        opened.push(url);
      },
    },
  };
  runInNewContext(source, { self, URL });

  const dispatch = async (type: string, event: Record<string, unknown>) => {
    let pending: Promise<unknown> = Promise.resolve();
    handlers[type]({ ...event, waitUntil: (promise: Promise<unknown>) => (pending = promise) });
    await pending;
  };
  const push = (data: unknown) =>
    dispatch('push', {
      data:
        data === undefined
          ? null
          : {
              json: () => (typeof data === 'string' ? JSON.parse(data) : data),
            },
    });
  const click = (url: unknown) => {
    let closed = false;
    return dispatch('notificationclick', { notification: { data: { url }, close: () => (closed = true) } }).then(() => closed);
  };
  return { shown, opened, clientWindows, push, click };
}

describe('push-sw.js', () => {
  it('shows the reminder sent by the Edge Function', async () => {
    const sw = load();
    await sw.push({ title: 'Hari Jumat: Surat Al-Kahfi', body: 'Isi', url: '/qiraati/surat/18', tag: 'pengingat-baca' });
    expect(sw.shown).toEqual([
      {
        title: 'Hari Jumat: Surat Al-Kahfi',
        options: { body: 'Isi', icon: '/android-chrome-192x192.png', tag: 'pengingat-baca', data: { url: '/qiraati/surat/18' } },
      },
    ]);
  });

  it('falls back to a plain reminder for an empty or broken message', async () => {
    const sw = load();
    await sw.push(undefined);
    await sw.push('{rusak');
    expect(sw.shown.map((n) => n.title)).toEqual(["Waktunya membaca Al-Qur'an", "Waktunya membaca Al-Qur'an"]);
    expect(sw.shown[0].options.data).toEqual({ url: '/qiraati' });
  });

  it('only ever opens pages of this site', async () => {
    const sw = load();
    await sw.push({ title: 'x', url: 'https://evil.example/' });
    await sw.push({ title: 'x', url: '//evil.example/' });
    expect(sw.shown.map((n) => n.options.data)).toEqual([{ url: '/qiraati' }, { url: '/qiraati' }]);

    expect(await sw.click('https://evil.example/')).toBe(true);
    expect(sw.opened).toEqual([`${ORIGIN}/qiraati`]);
  });

  it('reuses an open window of the site, else opens a new one', async () => {
    const reuse = load([{ url: 'https://other.example/' }, { url: `${ORIGIN}/jadwal-sholat` }]);
    await reuse.click('/qiraati/lanjutkan');
    expect(reuse.clientWindows[1]).toMatchObject({ focused: true, navigatedTo: `${ORIGIN}/qiraati/lanjutkan` });
    expect(reuse.clientWindows[0].focused).toBe(false);
    expect(reuse.opened).toEqual([]);

    const uncontrolled = load([{ url: `${ORIGIN}/`, navigable: false }]);
    await uncontrolled.click('/qiraati/surat/18');
    expect(uncontrolled.opened).toEqual([`${ORIGIN}/qiraati/surat/18`]);

    const none = load();
    await none.click('/qiraati/lanjutkan');
    expect(none.opened).toEqual([`${ORIGIN}/qiraati/lanjutkan`]);
  });
});
