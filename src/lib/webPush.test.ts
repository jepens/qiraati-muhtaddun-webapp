import { describe, expect, it } from 'vitest';
import {
  base64UrlDecode,
  base64UrlEncode,
  classifyPushStatus,
  encryptPushPayload,
  generateVapidKeys,
  isAllowedPushEndpoint,
  isVapidKeys,
  p256PrivateJwk,
  sendPush,
  vapidAuthorization,
} from '../../supabase/functions/send-reading-reminders/webPush.ts';

// Contoh resmi RFC 8291 (bagian 5 dan lampiran A).
const RFC = {
  plaintext: 'V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24',
  asPublic: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  asPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  uaPublic: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  uaPrivate: 'q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94',
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  header:
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  ciphertext: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ',
};

const encoder = new TextEncoder();
const bytes = (...parts: (string | number[])[]) =>
  Uint8Array.from(parts.flatMap((part) => (typeof part === 'string' ? [...encoder.encode(part)] : part)));

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8));
}

/** Dekripsi sisi browser (RFC 8291 bagian 3), ditulis terpisah dari pengirim untuk memeriksa hasilnya. */
async function decrypt(body: Uint8Array, uaPublic: Uint8Array, uaPrivate: Uint8Array, auth: Uint8Array) {
  const salt = body.slice(0, 16);
  const recordSize = new DataView(body.buffer, body.byteOffset).getUint32(16);
  const idLength = body[20];
  const asPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);
  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const;
  const privateKey = await crypto.subtle.importKey('jwk', p256PrivateJwk(uaPublic, uaPrivate), ecdh, false, ['deriveBits']);
  const senderKey = await crypto.subtle.importKey('raw', asPublic, ecdh, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: senderKey }, privateKey, 256));
  const ikm = await hkdf(auth, secret, bytes('WebPush: info', [0], [...uaPublic], [...asPublic]), 32);
  const cek = await hkdf(salt, ikm, bytes('Content-Encoding: aes128gcm', [0]), 16);
  const nonce = await hkdf(salt, ikm, bytes('Content-Encoding: nonce', [0]), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const padded = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ciphertext));
  return { recordSize, idLength, delimiter: padded[padded.length - 1], plaintext: padded.slice(0, -1) };
}

describe('base64url', () => {
  it('encodes and decodes without padding', () => {
    const data = Uint8Array.from([251, 255, 0, 1, 62, 63]);
    expect(base64UrlEncode(data)).toBe('-_8AAT4_');
    expect([...base64UrlDecode('-_8AAT4_')]).toEqual([...data]);
    expect([...base64UrlDecode('-_8AAT4=')]).toEqual([...data.slice(0, 5)]);
  });
});

describe('encryptPushPayload', () => {
  it('reproduces the RFC 8291 example byte for byte', async () => {
    const body = await encryptPushPayload(base64UrlDecode(RFC.plaintext), { p256dh: RFC.uaPublic, auth: RFC.auth }, {
      salt: base64UrlDecode(RFC.salt),
      senderPublic: base64UrlDecode(RFC.asPublic),
      senderPrivate: base64UrlDecode(RFC.asPrivate),
    });
    expect(base64UrlDecode(RFC.header)).toHaveLength(86);
    expect(base64UrlEncode(body.slice(0, 86))).toBe(RFC.header);
    expect(base64UrlEncode(body.slice(86))).toBe(RFC.ciphertext);
  });

  it('uses a fresh key and salt every time, and the receiver can decrypt it', async () => {
    const message = encoder.encode(JSON.stringify({ title: "Waktunya membaca Al-Qur'an", url: '/qiraati/lanjutkan' }));
    const keys = { p256dh: RFC.uaPublic, auth: RFC.auth };
    const first = await encryptPushPayload(message, keys);
    const second = await encryptPushPayload(message, keys);
    expect(base64UrlEncode(first.slice(0, 16))).not.toBe(base64UrlEncode(second.slice(0, 16)));
    expect(base64UrlEncode(first.slice(21, 86))).not.toBe(base64UrlEncode(second.slice(21, 86)));

    const result = await decrypt(first, base64UrlDecode(RFC.uaPublic), base64UrlDecode(RFC.uaPrivate), base64UrlDecode(RFC.auth));
    expect(result.recordSize).toBe(4096);
    expect(result.idLength).toBe(65);
    expect(result.delimiter).toBe(2);
    expect(new TextDecoder().decode(result.plaintext)).toBe(new TextDecoder().decode(message));
  });

  it('rejects broken subscription keys and oversized messages', async () => {
    await expect(encryptPushPayload(bytes('x'), { p256dh: RFC.auth, auth: RFC.auth })).rejects.toThrow('p256dh');
    await expect(encryptPushPayload(bytes('x'), { p256dh: RFC.uaPublic, auth: RFC.salt + 'AA' })).rejects.toThrow('auth');
    await expect(encryptPushPayload(new Uint8Array(3001), { p256dh: RFC.uaPublic, auth: RFC.auth })).rejects.toThrow('panjang');
  });
});

describe('VAPID', () => {
  it('signs an ES256 token for the push service origin that verifies with the public key', async () => {
    const keys = await generateVapidKeys();
    expect(isVapidKeys(keys)).toBe(true);
    expect(isVapidKeys(JSON.parse(JSON.stringify(keys)))).toBe(true);
    expect(base64UrlDecode(keys.publicKey)).toHaveLength(65);

    const now = Date.UTC(2026, 11, 15, 5, 30);
    const value = await vapidAuthorization('https://fcm.googleapis.com/fcm/send/abc:def', keys, 'https://almuhtadun.com', now);
    const match = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(value);
    expect(match).not.toBeNull();
    const [, header, payload, signature, k] = match!;
    expect(k).toBe(keys.publicKey);
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(header)))).toEqual({ typ: 'JWT', alg: 'ES256' });
    expect(JSON.parse(new TextDecoder().decode(base64UrlDecode(payload)))).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: now / 1000 + 12 * 3600,
      sub: 'https://almuhtadun.com',
    });

    const publicKey = await crypto.subtle.importKey('raw', base64UrlDecode(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      publicKey,
      base64UrlDecode(signature),
      encoder.encode(`${header}.${payload}`),
    );
    expect(valid).toBe(true);
  });

  it('recognises stored keys only when complete', () => {
    expect(isVapidKeys(null)).toBe(false);
    expect(isVapidKeys({ publicKey: RFC.asPublic })).toBe(false);
    expect(isVapidKeys({ publicKey: RFC.auth, privateKey: { d: 'x' } })).toBe(false);
    expect(isVapidKeys({ publicKey: RFC.asPublic, privateKey: { d: RFC.asPrivate } })).toBe(true);
  });
});

describe('isAllowedPushEndpoint', () => {
  it('accepts the browser push services', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc:APA91b')).toBe(true);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/wp/abc')).toBe(true);
    expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/gAAAA')).toBe(true);
    expect(isAllowedPushEndpoint('https://web.push.apple.com/QGuQyavXutnMH')).toBe(true);
    expect(isAllowedPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=BQYAAA')).toBe(true);
  });

  it('rejects any other address', () => {
    expect(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com@evil.example/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://evil.example/fcm.googleapis.com')).toBe(false);
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com.evil.example/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://a.b.notify.windows.com/w/')).toBe(false);
    expect(isAllowedPushEndpoint('https://127.0.0.1/x')).toBe(false);
    expect(isAllowedPushEndpoint('not a url')).toBe(false);
  });
});

describe('sendPush', () => {
  it('classifies push service answers', () => {
    expect(classifyPushStatus(201)).toBe('delivered');
    expect(classifyPushStatus(404)).toBe('gone');
    expect(classifyPushStatus(410)).toBe('gone');
    expect(classifyPushStatus(400)).toBe('rejected');
    expect(classifyPushStatus(403)).toBe('rejected');
    expect(classifyPushStatus(413)).toBe('rejected');
    expect(classifyPushStatus(429)).toBe('retry');
    expect(classifyPushStatus(503)).toBe('retry');
  });

  it('posts an encrypted body with the Web Push headers', async () => {
    const keys = await generateVapidKeys();
    const calls: { url: string; init: RequestInit }[] = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const target = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: RFC.uaPublic, auth: RFC.auth };
    const payload = { title: 'Uji', body: 'Isi', url: '/qiraati', tag: 'pengingat-baca' };

    const result = await sendPush(target, payload, keys, { subject: 'https://almuhtadun.com', ttlSeconds: 10800, topic: 'pengingat-baca', fetchImpl });
    expect(result).toEqual({ outcome: 'delivered', status: 201 });
    expect(calls).toHaveLength(1);
    const headers = calls[0].init.headers as Record<string, string>;
    expect(calls[0].url).toBe(target.endpoint);
    expect(calls[0].init.method).toBe('POST');
    expect(headers['Content-Encoding']).toBe('aes128gcm');
    expect(headers['Content-Type']).toBe('application/octet-stream');
    expect(headers.TTL).toBe('10800');
    expect(headers.Urgency).toBe('normal');
    expect(headers.Topic).toBe('pengingat-baca');
    expect(headers.Authorization).toMatch(/^vapid t=.+, k=/);

    const body = calls[0].init.body as Uint8Array;
    const decrypted = await decrypt(body, base64UrlDecode(RFC.uaPublic), base64UrlDecode(RFC.uaPrivate), base64UrlDecode(RFC.auth));
    expect(JSON.parse(new TextDecoder().decode(decrypted.plaintext))).toEqual(payload);
  });

  it('never sends to an address outside the allowed push services', async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const result = await sendPush(
      { endpoint: 'https://evil.example/x', p256dh: RFC.uaPublic, auth: RFC.auth },
      {},
      await generateVapidKeys(),
      { subject: 'https://almuhtadun.com', ttlSeconds: 60, fetchImpl },
    );
    expect(result.outcome).toBe('gone');
    expect(called).toBe(false);
  });

  it('treats a network failure as temporary', async () => {
    const fetchImpl = (async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch;
    const result = await sendPush(
      { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', p256dh: RFC.uaPublic, auth: RFC.auth },
      {},
      await generateVapidKeys(),
      { subject: 'https://almuhtadun.com', ttlSeconds: 60, fetchImpl },
    );
    expect(result).toEqual({ outcome: 'retry', status: 0 });
  });
});
