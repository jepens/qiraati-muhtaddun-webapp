// Edge Function send-reading-reminders: mengirim notifikasi pengingat membaca (Web Push).
// Dipanggil pg_cron (public.dispatch_reading_reminders) dengan header x-dispatch-key, bukan JWT,
// sehingga dipasang dengan verify_jwt = false; otorisasinya ada di handler.ts.
import { createHandler } from './handler.ts';
import { generateVapidKeys, sendPush } from './webPush.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';

/** Kunci rahasia server: kunci baru (sb_secret_...) bila ada, selain itu kunci service_role lama. */
function serverKey(): string {
  const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeys) {
    try {
      const key = JSON.parse(secretKeys).default;
      if (typeof key === 'string' && key) return key;
    } catch {
      // jatuh ke kunci lama
    }
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

async function rpc(name: string, args: Record<string, unknown> = {}): Promise<unknown> {
  const key = serverKey();
  const headers: Record<string, string> = { apikey: key, 'Content-Type': 'application/json' };
  // Kunci lama berbentuk JWT juga dikirim sebagai Bearer; kunci baru hanya lewat apikey.
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`${name}: HTTP ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

Deno.serve(
  createHandler({
    rpc,
    generateKeys: generateVapidKeys,
    send: (target, payload, vapid) =>
      sendPush(target, payload, vapid, {
        subject: 'https://almuhtadun.com',
        // Bila HP sedang mati atau tanpa sinyal, pengingat masih dikirim sampai 3 jam kemudian.
        ttlSeconds: 3 * 60 * 60,
        urgency: 'normal',
        topic: 'pengingat-baca',
      }),
    log: (message) => console.log(message),
  }),
);
