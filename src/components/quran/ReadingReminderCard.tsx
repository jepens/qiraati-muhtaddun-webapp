import { useEffect, useId, useState } from 'react';
import { Bell, BellOff, BellRing, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useReadingReminder } from '@/hooks/useReadingReminder';
import {
  describeReminder,
  formatReminderTime,
  isKahfiOnThursdayNight,
  LATEST_REMINDER_TIME,
  EARLIEST_REMINDER_TIME,
  normalizeReminderTime,
  REMINDER_PRESETS,
  type ReminderSettings,
} from '@/lib/readingReminder';

interface ReminderFormProps {
  value: ReminderSettings;
  onChange: (value: ReminderSettings) => void;
  large: boolean;
}

/** Pilihan jam (empat jam siap pakai atau jam sendiri) dan jenis pengingat. */
function ReminderForm({ value, onChange, large }: ReminderFormProps) {
  const id = useId();
  const [customTime, setCustomTime] = useState(value.time);
  const presetSelected = REMINDER_PRESETS.some((preset) => preset.time === value.time);
  const kahfiWhen = isKahfiOnThursdayNight(value.time) ? 'setiap malam Jumat' : 'setiap hari Jumat';
  const checkboxClass = cn('mt-0.5 shrink-0 accent-primary', large ? 'h-6 w-6' : 'h-5 w-5');

  return (
    <div className="space-y-4">
      {/* min-w-0: fieldset bawaan browser tidak menyempit di bawah lebar isinya (huruf sangat besar). */}
      <fieldset className="min-w-0">
        <legend className={cn('mb-2 font-medium text-foreground', large ? 'text-lg' : 'text-sm')}>Jam pengingat</legend>
        {/* Kolom selebar paling tidak 7rem: dua kolom di HP, empat di layar lebar, satu bila huruf sangat besar. */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-2">
          {REMINDER_PRESETS.map((preset) => (
            <label
              key={preset.time}
              className={cn(
                'flex min-w-0 cursor-pointer flex-col items-center justify-center rounded-xl border px-2 text-center transition-colors',
                'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring',
                large ? 'min-h-16 py-2' : 'min-h-14 py-1.5',
                value.time === preset.time
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-secondary',
              )}
            >
              <input
                type="radio"
                name={`${id}-jam`}
                value={preset.time}
                checked={value.time === preset.time}
                onChange={() => onChange({ ...value, time: preset.time })}
                className="sr-only"
              />
              <span className={cn('font-semibold', large ? 'text-lg' : 'text-base')}>{preset.label}</span>
              <span className={large ? 'text-base' : 'text-sm'}>{formatReminderTime(preset.time)}</span>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <label htmlFor={`${id}-jam-lain`} className={cn('text-muted-foreground', large ? 'text-base' : 'text-sm')}>
            Atau jam lain:
          </label>
          <input
            id={`${id}-jam-lain`}
            type="time"
            min={EARLIEST_REMINDER_TIME}
            max={LATEST_REMINDER_TIME}
            step={300}
            value={presetSelected ? '' : customTime}
            onChange={(event) => {
              setCustomTime(event.target.value);
              const time = normalizeReminderTime(event.target.value);
              if (time) onChange({ ...value, time });
            }}
            aria-describedby={`${id}-jam-lain-batas`}
            className={cn(
              'min-w-0 max-w-full rounded-lg border border-border bg-background px-3 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              large ? 'h-12 text-lg' : 'h-10 text-base',
            )}
          />
          <span id={`${id}-jam-lain-batas`} className={cn('text-muted-foreground', large ? 'text-base' : 'text-xs')}>
            antara {formatReminderTime(EARLIEST_REMINDER_TIME)} dan {formatReminderTime(LATEST_REMINDER_TIME)}
          </span>
        </div>
      </fieldset>

      <fieldset className="min-w-0 space-y-1">
        <legend className="sr-only">Jenis pengingat</legend>
        <label className={cn('flex min-h-11 cursor-pointer items-start gap-3 py-2', large ? 'text-lg' : 'text-sm')}>
          <input
            type="checkbox"
            checked={value.daily}
            onChange={(event) => onChange({ ...value, daily: event.target.checked })}
            className={checkboxClass}
          />
          <span>Ingatkan saya membaca setiap hari</span>
        </label>
        <label className={cn('flex min-h-11 cursor-pointer items-start gap-3 py-2', large ? 'text-lg' : 'text-sm')}>
          <input
            type="checkbox"
            checked={value.fridayKahfi}
            onChange={(event) => onChange({ ...value, fridayKahfi: event.target.checked })}
            className={checkboxClass}
          />
          <span>Ingatkan Surat Al-Kahfi {kahfiWhen}</span>
        </label>
        {!value.daily && !value.fridayKahfi && (
          <p className={cn('text-amber-500', large ? 'text-base' : 'text-sm')}>Pilih paling tidak satu pengingat.</p>
        )}
      </fieldset>
    </div>
  );
}

interface ReadingReminderCardProps {
  /** Tampilan besar untuk mode sederhana. */
  large?: boolean;
  className?: string;
}

/** Kartu "Pengingat Membaca" di halaman Al-Qur'an: menyalakan, mengubah, dan mematikan notifikasi harian. */
export function ReadingReminderCard({ large = false, className }: ReadingReminderCardProps) {
  const reminder = useReadingReminder();
  const { status, settings, busy, error, timeZone } = reminder;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(settings);
  const headingId = useId();

  // Pengaturan dari perangkat atau server datang setelah pemeriksaan awal.
  useEffect(() => {
    if (!editing) setDraft(settings);
  }, [settings, editing]);
  // Formulir tertutup lagi setelah pengingat menyala atau dimatikan.
  useEffect(() => {
    setEditing(false);
  }, [status]);

  const valid = draft.daily || draft.fridayKahfi;
  const text = large ? 'text-lg' : 'text-sm';
  // max-w-full: pada huruf sangat besar tombol menyempit dan teksnya turun baris, tidak melewati kartu.
  const buttonSize = large
    ? 'h-auto min-h-14 max-w-full whitespace-normal px-5 py-3 text-lg'
    : 'h-auto min-h-11 max-w-full whitespace-normal py-2';
  const Icon = status === 'on' ? BellRing : status === 'denied' ? BellOff : Bell;

  let description: string;
  switch (status) {
    case 'checking':
      description = 'Memeriksa pengingat…';
      break;
    case 'on':
      description = `Aktif. ${describeReminder(settings, timeZone)}`;
      break;
    case 'off':
      description = "Dapatkan notifikasi untuk membaca Al-Qur'an setiap hari pada jam pilihan Anda, dan pengingat Surat Al-Kahfi setiap Jumat.";
      break;
    case 'denied':
      description =
        'Notifikasi untuk situs ini diblokir di browser. Izinkan notifikasi di pengaturan situs (ketuk ikon di samping alamat situs), lalu muat ulang halaman ini.';
      break;
    case 'ios-install':
      description =
        'Di iPhone dan iPad, pengingat hanya bisa dipakai setelah situs ini ditambahkan ke Layar Utama: ketuk tombol Bagikan, pilih "Tambah ke Layar Utama", lalu buka situs dari ikon tersebut.';
      break;
    default:
      description =
        'Browser ini belum bisa menampilkan pengingat. Bila situs ini terbuka dari WhatsApp atau aplikasi lain, bukalah di Chrome atau browser utama HP Anda.';
  }

  return (
    <section aria-labelledby={headingId} className={cn('rounded-2xl border border-border/30 bg-card p-4 md:p-5', className)}>
      {/* Ikon dan judul sebaris (boleh turun baris pada huruf besar); keterangan memakai lebar penuh. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          className={cn(
            'flex shrink-0 items-center justify-center rounded-full',
            large ? 'h-12 w-12' : 'h-11 w-11',
            status === 'on' ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground',
          )}
          aria-hidden="true"
        >
          <Icon className={large ? 'h-6 w-6' : 'h-5 w-5'} />
        </span>
        <h2 id={headingId} className={cn('min-w-0 font-semibold text-foreground', large ? 'text-xl' : 'text-lg')}>
          Pengingat Membaca
        </h2>
      </div>
      <p className={cn('mt-2 break-words text-muted-foreground', text)} aria-live="polite">
        {description}
      </p>

      {/* Formulir hanya terbuka bila diminta, supaya kartu tetap ringkas di atas daftar surat. */}
      {(status === 'off' || status === 'on') && editing && (
        <div className="mt-4 max-w-2xl">
          <ReminderForm value={draft} onChange={setDraft} large={large} />
        </div>
      )}

      {error && (
        <p role="alert" className={cn('mt-3 text-destructive', text)}>
          {error}
        </p>
      )}

      {status === 'off' && !editing && (
        <div className="mt-4">
          <Button className={cn('w-full gap-2 sm:w-auto', buttonSize)} onClick={() => setEditing(true)}>
            <Bell className="h-5 w-5" aria-hidden="true" />
            Atur pengingat
          </Button>
        </div>
      )}

      {status === 'off' && editing && (
        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button className={cn('gap-2', buttonSize)} disabled={busy || !valid} onClick={() => reminder.enable(draft)}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Bell className="h-5 w-5" aria-hidden="true" />}
              Nyalakan pengingat
            </Button>
            <Button variant="ghost" className={buttonSize} disabled={busy} onClick={() => setEditing(false)}>
              Batal
            </Button>
          </div>
          <p className={cn('text-muted-foreground', large ? 'text-base' : 'text-xs')} aria-live="polite">
            {busy
              ? 'Menyiapkan pengingat, mohon tunggu. Bila browser bertanya, pilih "Izinkan".'
              : 'Tidak perlu akun. Browser akan meminta izin menampilkan notifikasi; pengingat dapat dimatikan kapan saja.'}
          </p>
        </div>
      )}

      {status === 'on' && !editing && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" className={buttonSize} disabled={busy} onClick={() => setEditing(true)}>
            Ubah jam
          </Button>
          <Button variant="ghost" className={cn('gap-2', buttonSize)} disabled={busy} onClick={() => reminder.disable()}>
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            Matikan pengingat
          </Button>
        </div>
      )}

      {status === 'on' && editing && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            className={cn('gap-2', buttonSize)}
            disabled={busy || !valid}
            onClick={async () => {
              if (await reminder.update(draft)) setEditing(false);
            }}
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
            Simpan
          </Button>
          <Button
            variant="ghost"
            className={buttonSize}
            disabled={busy}
            onClick={() => {
              setDraft(settings);
              setEditing(false);
            }}
          >
            Batal
          </Button>
        </div>
      )}
    </section>
  );
}
