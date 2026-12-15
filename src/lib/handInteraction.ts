// Logika Smart Mode tangan, terpisah dari kamera dan React supaya bisa diuji: tiap frame
// berisi landmark tangan dan gestur dari GestureRecognizer; keluarannya pointer, pinch (klik),
// gulir dengan kepalan, dan perintah jempol.
//
// Indeks landmark tangan MediaPipe: 0 pergelangan, 4 ujung ibu jari, 5/9/13/17 pangkal jari
// telunjuk/tengah/manis/kelingking, 8 ujung telunjuk.

import { OneEuroFilter } from '@/lib/oneEuro';

export interface Point2 {
  x: number;
  y: number;
}

export interface Point3 extends Point2 {
  z: number;
}

export interface HandFrame {
  /** 21 landmark dalam koordinat gambar (0–1), belum dicerminkan. */
  landmarks: readonly Point3[];
  /** 21 landmark dalam meter (berpusat di tangan), bila tersedia. */
  worldLandmarks?: readonly Point3[];
  /** Gestur teratas dari model ('None' bila tidak ada). */
  gesture: string;
  gestureScore: number;
  /** Lebar ÷ tinggi gambar kamera. */
  aspect: number;
}

export type HandCommand = 'Thumb_Up';

export interface HandOutput {
  /** Pointer sebagai bagian dari layar (0–1), seperti cermin. Null bila tangan tidak terlihat. */
  pointer: Point2 | null;
  /** 0 = jari terbuka, 1 = mencubit. Untuk cincin di sekitar kursor. */
  pinchStrength: number;
  /** Rasio cubit mentah (lihat pinchRatio), untuk penyetelan dengan ?smartdebug=1. Null tanpa tangan. */
  pinchRatio: number | null;
  pinching: boolean;
  /** Pinch baru dimulai: klik di sini (posisi pointer sebelum jari menutup). */
  click: Point2 | null;
  grabbing: boolean;
  /** Gulir untuk frame ini, dalam tinggi layar (positif = ke bawah halaman). */
  scroll: number;
  /** Perintah yang baru dikenali (sekali per gestur). */
  command: HandCommand | null;
  /** Gestur yang ditampilkan di panel. */
  gesture: string;
}

export const HAND_CONFIG = {
  /** Area kamera yang dipetakan ke seluruh layar: tangan tidak perlu sampai ke tepi gambar. */
  ZONE: { left: 0.15, right: 0.85, top: 0.1, bottom: 0.7 },
  POINTER_FILTER: { minCutoff: 1, beta: 5 },
  /**
   * Jarak ujung ibu jari–telunjuk dibagi panjang telapak (pergelangan → pangkal jari tengah).
   * Estimasi 3D MediaPipe jarang turun di bawah ~0,3 walau jari sudah bersentuhan, jadi klik
   * dimulai di 0,42 dan dilepas di atas 0,55 (dulu 0,3/0,45: terlalu sulit, dilaporkan pemilik).
   */
  PINCH_ENTER: 0.42,
  PINCH_EXIT: 0.55,
  PINCH_OPEN: 1.0,
  /**
   * Telunjuk terlipat ke telapak bila ujungnya sedekat ini ke pangkalnya (÷ panjang telapak).
   * Membedakan kepalan sungguhan dari cubit yang jari-jari lainnya ikut menekuk: model gestur
   * sering melabeli cubit seperti itu "Closed_Fist".
   */
  INDEX_CURLED_BELOW: 0.45,
  /** Pinch harus bertahan sebentar sebelum dianggap klik (menyaring frame yang salah baca). */
  PINCH_CONFIRM_MS: 50,
  /** Mulai kekuatan pinch ini, pointer berhenti mengikuti ujung telunjuk yang ikut bergerak. */
  FREEZE_AT: 0.35,
  CLICK_COOLDOWN_MS: 400,
  GRAB_MIN_SCORE: 0.7,
  GRAB_HOLD_MS: 120,
  GRAB_RELEASE_MS: 200,
  /** Tinggi layar yang digulir untuk gerakan tangan setinggi gambar kamera. */
  GRAB_GAIN: 2.2,
  PALM_FILTER: { minCutoff: 1.5, beta: 3 },
  /** Gulir lanjutan setelah kepalan dilepas, melambat dengan konstanta waktu ini. */
  INERTIA_TAU_MS: 280,
  INERTIA_MIN_SPEED: 0.05,
  COMMANDS: {
    Thumb_Up: { score: 0.65, holdMs: 250 },
  } as Record<HandCommand, { score: number; holdMs: number }>,
  COMMAND_COOLDOWN_MS: 1200,
  DISPLAY_MIN_SCORE: 0.6,
} as const;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const dist3 = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Jarak ujung ibu jari–telunjuk relatif terhadap panjang telapak (tidak bergantung jarak ke kamera). */
export function pinchRatio(frame: HandFrame): number {
  const world = frame.worldLandmarks;
  if (world && world.length >= 21) {
    return dist3(world[4], world[8]) / Math.max(dist3(world[0], world[9]), 1e-6);
  }
  const l = frame.landmarks;
  const d = (a: Point2, b: Point2) => Math.hypot((a.x - b.x) * frame.aspect, a.y - b.y);
  return d(l[4], l[8]) / Math.max(d(l[0], l[9]), 1e-6);
}

/** Ujung telunjuk ke pangkalnya, relatif terhadap panjang telapak: kecil = telunjuk terlipat. */
export function indexReach(frame: HandFrame): number {
  const world = frame.worldLandmarks;
  if (world && world.length >= 21) {
    return dist3(world[8], world[5]) / Math.max(dist3(world[0], world[9]), 1e-6);
  }
  const l = frame.landmarks;
  const d = (a: Point2, b: Point2) => Math.hypot((a.x - b.x) * frame.aspect, a.y - b.y);
  return d(l[8], l[5]) / Math.max(d(l[0], l[9]), 1e-6);
}

/** Ujung telunjuk, dicerminkan dan dipetakan dari area nyaman ke layar (0–1). */
export function pointerFromLandmarks(landmarks: readonly Point2[]): Point2 {
  const { left, right, top, bottom } = HAND_CONFIG.ZONE;
  const tip = landmarks[8];
  return {
    x: clamp01((1 - tip.x - left) / (right - left)),
    y: clamp01((tip.y - top) / (bottom - top)),
  };
}

const palmY = (landmarks: readonly Point2[]) =>
  (landmarks[0].y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5;

const EMPTY: Omit<HandOutput, 'gesture'> = {
  pointer: null,
  pinchStrength: 0,
  pinchRatio: null,
  pinching: false,
  click: null,
  grabbing: false,
  scroll: 0,
  command: null,
};

export class HandInteraction {
  private readonly pointerX = new OneEuroFilter(HAND_CONFIG.POINTER_FILTER);
  private readonly pointerY = new OneEuroFilter(HAND_CONFIG.POINTER_FILTER);
  private readonly palm = new OneEuroFilter(HAND_CONFIG.PALM_FILTER);

  private lastTime: number | null = null;
  private pointer: Point2 | null = null;
  private frozen: Point2 | null = null;

  private pinching = false;
  private pinchSince: number | null = null;
  private pinchClicked = false;
  private lastClick = -Infinity;

  private grabbing = false;
  private fistSince: number | null = null;
  private openSince: number | null = null;
  private lastPalmY = 0;
  private velocity = 0; // tinggi layar per detik

  private heldGesture = 'None';
  private heldSince = 0;
  private heldFired = false;
  private lastCommand: Record<string, number> = {};

  reset(): void {
    this.pointerX.reset();
    this.pointerY.reset();
    this.palm.reset();
    this.lastTime = null;
    this.pointer = null;
    this.frozen = null;
    this.pinching = false;
    this.pinchSince = null;
    this.pinchClicked = false;
    this.grabbing = false;
    this.fistSince = null;
    this.openSince = null;
    this.velocity = 0;
    this.heldGesture = 'None';
    this.heldFired = false;
  }

  /** Satu frame kamera. `frame` null = tangan tidak terlihat. */
  update(frame: HandFrame | null, time: number): HandOutput {
    const dt = this.lastTime === null ? 0 : Math.max(0, time - this.lastTime) / 1000;
    this.lastTime = time;

    if (!frame) {
      this.pointerX.reset();
      this.pointerY.reset();
      this.pointer = null;
      this.frozen = null;
      this.pinching = false;
      this.pinchSince = null;
      this.grabbing = false;
      this.fistSince = null;
      this.openSince = null;
      this.heldGesture = 'None';
      this.heldFired = false;
      // Gulir lanjutan boleh selesai walau tangan sudah turun.
      return { ...EMPTY, scroll: this.coast(dt), gesture: 'None' };
    }

    const out: HandOutput = { ...EMPTY, gesture: 'None' };
    // Kepalan sungguhan: label model DAN telunjuk terlipat (bukan cubit dengan jari lain menekuk).
    const fist =
      frame.gesture === 'Closed_Fist' &&
      frame.gestureScore >= HAND_CONFIG.GRAB_MIN_SCORE &&
      indexReach(frame) < HAND_CONFIG.INDEX_CURLED_BELOW;

    // ── Pointer ──
    const raw = pointerFromLandmarks(frame.landmarks);
    const filtered = { x: this.pointerX.filter(raw.x, time), y: this.pointerY.filter(raw.y, time) };

    // ── Pinch (tidak saat mengepal: ibu jari di samping telunjuk bukan cubitan) ──
    const ratio = pinchRatio(frame);
    out.pinchRatio = ratio;
    const { PINCH_OPEN, PINCH_ENTER, PINCH_EXIT } = HAND_CONFIG;
    out.pinchStrength = this.grabbing || fist ? 0 : clamp01((PINCH_OPEN - ratio) / (PINCH_OPEN - PINCH_ENTER));

    if (this.grabbing || fist) {
      this.pinching = false;
      this.pinchSince = null;
    } else if (!this.pinching && ratio < PINCH_ENTER) {
      this.pinching = true;
      this.pinchSince = time;
      this.pinchClicked = false;
    } else if (this.pinching && ratio > PINCH_EXIT) {
      this.pinching = false;
      this.pinchSince = null;
    }

    // Pointer membeku saat jari mendekat, supaya klik jatuh di tempat yang ditunjuk.
    const freeze = this.pinching || out.pinchStrength >= HAND_CONFIG.FREEZE_AT || this.grabbing;
    if (!freeze || !this.frozen) this.frozen = filtered;
    this.pointer = freeze ? this.frozen : filtered;
    out.pointer = this.pointer;
    out.pinching = this.pinching;

    if (
      this.pinching &&
      !this.pinchClicked &&
      this.pinchSince !== null &&
      time - this.pinchSince >= HAND_CONFIG.PINCH_CONFIRM_MS &&
      time - this.lastClick >= HAND_CONFIG.CLICK_COOLDOWN_MS
    ) {
      this.pinchClicked = true;
      this.lastClick = time;
      out.click = this.pointer;
    }

    // ── Kepal lalu geser ──
    const y = this.palm.filter(palmY(frame.landmarks), time);
    if (fist) {
      this.openSince = null;
      this.fistSince ??= time;
      if (!this.grabbing && time - this.fistSince >= HAND_CONFIG.GRAB_HOLD_MS) {
        this.grabbing = true;
        this.velocity = 0;
        this.lastPalmY = y;
      }
    } else {
      this.fistSince = null;
      if (this.grabbing) {
        this.openSince ??= time;
        if (time - this.openSince >= HAND_CONFIG.GRAB_RELEASE_MS) {
          this.grabbing = false; // velocity tetap: gulir lanjutan
          this.openSince = null;
        }
      }
    }

    if (this.grabbing && fist) {
      // Tangan naik (y mengecil) = halaman ikut terangkat = gulir ke bawah, seperti layar sentuh.
      const scroll = (this.lastPalmY - y) * HAND_CONFIG.GRAB_GAIN;
      this.lastPalmY = y;
      if (dt > 0) this.velocity = 0.6 * this.velocity + 0.4 * (scroll / dt);
      out.scroll = scroll;
    } else if (!this.grabbing) {
      out.scroll = this.coast(dt);
    }
    out.grabbing = this.grabbing;

    // ── Perintah: sekali per gestur ditahan ──
    // Cubit yang dilabeli kepalan oleh model ditampilkan sebagai tunjuk, bukan kepalan.
    const label = frame.gesture === 'Closed_Fist' && !fist ? 'None' : frame.gesture;
    const gesture = frame.gestureScore >= HAND_CONFIG.DISPLAY_MIN_SCORE ? label : 'None';
    if (gesture !== this.heldGesture) {
      this.heldGesture = gesture;
      this.heldSince = time;
      this.heldFired = false;
    }
    const rule = HAND_CONFIG.COMMANDS[gesture as HandCommand];
    if (
      rule &&
      !this.grabbing &&
      !this.pinching &&
      !this.heldFired &&
      frame.gestureScore >= rule.score &&
      time - this.heldSince >= rule.holdMs &&
      time - (this.lastCommand[gesture] ?? -Infinity) >= HAND_CONFIG.COMMAND_COOLDOWN_MS
    ) {
      this.heldFired = true;
      this.lastCommand[gesture] = time;
      out.command = gesture as HandCommand;
    }
    out.gesture = this.grabbing ? 'Closed_Fist' : gesture;
    return out;
  }

  /** Gulir lanjutan setelah kepalan dilepas: melambat sampai berhenti. */
  private coast(dt: number): number {
    if (this.velocity === 0 || dt === 0) return 0;
    const scroll = this.velocity * dt;
    this.velocity *= Math.exp((-dt * 1000) / HAND_CONFIG.INERTIA_TAU_MS);
    if (Math.abs(this.velocity) < HAND_CONFIG.INERTIA_MIN_SPEED) this.velocity = 0;
    return scroll;
  }
}
