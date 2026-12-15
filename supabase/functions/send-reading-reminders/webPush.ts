/**
 * Web Push tanpa pustaka luar: enkripsi isi pesan (RFC 8291, "aes128gcm") dan identitas server
 * VAPID (RFC 8292), hanya dengan WebCrypto. Modul ini tidak memakai API khusus Deno, sehingga
 * berjalan sama di Edge Function dan di tes (Node): lihat src/lib/webPush.test.ts, yang
 * mencocokkan hasil enkripsinya dengan contoh resmi di RFC 8291.
 */

const encoder = new TextEncoder();

/** Ukuran record aes128gcm. Satu pesan muat dalam satu record. */
export const RECORD_SIZE = 4096;
/** Batas isi pesan (JSON), jauh di bawah batas satu record (4096 - 86 header - 17). */
export const MAX_PAYLOAD_BYTES = 3000;

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64UrlDecode(text: string): Uint8Array {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** WebCrypto menerima Uint8Array; tipe TypeScript yang lebih baru meminta penegasan ini. */
const buffer = (bytes: Uint8Array) => bytes as BufferSource;

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, length: number) {
  const key = await crypto.subtle.importKey('raw', buffer(ikm), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: buffer(salt), info: buffer(info) }, key, length * 8);
  return new Uint8Array(bits);
}

/** Kunci privat P-256 sebagai JWK, dari kunci publik mentah (65 byte) dan bilangan privat d (32 byte). */
export function p256PrivateJwk(publicRaw: Uint8Array, d: Uint8Array): JsonWebKey {
  return {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(publicRaw.slice(1, 33)),
    y: base64UrlEncode(publicRaw.slice(33, 65)),
    d: base64UrlEncode(d),
  };
}

// ─── Alamat langganan ───

/**
 * Layanan push browser yang diterima: Google (Chrome, Edge Android, Samsung Internet, Opera),
 * Mozilla (Firefox), Apple (Safari) dan Microsoft (Edge Windows). Alamat lain ditolak, supaya
 * pengirim tidak bisa dipakai membuat permintaan ke server sembarang. Aturan yang sama ada di
 * kolom endpoint tabel reading_reminders.
 */
export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') return false;
  const host = url.hostname;
  return (
    host === 'fcm.googleapis.com' ||
    host === 'updates.push.services.mozilla.com' ||
    host === 'web.push.apple.com' ||
    /^[a-z0-9-]+\.notify\.windows\.com$/.test(host)
  );
}

// ─── VAPID (RFC 8292) ───

export interface VapidKeys {
  /** Kunci publik mentah (65 byte, titik P-256 tak terkompresi) dalam base64url: applicationServerKey di browser. */
  publicKey: string;
  /** Kunci privat ECDSA P-256 (JWK). */
  privateKey: JsonWebKey;
}

export async function generateVapidKeys(): Promise<VapidKeys> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const privateKey = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: base64UrlEncode(publicRaw), privateKey };
}

export function isVapidKeys(value: unknown): value is VapidKeys {
  if (!value || typeof value !== 'object') return false;
  const keys = value as Partial<VapidKeys>;
  return (
    typeof keys.publicKey === 'string' &&
    base64UrlDecode(keys.publicKey).length === 65 &&
    !!keys.privateKey &&
    typeof keys.privateKey === 'object' &&
    typeof keys.privateKey.d === 'string'
  );
}

/** Nilai header Authorization untuk satu langganan: token VAPID berlaku 12 jam untuk asal (origin) endpoint. */
export async function vapidAuthorization(endpoint: string, keys: VapidKeys, subject: string, nowMs = Date.now()): Promise<string> {
  const header = base64UrlEncode(encoder.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(nowMs / 1000) + 12 * 60 * 60, sub: subject };
  const payload = base64UrlEncode(encoder.encode(JSON.stringify(claims)));
  const signingInput = `${header}.${payload}`;
  const key = await crypto.subtle.importKey('jwk', keys.privateKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  // WebCrypto memberi tanda tangan ECDSA dalam bentuk r||s (64 byte), persis bentuk yang dipakai JWS ES256.
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, buffer(encoder.encode(signingInput))));
  return `vapid t=${signingInput}.${base64UrlEncode(signature)}, k=${keys.publicKey}`;
}

// ─── Enkripsi isi pesan (RFC 8291) ───

export interface PushKeys {
  /** Kunci publik ECDH browser (p256dh), base64url. */
  p256dh: string;
  /** Rahasia autentikasi browser (auth), base64url. */
  auth: string;
}

/** Hanya untuk tes: kunci pengirim dan salt tetap, supaya hasilnya dapat dicocokkan dengan RFC 8291. */
export interface FixedEncryptionInputs {
  salt: Uint8Array;
  senderPublic: Uint8Array;
  senderPrivate: Uint8Array;
}

export async function encryptPushPayload(
  plaintext: Uint8Array,
  keys: PushKeys,
  fixed?: FixedEncryptionInputs,
): Promise<Uint8Array> {
  const receiverPublic = base64UrlDecode(keys.p256dh);
  const authSecret = base64UrlDecode(keys.auth);
  if (receiverPublic.length !== 65 || receiverPublic[0] !== 4) throw new Error('Kunci p256dh tidak valid');
  if (authSecret.length !== 16) throw new Error('Rahasia auth tidak valid');
  if (plaintext.length > MAX_PAYLOAD_BYTES) throw new Error('Isi pesan terlalu panjang');

  const ecdh = { name: 'ECDH', namedCurve: 'P-256' } as const;
  const receiverKey = await crypto.subtle.importKey('raw', buffer(receiverPublic), ecdh, false, []);
  let senderPrivate: CryptoKey;
  let senderPublic: Uint8Array;
  if (fixed) {
    senderPrivate = await crypto.subtle.importKey('jwk', p256PrivateJwk(fixed.senderPublic, fixed.senderPrivate), ecdh, false, ['deriveBits']);
    senderPublic = fixed.senderPublic;
  } else {
    const pair = (await crypto.subtle.generateKey(ecdh, true, ['deriveBits'])) as CryptoKeyPair;
    senderPrivate = pair.privateKey;
    senderPublic = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  }
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));

  const ecdhSecret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey }, senderPrivate, 256));
  const keyInfo = concat(encoder.encode('WebPush: info'), new Uint8Array([0]), receiverPublic, senderPublic);
  const ikm = await hkdf(authSecret, ecdhSecret, keyInfo, 32);
  const cek = await hkdf(salt, ikm, concat(encoder.encode('Content-Encoding: aes128gcm'), new Uint8Array([0])), 16);
  const nonce = await hkdf(salt, ikm, concat(encoder.encode('Content-Encoding: nonce'), new Uint8Array([0])), 12);

  const aesKey = await crypto.subtle.importKey('raw', buffer(cek), 'AES-GCM', false, ['encrypt']);
  // Satu-satunya (dan terakhir) record: isi pesan diikuti pembatas 0x02, tanpa padding tambahan.
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: buffer(nonce) }, aesKey, buffer(concat(plaintext, new Uint8Array([2])))),
  );

  // Header: salt (16) | ukuran record (4, big-endian) | panjang id kunci (1) | kunci publik pengirim (65).
  const header = new Uint8Array(16 + 4 + 1 + senderPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, RECORD_SIZE);
  header[20] = senderPublic.length;
  header.set(senderPublic, 21);
  return concat(header, ciphertext);
}

// ─── Pengiriman ───

/**
 * Hasil satu pengiriman:
 * - delivered: diterima layanan push;
 * - gone: langganan sudah tidak ada (404/410), hapus;
 * - rejected: ditolak karena alasan lain (4xx), jangan diulang hari ini;
 * - retry: gangguan sementara (429, 5xx, jaringan), boleh dicoba lagi.
 */
export type PushOutcome = 'delivered' | 'gone' | 'rejected' | 'retry';

export function classifyPushStatus(status: number): PushOutcome {
  if (status >= 200 && status < 300) return 'delivered';
  if (status === 404 || status === 410) return 'gone';
  if (status === 429 || status >= 500 || status === 0) return 'retry';
  return 'rejected';
}

export interface PushTarget extends PushKeys {
  endpoint: string;
}

export interface SendOptions {
  /** Kontak pengelola untuk layanan push: URL https atau mailto. */
  subject: string;
  /** Berapa lama layanan push menyimpan pesan bila HP sedang mati atau tanpa sinyal. */
  ttlSeconds: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
  /** Pesan dengan topik sama yang belum terkirim diganti oleh pesan terbaru. */
  topic?: string;
  fetchImpl?: typeof fetch;
  nowMs?: number;
}

export async function sendPush(
  target: PushTarget,
  payload: unknown,
  vapid: VapidKeys,
  options: SendOptions,
): Promise<{ outcome: PushOutcome; status: number }> {
  if (!isAllowedPushEndpoint(target.endpoint)) return { outcome: 'gone', status: 0 };
  const body = await encryptPushPayload(encoder.encode(JSON.stringify(payload)), target);
  const headers: Record<string, string> = {
    'Content-Type': 'application/octet-stream',
    'Content-Encoding': 'aes128gcm',
    TTL: String(options.ttlSeconds),
    Urgency: options.urgency ?? 'normal',
    Authorization: await vapidAuthorization(target.endpoint, vapid, options.subject, options.nowMs),
  };
  if (options.topic) headers.Topic = options.topic;
  try {
    const response = await (options.fetchImpl ?? fetch)(target.endpoint, { method: 'POST', headers, body: buffer(body) });
    await response.body?.cancel();
    return { outcome: classifyPushStatus(response.status), status: response.status };
  } catch {
    return { outcome: 'retry', status: 0 };
  }
}
