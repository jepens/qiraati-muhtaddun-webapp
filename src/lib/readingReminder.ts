/**
 * Pengingat membaca (Web Push): pengaturan, dukungan browser, dan bentuk data untuk basis data.
 * Jadwal pengirimannya ada di basis data (public.reading_reminder_kind, migrasi
 * 20261215090000_reading_reminders.sql); fungsi di sini harus tetap cocok dengannya.
 */

export interface ReminderSettings {
  /** Jam pengingat 'HH:MM' menurut zona waktu perangkat. */
  time: string;
  daily: boolean;
  fridayKahfi: boolean;
}

export const DEFAULT_REMINDER: ReminderSettings = { time: '05:30', daily: true, fridayKahfi: true };

export const REMINDER_PRESETS = [
  { time: '05:30', label: 'Pagi' },
  { time: '12:30', label: 'Siang' },
  { time: '16:00', label: 'Sore' },
  { time: '19:30', label: 'Malam' },
] as const;

/** Rentang jam yang diterima basis data (jendela kirim 90 menit tidak boleh melewati tengah malam). */
export const EARLIEST_REMINDER_TIME = '03:00';
export const LATEST_REMINDER_TIME = '22:00';

/** 'H:MM', 'HH:MM' atau 'HH:MM:SS' menjadi 'HH:MM', atau null bila bukan jam atau di luar rentang. */
export function normalizeReminderTime(value: string): string | null {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const time = `${String(hours).padStart(2, '0')}:${match[2]}`;
  return time >= EARLIEST_REMINDER_TIME && time <= LATEST_REMINDER_TIME ? time : null;
}

/** '05:30' → '05.30' (penulisan jam dalam bahasa Indonesia). */
export const formatReminderTime = (time: string) => time.replace(':', '.');

const ZONE_LABELS: Record<string, string> = {
  'Asia/Jakarta': 'WIB',
  'Asia/Pontianak': 'WIB',
  'Asia/Makassar': 'WITA',
  'Asia/Jayapura': 'WIT',
};

export const timeZoneLabel = (timeZone: string) => ZONE_LABELS[timeZone] ?? timeZone;

/**
 * Kapan pengingat Al-Kahfi datang untuk jam ini: hari Jumat bila sebelum 18.00, selain itu Kamis malam
 * (malam Jumat), supaya tidak datang setelah waktu sunnahnya lewat.
 */
export const isKahfiOnThursdayNight = (time: string) => time >= '18:00';

/** Kalimat ringkas tentang pengingat yang aktif. */
export function describeReminder(settings: ReminderSettings, timeZone: string): string {
  const at = `pukul ${formatReminderTime(settings.time)} ${timeZoneLabel(timeZone)}`;
  const kahfiDay = isKahfiOnThursdayNight(settings.time) ? 'Kamis malam (malam Jumat)' : 'hari Jumat';
  if (settings.daily && settings.fridayKahfi) {
    return `Setiap hari ${at}. Pada ${kahfiDay}, pengingatnya untuk Surat Al-Kahfi.`;
  }
  if (settings.daily) return `Setiap hari ${at}.`;
  const kahfiEvery = isKahfiOnThursdayNight(settings.time) ? 'Setiap Kamis malam (malam Jumat)' : 'Setiap hari Jumat';
  return `${kahfiEvery} ${at}, untuk Surat Al-Kahfi.`;
}

// ─── Dukungan browser ───

export interface SupportEnv {
  serviceWorker: boolean;
  pushManager: boolean;
  notification: boolean;
  /** iPhone atau iPad (termasuk iPad yang mengaku Mac). */
  ios: boolean;
  /** Dibuka dari ikon di Layar Utama (PWA terpasang). */
  standalone: boolean;
}

/**
 * - supported: dapat menyalakan pengingat;
 * - ios-install: Safari di iPhone/iPad hanya mendukung Web Push untuk situs yang ditambahkan ke Layar Utama;
 * - unsupported: browser lain yang belum mendukung (mis. browser di dalam aplikasi seperti WhatsApp).
 */
export type ReminderSupport = 'supported' | 'ios-install' | 'unsupported';

export function reminderSupport(env: SupportEnv): ReminderSupport {
  if (env.serviceWorker && env.pushManager && env.notification) return 'supported';
  if (env.ios && !env.standalone) return 'ios-install';
  return 'unsupported';
}

export function detectSupportEnv(): SupportEnv {
  const nav = navigator as Navigator & { standalone?: boolean };
  return {
    serviceWorker: 'serviceWorker' in navigator,
    pushManager: 'PushManager' in window,
    notification: 'Notification' in window,
    ios: /iPad|iPhone|iPod/.test(nav.userAgent) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1),
    standalone: nav.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true,
  };
}

// ─── Langganan dan basis data ───

export interface SubscriptionKeys {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Alamat dan kunci dari PushSubscription.toJSON(), tanpa padding base64. */
export function subscriptionKeys(json: { endpoint?: string; keys?: Record<string, string> }): SubscriptionKeys | null {
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) return null;
  return { endpoint, p256dh: p256dh.replace(/=+$/, ''), auth: auth.replace(/=+$/, '') };
}

/** Kunci publik VAPID (base64url) menjadi applicationServerKey untuk pushManager.subscribe(). */
export function applicationServerKey(base64Url: string): Uint8Array {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** Apakah langganan yang ada dibuat dengan kunci server yang sama. */
export function sameServerKey(current: ArrayBuffer | null | undefined, expected: Uint8Array): boolean {
  if (!current) return false;
  const bytes = new Uint8Array(current);
  return bytes.length === expected.length && bytes.every((byte, i) => byte === expected[i]);
}

/** Argumen public.save_reading_reminder. */
export function saveReminderArgs(keys: SubscriptionKeys, settings: ReminderSettings, timeZone: string) {
  return {
    p_endpoint: keys.endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_time: settings.time,
    p_time_zone: timeZone,
    p_daily: settings.daily,
    p_friday_kahfi: settings.fridayKahfi,
  };
}

/** Baris dari public.get_reading_reminder. */
export function settingsFromServer(row: unknown): ReminderSettings | null {
  if (!row || typeof row !== 'object') return null;
  const value = row as { remind_time?: unknown; daily?: unknown; friday_kahfi?: unknown };
  const time = typeof value.remind_time === 'string' ? normalizeReminderTime(value.remind_time) : null;
  if (!time || typeof value.daily !== 'boolean' || typeof value.friday_kahfi !== 'boolean') return null;
  return { time, daily: value.daily, fridayKahfi: value.friday_kahfi };
}

// ─── Catatan di perangkat ───

const STORAGE_KEY = 'qiraati-reading-reminder';

export interface StoredReminder extends ReminderSettings {
  /** Langganan yang terakhir disimpan ke server; bila browser menggantinya, simpan ulang. */
  endpoint: string;
}

export function loadStoredReminder(storage: Pick<Storage, 'getItem'> = localStorage): StoredReminder | null {
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null') as Partial<StoredReminder> | null;
    if (!value || typeof value.endpoint !== 'string' || !value.endpoint) return null;
    const time = typeof value.time === 'string' ? normalizeReminderTime(value.time) : null;
    if (!time || typeof value.daily !== 'boolean' || typeof value.fridayKahfi !== 'boolean') return null;
    if (!value.daily && !value.fridayKahfi) return null;
    return { time, daily: value.daily, fridayKahfi: value.fridayKahfi, endpoint: value.endpoint };
  } catch {
    return null;
  }
}

export function saveStoredReminder(value: StoredReminder, storage: Pick<Storage, 'setItem'> = localStorage) {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Penyimpanan penuh atau diblokir: pengingat tetap berjalan, hanya statusnya dicek ulang ke server.
  }
}

export function clearStoredReminder(storage: Pick<Storage, 'removeItem'> = localStorage) {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // abaikan
  }
}
