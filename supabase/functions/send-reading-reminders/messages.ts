/**
 * Isi notifikasi pengingat. Jenisnya ditentukan basis data (public.reading_reminder_kind):
 * - daily: pengingat harian;
 * - kahfi_jumat: hari Jumat, bila jam pengingat sebelum 18.00;
 * - kahfi_malam: Kamis malam (malam Jumat), bila jam pengingat 18.00 atau lebih.
 * Tautan dibuka service worker (public/push-sw.js) saat notifikasi disentuh.
 */
export type ReminderKind = 'daily' | 'kahfi_jumat' | 'kahfi_malam';

export interface ReminderMessage {
  title: string;
  body: string;
  /** Jalur di situs ini yang dibuka saat notifikasi disentuh. */
  url: string;
  /** Notifikasi dengan tag sama saling menggantikan di HP. */
  tag: string;
}

const KAHFI_BODY = 'Sunnah membaca Surat Al-Kahfi pada malam Jumat atau hari Jumat. Sentuh untuk membuka suratnya.';

export function reminderMessage(kind: ReminderKind): ReminderMessage {
  switch (kind) {
    case 'kahfi_jumat':
      return { title: 'Hari Jumat: Surat Al-Kahfi', body: KAHFI_BODY, url: '/qiraati/surat/18', tag: 'pengingat-baca' };
    case 'kahfi_malam':
      return { title: 'Malam Jumat: Surat Al-Kahfi', body: KAHFI_BODY, url: '/qiraati/surat/18', tag: 'pengingat-baca' };
    default:
      return {
        title: "Waktunya membaca Al-Qur'an",
        body: 'Luangkan waktu sejenak hari ini, walau hanya beberapa ayat. Sentuh untuk melanjutkan bacaan.',
        url: '/qiraati/lanjutkan',
        tag: 'pengingat-baca',
      };
  }
}

export function isReminderKind(value: unknown): value is ReminderKind {
  return value === 'daily' || value === 'kahfi_jumat' || value === 'kahfi_malam';
}
