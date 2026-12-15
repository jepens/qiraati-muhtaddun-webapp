import { isReminderKind, reminderMessage } from './messages.ts';
import { isVapidKeys, type PushOutcome, type PushTarget, type VapidKeys } from './webPush.ts';

/**
 * Alur Edge Function send-reading-reminders, terpisah dari Deno.serve supaya dapat diuji
 * (src/lib/readingReminderHandler.test.ts). Dipanggil pg_cron lewat public.dispatch_reading_reminders()
 * hanya bila ada pengingat yang jatuh tempo:
 * 1. cocokkan header x-dispatch-key dengan rahasia di Vault;
 * 2. ambil kunci VAPID; bila belum ada (pemanggilan pertama), buat dan simpan di Vault;
 * 3. ambil dan tandai pengingat yang jatuh tempo, kirim notifikasinya;
 * 4. laporkan hasilnya ke basis data (hapus langganan yang sudah tidak ada, dan sebagainya).
 */

export interface DueReminder {
  id: string;
  endpoint: string;
  p256dh: string;
  auth_secret: string;
  kind: string;
}

export interface HandlerDeps {
  /** Memanggil fungsi basis data (PostgREST RPC) dengan kunci rahasia server. */
  rpc: (name: string, args?: Record<string, unknown>) => Promise<unknown>;
  send: (target: PushTarget, payload: unknown, vapid: VapidKeys) => Promise<{ outcome: PushOutcome; status: number }>;
  generateKeys: () => Promise<VapidKeys>;
  /** Berapa notifikasi dikirim bersamaan. */
  concurrency?: number;
  /** Berapa pengingat diambil per pemanggilan; sisanya diambil putaran pg_cron berikutnya. */
  batchSize?: number;
  log?: (message: string) => void;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** Perbandingan yang waktunya tidak bergantung pada posisi karakter pertama yang berbeda. */
function sameSecret(given: string, expected: string): boolean {
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function parseVapid(value: unknown): VapidKeys | null {
  if (typeof value !== 'string') return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return isVapidKeys(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function eachLimited<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await work(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}

export function createHandler(deps: HandlerDeps) {
  const log = deps.log ?? (() => {});
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    try {
      const config = (await deps.rpc('reading_reminder_config')) as { dispatch_key?: unknown; vapid?: unknown } | null;
      const expected = typeof config?.dispatch_key === 'string' ? config.dispatch_key : '';
      if (!expected || !sameSecret(request.headers.get('x-dispatch-key') ?? '', expected)) {
        return json({ error: 'unauthorized' }, 401);
      }

      let vapid = parseVapid(config?.vapid);
      if (!vapid) {
        // Pemanggilan pertama: buat kunci di sini, supaya kunci privatnya tidak pernah lewat tangan siapa pun.
        const fresh = await deps.generateKeys();
        vapid = parseVapid(await deps.rpc('store_reading_reminder_vapid', { p_value: JSON.stringify(fresh) }));
        if (!vapid) throw new Error('Kunci VAPID tidak tersimpan');
        log('Kunci VAPID baru dibuat');
      }

      const due = ((await deps.rpc('claim_due_reading_reminders', { p_limit: deps.batchSize ?? 500 })) ?? []) as DueReminder[];
      const results: Record<PushOutcome, string[]> = { delivered: [], gone: [], rejected: [], retry: [] };
      await eachLimited(due, deps.concurrency ?? 10, async (reminder) => {
        const kind = isReminderKind(reminder.kind) ? reminder.kind : 'daily';
        let outcome: PushOutcome;
        try {
          ({ outcome } = await deps.send(
            { endpoint: reminder.endpoint, p256dh: reminder.p256dh, auth: reminder.auth_secret },
            reminderMessage(kind),
            vapid,
          ));
        } catch {
          // Mis. kunci langganan rusak: enkripsi gagal sebelum ada yang dikirim.
          outcome = 'rejected';
        }
        results[outcome].push(reminder.id);
      });

      if (due.length > 0) {
        await deps.rpc('finish_reading_reminders', {
          p_delivered: results.delivered,
          p_gone: results.gone,
          p_rejected: results.rejected,
          p_retry: results.retry,
        });
      }
      const summary = {
        due: due.length,
        delivered: results.delivered.length,
        gone: results.gone.length,
        rejected: results.rejected.length,
        retry: results.retry.length,
      };
      if (due.length > 0) log(`Pengingat: ${JSON.stringify(summary)}`);
      return json(summary);
    } catch (error) {
      log(`Gagal: ${error instanceof Error ? error.message : String(error)}`);
      return json({ error: 'internal' }, 500);
    }
  };
}
