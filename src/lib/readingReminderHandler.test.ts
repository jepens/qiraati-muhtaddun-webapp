import { describe, expect, it } from 'vitest';
import { createHandler, type DueReminder, type HandlerDeps } from '../../supabase/functions/send-reading-reminders/handler.ts';
import { reminderMessage } from '../../supabase/functions/send-reading-reminders/messages.ts';
import type { PushOutcome, VapidKeys } from '../../supabase/functions/send-reading-reminders/webPush.ts';

const VAPID: VapidKeys = {
  publicKey: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  privateKey: { kty: 'EC', crv: 'P-256', d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' },
};

const reminder = (id: string, kind = 'daily'): DueReminder => ({
  id,
  endpoint: `https://fcm.googleapis.com/fcm/send/${id}`,
  p256dh: 'p256dh-' + id,
  auth_secret: 'auth-' + id,
  kind,
});

function setup(options: { vapid?: string | null; due?: DueReminder[]; outcomes?: Record<string, PushOutcome | 'throw'> } = {}) {
  const calls: { name: string; args?: Record<string, unknown> }[] = [];
  const sent: { endpoint: string; payload: unknown }[] = [];
  let stored: string | null = options.vapid === undefined ? JSON.stringify(VAPID) : options.vapid;
  const deps: HandlerDeps = {
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (name === 'reading_reminder_config') return { dispatch_key: 'kunci-rahasia', vapid: stored };
      if (name === 'store_reading_reminder_vapid') {
        stored ??= args!.p_value as string;
        return stored;
      }
      if (name === 'claim_due_reading_reminders') return options.due ?? [];
      return null;
    },
    send: async (target, payload) => {
      sent.push({ endpoint: target.endpoint, payload });
      const outcome = options.outcomes?.[target.endpoint.split('/').pop()!] ?? 'delivered';
      if (outcome === 'throw') throw new Error('kunci rusak');
      return { outcome, status: outcome === 'delivered' ? 201 : 410 };
    },
    generateKeys: async () => VAPID,
    concurrency: 2,
  };
  const handler = createHandler(deps);
  const post = (key: string | null) =>
    handler(new Request('https://x/functions/v1/send-reading-reminders', { method: 'POST', headers: key ? { 'x-dispatch-key': key } : {} }));
  return { calls, sent, post, handler };
}

describe('send-reading-reminders handler', () => {
  it('refuses callers without the dispatch key and sends nothing', async () => {
    const { calls, sent, post, handler } = setup({ due: [reminder('a')] });
    expect((await post(null)).status).toBe(401);
    expect((await post('kunci-salah!!')).status).toBe(401);
    expect((await post('kunci-rahasib')).status).toBe(401);
    expect((await handler(new Request('https://x', { method: 'GET' }))).status).toBe(405);
    expect(calls.map((c) => c.name)).toEqual(['reading_reminder_config', 'reading_reminder_config', 'reading_reminder_config']);
    expect(sent).toHaveLength(0);
  });

  it('sends each due reminder with its message and reports the results', async () => {
    const { calls, sent, post } = setup({
      due: [reminder('a'), reminder('b', 'kahfi_jumat'), reminder('c', 'kahfi_malam'), reminder('d'), reminder('e', 'aneh')],
      outcomes: { b: 'gone', c: 'retry', d: 'throw' },
    });
    const response = await post('kunci-rahasia');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ due: 5, delivered: 2, gone: 1, rejected: 1, retry: 1 });

    const payloadFor = (id: string) => sent.find((s) => s.endpoint.endsWith('/' + id))!.payload;
    expect(payloadFor('a')).toEqual(reminderMessage('daily'));
    expect(payloadFor('b')).toEqual(reminderMessage('kahfi_jumat'));
    expect(payloadFor('c')).toEqual(reminderMessage('kahfi_malam'));
    expect(payloadFor('e')).toEqual(reminderMessage('daily'));

    const finish = calls.find((c) => c.name === 'finish_reading_reminders')!;
    expect({ ...finish.args, p_delivered: [...(finish.args!.p_delivered as string[])].sort() }).toEqual({
      p_delivered: ['a', 'e'],
      p_gone: ['b'],
      p_rejected: ['d'],
      p_retry: ['c'],
    });
  });

  it('creates and stores VAPID keys on the first call', async () => {
    const { calls, post } = setup({ vapid: null });
    const response = await post('kunci-rahasia');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ due: 0, delivered: 0, gone: 0, rejected: 0, retry: 0 });
    const store = calls.find((c) => c.name === 'store_reading_reminder_vapid')!;
    expect(JSON.parse(store.args!.p_value as string)).toEqual(VAPID);
    // Tanpa pengingat jatuh tempo, tidak ada laporan hasil.
    expect(calls.map((c) => c.name)).toEqual(['reading_reminder_config', 'store_reading_reminder_vapid', 'claim_due_reading_reminders']);
  });

  it('answers 500 without details when the database fails', async () => {
    const handler = createHandler({
      rpc: async () => {
        throw new Error('claim_due_reading_reminders: HTTP 503');
      },
      send: async () => ({ outcome: 'delivered', status: 201 }),
      generateKeys: async () => VAPID,
    });
    const response = await handler(new Request('https://x', { method: 'POST', headers: { 'x-dispatch-key': 'k' } }));
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'internal' });
  });
});

describe('reminderMessage', () => {
  it('opens the right page for each kind', () => {
    expect(reminderMessage('daily').url).toBe('/qiraati/lanjutkan');
    expect(reminderMessage('kahfi_jumat').url).toBe('/qiraati/surat/18');
    expect(reminderMessage('kahfi_malam').title).toContain('Malam Jumat');
    for (const kind of ['daily', 'kahfi_jumat', 'kahfi_malam'] as const) {
      expect(new TextEncoder().encode(JSON.stringify(reminderMessage(kind))).length).toBeLessThan(3000);
    }
  });
});
