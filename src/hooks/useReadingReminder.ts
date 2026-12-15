import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  applicationServerKey,
  clearStoredReminder,
  DEFAULT_REMINDER,
  describeReminder,
  detectSupportEnv,
  loadStoredReminder,
  reminderSupport,
  sameServerKey,
  saveReminderArgs,
  saveStoredReminder,
  settingsFromServer,
  subscriptionKeys,
  type ReminderSettings,
  type SubscriptionKeys,
} from '@/lib/readingReminder';

/**
 * - checking: memeriksa langganan yang ada;
 * - unsupported / ios-install: lihat reminderSupport();
 * - denied: notifikasi situs ini diblokir di browser;
 * - off / on: pengingat mati atau menyala di browser ini.
 */
export type ReminderStatus = 'checking' | 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on';

class ReminderError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new ReminderError(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

const readyRegistration = () =>
  withTimeout(
    navigator.serviceWorker.ready,
    10000,
    'Aplikasi belum siap menerima notifikasi. Muat ulang halaman ini, lalu coba lagi.',
  );

async function currentSubscription(): Promise<{ subscription: PushSubscription; keys: SubscriptionKeys } | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  const keys = subscription ? subscriptionKeys(subscription.toJSON()) : null;
  return subscription && keys ? { subscription, keys } : null;
}

const userMessage = (error: unknown) =>
  error instanceof ReminderError ? error.message : 'Pengingat belum berhasil disimpan. Periksa koneksi internet, lalu coba lagi.';

export function useReadingReminder() {
  const [status, setStatus] = useState<ReminderStatus>('checking');
  const [settings, setSettings] = useState<ReminderSettings>(() => loadStoredReminder() ?? DEFAULT_REMINDER);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timeZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta', []);

  // Saat halaman dibuka: cocokkan catatan di perangkat dengan langganan browser dan server.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const support = reminderSupport(detectSupportEnv());
      if (support !== 'supported') return setStatus(support);
      if (Notification.permission === 'denied') return setStatus('denied');

      const current = await currentSubscription().catch(() => null);
      const stored = loadStoredReminder();
      if (cancelled) return;
      if (!current) {
        if (stored) clearStoredReminder();
        return setStatus('off');
      }
      if (stored) {
        setSettings(stored);
        setStatus('on');
      }
      // Periksa server juga: langganan bisa dihapus di sana (mis. setelah gagal terkirim berkali-kali),
      // atau browser mengganti alamat langganannya. Bila perlu, simpan ulang dengan pengaturan yang sama.
      const { data, error: getError } = await supabase.rpc('get_reading_reminder', {
        p_endpoint: current.keys.endpoint,
        p_auth: current.keys.auth,
      });
      if (cancelled || getError) return;
      const fromServer = settingsFromServer(Array.isArray(data) ? data[0] : null);
      if (fromServer) {
        setSettings(fromServer);
        saveStoredReminder({ ...fromServer, endpoint: current.keys.endpoint });
        setStatus('on');
      } else if (stored) {
        const { error: saveError } = await supabase.rpc('save_reading_reminder', saveReminderArgs(current.keys, stored, timeZone));
        if (!cancelled && !saveError) saveStoredReminder({ ...stored, endpoint: current.keys.endpoint });
      } else {
        setStatus('off');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [timeZone]);

  /** Minta izin notifikasi, berlangganan, lalu simpan pengingat. Panggil dari klik pengguna. */
  const enable = useCallback(
    async (next: ReminderSettings) => {
      setBusy(true);
      setError(null);
      try {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          setStatus(permission === 'denied' ? 'denied' : 'off');
          if (permission !== 'denied') setError('Pengingat hanya bisa dikirim bila Anda mengizinkan notifikasi.');
          return;
        }
        const { data: publicKey, error: keyError } = await supabase.rpc('reading_reminder_public_key');
        if (keyError || typeof publicKey !== 'string' || !publicKey) {
          throw new ReminderError('Layanan pengingat belum siap. Silakan coba lagi nanti.');
        }
        const registration = await readyRegistration();
        const serverKey = applicationServerKey(publicKey);
        let subscription = await registration.pushManager.getSubscription();
        if (subscription && !sameServerKey(subscription.options.applicationServerKey, serverKey)) {
          await subscription.unsubscribe();
          subscription = null;
        }
        subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serverKey });
        const keys = subscriptionKeys(subscription.toJSON());
        if (!keys) throw new ReminderError('Browser ini tidak memberikan data langganan notifikasi.');

        const { error: saveError } = await supabase.rpc('save_reading_reminder', saveReminderArgs(keys, next, timeZone));
        if (saveError) throw saveError;
        saveStoredReminder({ ...next, endpoint: keys.endpoint });
        setSettings(next);
        setStatus('on');
        // Contoh notifikasi, sekaligus bukti bahwa notifikasi tampil di perangkat ini.
        await registration
          .showNotification('Pengingat membaca aktif', {
            body: describeReminder(next, timeZone),
            icon: '/android-chrome-192x192.png',
            tag: 'pengingat-baca',
          })
          .catch(() => {});
      } catch (caught) {
        setError(userMessage(caught));
      } finally {
        setBusy(false);
      }
    },
    [timeZone],
  );

  /** Ubah jam atau pilihan pengingat yang sudah menyala. Hasilnya true bila tersimpan. */
  const update = useCallback(
    async (next: ReminderSettings): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        const current = await currentSubscription();
        if (!current) {
          setStatus('off');
          throw new ReminderError('Langganan notifikasi di browser ini sudah tidak ada. Nyalakan pengingat lagi.');
        }
        const { error: saveError } = await supabase.rpc('save_reading_reminder', saveReminderArgs(current.keys, next, timeZone));
        if (saveError) throw saveError;
        saveStoredReminder({ ...next, endpoint: current.keys.endpoint });
        setSettings(next);
        return true;
      } catch (caught) {
        setError(userMessage(caught));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [timeZone],
  );

  /** Matikan pengingat: hapus dari server dan berhenti berlangganan. */
  const disable = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const current = await currentSubscription();
      if (current) {
        // Bila penghapusan di server gagal (mis. sedang offline), langganan tetap dihentikan di sini;
        // server menghapusnya sendiri saat layanan push melaporkan langganan itu sudah tidak ada.
        await supabase.rpc('delete_reading_reminder', { p_endpoint: current.keys.endpoint, p_auth: current.keys.auth });
        await current.subscription.unsubscribe();
      }
      clearStoredReminder();
      setStatus('off');
    } catch (caught) {
      setError(userMessage(caught));
    } finally {
      setBusy(false);
    }
  }, []);

  return { status, settings, busy, error, timeZone, enable, update, disable };
}
