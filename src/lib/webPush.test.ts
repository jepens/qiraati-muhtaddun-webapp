import { createCipheriv, createDecipheriv, createECDH, hkdfSync, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  base64UrlDecode,
  base64UrlEncode,
  classifyPushStatus,
  encryptPushPayload,
  generateVapidKeys,
  isAllowedPushEndpoint,
  isVapidKeys,
  sendPush,
  vapidAuthorization,
} from '../../supabase/functions/send-reading-reminders/webPush.ts';

/*
 * Saat pengembangan, hasil enkripsi dicocokkan dengan contoh di RFC 8291 (lampiran A) dan berhasil
 * didekripsi Chrome lewat FCM. Kunci privat contoh RFC tidak disimpan di repo (pemindai rahasia
 * menandainya); di sini hasilnya dicocokkan dengan implementasi terpisah memakai node:crypto,
 * dengan kunci yang dibuat acak saat tes berjalan.
 */

const encoder = new TextEncoder();
const hkdf = (ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number) =>
  Buffer.from(hkdfSync('sha256', ikm, salt, info, length));
const keyInfo = (receiverPublic: Uint8Array, senderPublic: Uint8Array) =>
  Buffer.concat([Buffer.from('WebPush: info\0'), receiverPublic, senderPublic]);
const CEK_INFO = Buffer.from('Content-Encoding: aes128gcm\0');
const NONCE_INFO = Buffer.from('Content-Encoding: nonce\0');

/** Browser tiruan: pasangan kunci ECDH P-256 dan rahasia auth acak. */
function receiver() {
  const ecdh = createECDH('prime256v1');
  ecdh.generateKeys();
  const publicKey = ecdh.getPublicKey();
  const auth = randomBytes(16);
  return { ecdh, publicKey, auth, keys: { p256dh: base64UrlEncode(publicKey), auth: base64UrlEncode(auth) } };
}

/** Bilangan privat 32 byte (getPrivateKey() dapat lebih pendek bila diawali nol). */
const privateBytes = (ecdh: ReturnType<typeof createECDH>) => {
  const d = ecdh.getPrivateKey();
  return Buffer.concat([Buffer.alloc(32 - d.length), d]);
};

/** Dekripsi sisi browser (RFC 8291 bagian 3) dengan node:crypto. */
function decrypt(body: Uint8Array, to: ReturnType<typeof receiver>) {
  const data = Buffer.from(body);
  const salt = data.subarray(0, 16);
  const recordSize = data.readUInt32BE(16);
  const idLength = data[20];
  const senderPublic = data.subarray(21, 21 + idLength);
  const ciphertext = data.subarray(21 + idLength);
  const ikm = hkdf(to.ecdh.computeSecret(senderPublic), to.auth, keyInfo(to.publicKey, senderPublic), 32);
  const decipher = createDecipheriv('aes-128-gcm', hkdf(ikm, salt, CEK_INFO, 16), hkdf(ikm, salt, NONCE_INFO, 12));
  decipher.setAuthTag(ciphertext.subarray(-16));
  const padded = Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]);
  return { recordSize, idLength, delimiter: padded[padded.length - 1], plaintext: padded.subarray(0, -1) };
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
  it('matches an independent node:crypto encryption byte for byte', async () => {
    const to = receiver();
    const sender = createECDH('prime256v1');
    sender.generateKeys();
    const salt = randomBytes(16);
    const plaintext = Buffer.from(JSON.stringify({ title: "Waktunya membaca Al-Qur'an", url: '/qiraati/lanjutkan' }));

    const body = await encryptPushPayload(new Uint8Array(plaintext), to.keys, {
      salt: new Uint8Array(salt),
      senderPublic: new Uint8Array(sender.getPublicKey()),
      senderPrivate: new Uint8Array(privateBytes(sender)),
    });

    const ikm = hkdf(sender.computeSecret(to.publicKey), to.auth, keyInfo(to.publicKey, sender.getPublicKey()), 32);
    const cipher = createCipheriv('aes-128-gcm', hkdf(ikm, salt, CEK_INFO, 16), hkdf(ikm, salt, NONCE_INFO, 12));
    const ciphertext = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
    const header = Buffer.alloc(21);
    salt.copy(header);
    header.writeUInt32BE(4096, 16);
    header[20] = 65;
    expect(Buffer.from(body).toString('hex')).toBe(Buffer.concat([header, sender.getPublicKey(), ciphertext]).toString('hex'));
    expect(body).toHaveLength(86 + plaintext.length + 1 + 16);
  });

  it('uses a fresh key and salt every time, and the receiver can decrypt it', async () => {
    const to = receiver();
    const message = encoder.encode(JSON.stringify({ title: "Waktunya membaca Al-Qur'an", url: '/qiraati/lanjutkan' }));
    const first = await encryptPushPayload(message, to.keys);
    const second = await encryptPushPayload(message, to.keys);
    expect(base64UrlEncode(first.slice(0, 16))).not.toBe(base64UrlEncode(second.slice(0, 16)));
    expect(base64UrlEncode(first.slice(21, 86))).not.toBe(base64UrlEncode(second.slice(21, 86)));

    const result = decrypt(first, to);
    expect(result.recordSize).toBe(4096);
    expect(result.idLength).toBe(65);
    expect(result.delimiter).toBe(2);
    expect(result.plaintext.toString()).toBe(new TextDecoder().decode(message));
  });

  it('rejects broken subscription keys and oversized messages', async () => {
    const { keys } = receiver();
    await expect(encryptPushPayload(encoder.encode('x'), { p256dh: keys.auth, auth: keys.auth })).rejects.toThrow('p256dh');
    await expect(encryptPushPayload(encoder.encode('x'), { p256dh: keys.p256dh, auth: keys.auth + 'AA' })).rejects.toThrow('auth');
    await expect(encryptPushPayload(new Uint8Array(3001), keys)).rejects.toThrow('panjang');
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

  it('recognises stored keys only when complete', async () => {
    const { publicKey } = await generateVapidKeys();
    expect(isVapidKeys(null)).toBe(false);
    expect(isVapidKeys({ publicKey })).toBe(false);
    expect(isVapidKeys({ publicKey: publicKey.slice(0, 22), privateKey: { d: 'x' } })).toBe(false);
    expect(isVapidKeys({ publicKey, privateKey: { d: 'x' } })).toBe(true);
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
    const to = receiver();
    const target = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', ...to.keys };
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

    const decrypted = decrypt(calls[0].init.body as Uint8Array, to);
    expect(JSON.parse(decrypted.plaintext.toString())).toEqual(payload);
  });

  it('never sends to an address outside the allowed push services', async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response(null, { status: 201 });
    }) as unknown as typeof fetch;
    const result = await sendPush(
      { endpoint: 'https://evil.example/x', ...receiver().keys },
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
      { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', ...receiver().keys },
      {},
      await generateVapidKeys(),
      { subject: 'https://almuhtadun.com', ttlSeconds: 60, fetchImpl },
    );
    expect(result).toEqual({ outcome: 'retry', status: 0 });
  });
});
