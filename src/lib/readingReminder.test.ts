import { describe, expect, it } from 'vitest';
import {
  applicationServerKey,
  describeReminder,
  loadStoredReminder,
  normalizeReminderTime,
  reminderSupport,
  REMINDER_PRESETS,
  sameServerKey,
  saveReminderArgs,
  saveStoredReminder,
  settingsFromServer,
  subscriptionKeys,
  timeZoneLabel,
  type SupportEnv,
} from './readingReminder';

const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
};

describe('normalizeReminderTime', () => {
  it('accepts times from 03.00 to 22.00', () => {
    expect(normalizeReminderTime('05:30')).toBe('05:30');
    expect(normalizeReminderTime('5:30')).toBe('05:30');
    expect(normalizeReminderTime('05:30:00')).toBe('05:30');
    expect(normalizeReminderTime(' 03:00 ')).toBe('03:00');
    expect(normalizeReminderTime('22:00')).toBe('22:00');
  });

  it('rejects other values', () => {
    expect(normalizeReminderTime('02:59')).toBeNull();
    expect(normalizeReminderTime('22:01')).toBeNull();
    expect(normalizeReminderTime('24:00')).toBeNull();
    expect(normalizeReminderTime('12:60')).toBeNull();
    expect(normalizeReminderTime('jam lima')).toBeNull();
    expect(normalizeReminderTime('')).toBeNull();
  });

  it('keeps every preset inside the range', () => {
    for (const preset of REMINDER_PRESETS) expect(normalizeReminderTime(preset.time)).toBe(preset.time);
  });
});

describe('describeReminder', () => {
  it('names the time, the zone and the Al-Kahfi day', () => {
    expect(describeReminder({ time: '05:30', daily: true, fridayKahfi: true }, 'Asia/Jakarta')).toBe(
      'Setiap hari pukul 05.30 WIB. Pada hari Jumat, pengingatnya untuk Surat Al-Kahfi.',
    );
    expect(describeReminder({ time: '19:30', daily: true, fridayKahfi: true }, 'Asia/Makassar')).toBe(
      'Setiap hari pukul 19.30 WITA. Pada Kamis malam (malam Jumat), pengingatnya untuk Surat Al-Kahfi.',
    );
    expect(describeReminder({ time: '12:30', daily: true, fridayKahfi: false }, 'Asia/Jayapura')).toBe('Setiap hari pukul 12.30 WIT.');
    expect(describeReminder({ time: '16:00', daily: false, fridayKahfi: true }, 'Asia/Jakarta')).toBe(
      'Setiap hari Jumat pukul 16.00 WIB, untuk Surat Al-Kahfi.',
    );
    expect(describeReminder({ time: '18:00', daily: false, fridayKahfi: true }, 'Europe/London')).toBe(
      'Setiap Kamis malam (malam Jumat) pukul 18.00 Europe/London, untuk Surat Al-Kahfi.',
    );
    expect(timeZoneLabel('Asia/Pontianak')).toBe('WIB');
  });
});

describe('reminderSupport', () => {
  const env = (overrides: Partial<SupportEnv>): SupportEnv => ({
    serviceWorker: true,
    pushManager: true,
    notification: true,
    ios: false,
    standalone: false,
    ...overrides,
  });

  it('separates supported, iPhone-needs-install and unsupported browsers', () => {
    expect(reminderSupport(env({}))).toBe('supported');
    expect(reminderSupport(env({ ios: true, standalone: true }))).toBe('supported');
    expect(reminderSupport(env({ ios: true, pushManager: false, notification: false }))).toBe('ios-install');
    expect(reminderSupport(env({ ios: true, standalone: true, pushManager: false }))).toBe('unsupported');
    expect(reminderSupport(env({ pushManager: false }))).toBe('unsupported');
    expect(reminderSupport(env({ serviceWorker: false }))).toBe('unsupported');
  });
});

describe('subscription data', () => {
  it('takes the endpoint and keys without base64 padding', () => {
    expect(subscriptionKeys({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys: { p256dh: 'abc=', auth: 'def==' } })).toEqual({
      endpoint: 'https://fcm.googleapis.com/fcm/send/x',
      p256dh: 'abc',
      auth: 'def',
    });
    expect(subscriptionKeys({ endpoint: 'https://x', keys: { p256dh: 'abc' } })).toBeNull();
    expect(subscriptionKeys({})).toBeNull();
  });

  it('decodes the server key and compares it with an existing subscription', () => {
    const key = applicationServerKey('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
    expect(key).toHaveLength(65);
    expect(key[0]).toBe(4);
    expect(sameServerKey(key.slice().buffer, key)).toBe(true);
    const other = key.slice();
    other[64] ^= 1;
    expect(sameServerKey(other.buffer, key)).toBe(false);
    expect(sameServerKey(null, key)).toBe(false);
  });

  it('builds the save arguments and reads the stored row', () => {
    expect(saveReminderArgs({ endpoint: 'e', p256dh: 'p', auth: 'a' }, { time: '19:30', daily: false, fridayKahfi: true }, 'Asia/Jakarta')).toEqual({
      p_endpoint: 'e',
      p_p256dh: 'p',
      p_auth: 'a',
      p_time: '19:30',
      p_time_zone: 'Asia/Jakarta',
      p_daily: false,
      p_friday_kahfi: true,
    });
    expect(settingsFromServer({ remind_time: '19:30:00', time_zone: 'Asia/Jakarta', daily: true, friday_kahfi: false })).toEqual({
      time: '19:30',
      daily: true,
      fridayKahfi: false,
    });
    expect(settingsFromServer({ remind_time: '19:30:00', daily: 'ya', friday_kahfi: false })).toBeNull();
    expect(settingsFromServer(null)).toBeNull();
  });
});

describe('stored reminder', () => {
  it('round-trips and rejects broken values', () => {
    const storage = memoryStorage();
    expect(loadStoredReminder(storage)).toBeNull();
    saveStoredReminder({ time: '05:30', daily: true, fridayKahfi: false, endpoint: 'https://fcm.googleapis.com/fcm/send/x' }, storage);
    expect(loadStoredReminder(storage)).toEqual({ time: '05:30', daily: true, fridayKahfi: false, endpoint: 'https://fcm.googleapis.com/fcm/send/x' });

    for (const broken of ['{', '[]', '{"time":"05:30","daily":true,"fridayKahfi":true}', '{"time":"23:30","daily":true,"fridayKahfi":true,"endpoint":"e"}', '{"time":"05:30","daily":false,"fridayKahfi":false,"endpoint":"e"}']) {
      storage.setItem('qiraati-reading-reminder', broken);
      expect(loadStoredReminder(storage)).toBeNull();
    }
  });
});
