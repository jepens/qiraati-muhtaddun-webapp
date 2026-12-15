import { Play, Repeat, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import {
  DEFAULT_MEMORIZE,
  PAUSE_OPTIONS,
  RANGE_REPEAT_OPTIONS,
  REPEAT_OPTIONS,
  isMemorizing,
  normalizeRange,
  repeatLabel,
  type MemorizeSettings,
} from '@/lib/memorize';

interface MemorizePanelProps {
  settings: MemorizeSettings;
  onChange: (settings: MemorizeSettings) => void;
  ayatCount: number;
  /** Mulai dari awal rentang (atau ayat 1). */
  onStart: () => void;
}

interface OptionRowProps<T> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onSelect: (value: T) => void;
}

function OptionRow<T>({ label, options, value, onSelect }: OptionRowProps<T>) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <span className="min-w-[7.5rem] text-sm text-muted-foreground">{label}</span>
      {options.map((option) => (
        <Button
          key={option.label}
          size="sm"
          className="h-10"
          variant={option.value === value ? 'default' : 'outline'}
          aria-pressed={option.value === value}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  );
}

const selectClass =
  'h-10 rounded-md border border-input bg-background px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/** Pengaturan mode hafalan: ulangi ayat, jeda untuk menirukan, dan rentang ayat. */
export function MemorizePanel({ settings, onChange, ayatCount, onStart }: MemorizePanelProps) {
  const range = settings.range;
  const ayatNumbers = Array.from({ length: ayatCount }, (_, index) => index + 1);
  const setRange = (from: number, to: number) => onChange({ ...settings, range: normalizeRange(from, to, ayatCount) });

  return (
    <section aria-labelledby="mode-hafalan" className="space-y-3 border-t border-border/40 pt-3">
      <div>
        <h3 id="mode-hafalan" className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Repeat className="h-4 w-4 text-primary" aria-hidden="true" />
          Mode hafalan
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Dengarkan bacaan qari, lalu tirukan saat jeda. Berlaku untuk audio per ayat.
        </p>
      </div>

      <OptionRow
        label="Ulangi tiap ayat"
        options={REPEAT_OPTIONS.map((count) => ({ value: count as number, label: repeatLabel(count) }))}
        value={settings.repeatEach}
        onSelect={(repeatEach) => onChange({ ...settings, repeatEach })}
      />

      <OptionRow
        label="Jeda menirukan"
        options={PAUSE_OPTIONS}
        value={settings.pause}
        onSelect={(pause) => onChange({ ...settings, pause })}
      />

      <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3">
        <span className="text-sm text-muted-foreground">Batasi ke rentang ayat</span>
        <Switch
          checked={range !== null}
          onCheckedChange={(on) =>
            onChange({ ...settings, range: on ? normalizeRange(1, ayatCount, ayatCount) : null, rangeRepeat: on ? settings.rangeRepeat : 1 })
          }
        />
      </label>

      {range && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <label className="flex items-center gap-2">
              Dari ayat
              <select className={selectClass} value={range.from} onChange={(event) => setRange(Number(event.target.value), Math.max(Number(event.target.value), range.to))}>
                {ayatNumbers.map((number) => (
                  <option key={number} value={number}>
                    {number}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              sampai
              <select className={selectClass} value={range.to} onChange={(event) => setRange(Math.min(range.from, Number(event.target.value)), Number(event.target.value))}>
                {ayatNumbers.map((number) => (
                  <option key={number} value={number}>
                    {number}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <OptionRow
            label="Ulangi rentang"
            options={RANGE_REPEAT_OPTIONS.map((count) => ({ value: count as number, label: repeatLabel(count) }))}
            value={settings.rangeRepeat}
            onSelect={(rangeRepeat) => onChange({ ...settings, rangeRepeat })}
          />
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <Button className="h-auto min-h-10 whitespace-normal" onClick={onStart}>
          <Play aria-hidden="true" />
          {range ? `Mulai hafalan ayat ${range.from}–${range.to}` : 'Mulai hafalan dari ayat 1'}
        </Button>
        {isMemorizing(settings) && (
          <Button variant="outline" className="h-auto min-h-10 whitespace-normal" onClick={() => onChange(DEFAULT_MEMORIZE)}>
            <RotateCcw aria-hidden="true" />
            Kembali ke normal
          </Button>
        )}
      </div>
    </section>
  );
}
