// Filter 1€ (One Euro): penghalus sinyal yang adaptif (Casiez, Roussel & Vogel, CHI 2012,
// https://cristal.univ-lille.fr/~casiez/1euro). Saat tangan diam, potongan frekuensinya rendah
// sehingga getaran hilang; saat tangan bergerak cepat, potongannya naik sehingga tidak terlambat.

const smoothingFactor = (cutoffHz: number, dtSec: number) => {
  const tau = 1 / (2 * Math.PI * cutoffHz);
  return 1 / (1 + tau / dtSec);
};

export interface OneEuroOptions {
  /** Potongan saat diam (Hz): makin kecil makin halus, makin lambat. */
  minCutoff: number;
  /** Seberapa cepat potongan naik mengikuti kecepatan: makin besar makin sigap. */
  beta: number;
  /** Potongan untuk menghaluskan turunan (kecepatan). */
  dCutoff?: number;
}

export class OneEuroFilter {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private x: number | null = null;
  private dx = 0;
  private lastTime = 0;

  constructor({ minCutoff, beta, dCutoff = 1 }: OneEuroOptions) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  /** Nilai tersaring untuk `value` pada waktu `timeMs`. */
  filter(value: number, timeMs: number): number {
    if (this.x === null) {
      this.x = value;
      this.lastTime = timeMs;
      return value;
    }
    const dt = Math.max((timeMs - this.lastTime) / 1000, 1e-3);
    this.lastTime = timeMs;

    const rawDx = (value - this.x) / dt;
    this.dx += smoothingFactor(this.dCutoff, dt) * (rawDx - this.dx);

    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    this.x += smoothingFactor(cutoff, dt) * (value - this.x);
    return this.x;
  }

  reset(): void {
    this.x = null;
    this.dx = 0;
  }
}
