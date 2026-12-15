import { describe, expect, it } from 'vitest';
import { HAND_CONFIG, HandInteraction, indexReach, pinchRatio, pointerFromLandmarks, type HandFrame, type Point3 } from './handInteraction';

interface HandPose {
  /** Index fingertip in camera coordinates (not mirrored). */
  tip?: { x: number; y: number };
  /** Palm height in the camera image (0 top – 1 bottom). */
  palmY?: number;
  /** Thumb–index fingertip distance in centimetres (palm is 9 cm). */
  pinchCm?: number;
  gesture?: string;
  score?: number;
  /** Index finger folded into the palm (a real fist). Defaults to true for a Closed_Fist label. */
  curled?: boolean;
}

/** A synthetic hand: image landmarks for the pointer and palm, world landmarks for the pinch. */
function hand({ tip = { x: 0.5, y: 0.4 }, palmY = 0.6, pinchCm = 8, gesture = 'None', score = 0.9, curled = gesture === 'Closed_Fist' }: HandPose = {}): HandFrame {
  const image: Point3[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: palmY, z: 0 }));
  image[8] = { x: tip.x, y: tip.y, z: 0 };
  image[4] = { x: tip.x + 0.05, y: tip.y + 0.05, z: 0 };
  const world: Point3[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  world[0] = { x: 0, y: 0.045, z: 0 };
  world[9] = { x: 0, y: -0.045, z: 0 }; // palm length 9 cm
  // Index base (5) at the origin; the tip 2 cm from it when folded into the palm, 8 cm when reaching.
  const tipY = curled ? -0.02 : -0.08;
  world[8] = { x: 0, y: tipY, z: 0 };
  world[4] = { x: pinchCm / 100, y: tipY, z: 0 };
  return { landmarks: image, worldLandmarks: world, gesture, gestureScore: score, aspect: 4 / 3 };
}

/** Feeds frames 33 ms apart (30 fps) and returns every output. */
function run(interaction: HandInteraction, frames: (HandFrame | null)[], start = 0) {
  return frames.map((frame, i) => interaction.update(frame, start + i * 33));
}

const repeat = <T,>(value: T, times: number) => Array.from({ length: times }, () => value);

describe('pointer', () => {
  it('mirrors the camera and maps the comfortable middle of the image to the whole screen', () => {
    // Camera x 0.85 = the user's left, mirrored → left edge of the screen.
    const corner = (x: number, y: number) => {
      const p = pointerFromLandmarks(hand({ tip: { x, y } }).landmarks);
      return [Number(p.x.toFixed(6)), Number(p.y.toFixed(6))];
    };
    expect(corner(0.85, 0.1)).toEqual([0, 0]);
    expect(corner(0.15, 0.7)).toEqual([1, 1]);
    const middle = pointerFromLandmarks(hand({ tip: { x: 0.5, y: 0.4 } }).landmarks);
    expect(middle.x).toBeCloseTo(0.5);
    expect(middle.y).toBeCloseTo(0.5);
    // Beyond the zone it stays on the screen.
    expect(corner(0.98, 0.95)).toEqual([0, 1]);
  });

  it('disappears when the hand is not seen', () => {
    const interaction = new HandInteraction();
    const [, lost] = run(interaction, [hand(), null]);
    expect(lost.pointer).toBeNull();
  });
});

describe('pinch', () => {
  it('measures the pinch relative to the hand, whatever its distance to the camera', () => {
    expect(pinchRatio(hand({ pinchCm: 1.8 }))).toBeCloseTo(0.2);
    expect(pinchRatio(hand({ pinchCm: 8.1 }))).toBeCloseTo(0.9);
  });

  it('clicks once, where the finger pointed before the fingers closed', () => {
    const interaction = new HandInteraction();
    // Point at the middle, then close the fingers while the fingertip drifts down (as it does).
    const outputs = run(interaction, [
      ...repeat(hand({ tip: { x: 0.5, y: 0.4 } }), 10),
      hand({ tip: { x: 0.5, y: 0.43 }, pinchCm: 5 }),
      hand({ tip: { x: 0.5, y: 0.46 }, pinchCm: 3 }),
      ...repeat(hand({ tip: { x: 0.5, y: 0.48 }, pinchCm: 1.5 }), 6),
    ]);
    const clicks = outputs.filter((o) => o.click);
    expect(clicks).toHaveLength(1);
    expect(Math.abs(clicks[0].click!.y - 0.5)).toBeLessThan(0.06); // not the drifted 0.63
    expect(outputs.at(-1)!.pinching).toBe(true);
    expect(outputs.at(-1)!.pinchStrength).toBe(1);
  });

  it('clicks when the fingers touch even if the 3D estimate keeps them ~3.5 cm apart', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [...repeat(hand(), 5), ...repeat(hand({ pinchCm: 3.5 }), 5)]); // ratio ≈ 0.39
    expect(outputs.filter((o) => o.click)).toHaveLength(1);
    expect(outputs.at(-1)!.pinchRatio).toBeCloseTo(0.39, 2);
  });

  it('needs the fingers to open clearly before the next click (hysteresis)', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [
      ...repeat(hand({ pinchCm: 1.5 }), 5),
      ...repeat(hand({ pinchCm: 4.5 }), 5), // ratio 0.5: not open enough to end the pinch
      ...repeat(hand({ pinchCm: 1.5 }), 5),
    ]);
    expect(outputs.filter((o) => o.click)).toHaveLength(1);

    const again = run(interaction, [...repeat(hand({ pinchCm: 6 }), 15), ...repeat(hand({ pinchCm: 1.5 }), 5)], 1000);
    expect(again.filter((o) => o.click)).toHaveLength(1);
  });

  it('ignores a single misread frame', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [...repeat(hand(), 5), hand({ pinchCm: 1.5 }), ...repeat(hand(), 5)]);
    expect(outputs.some((o) => o.click)).toBe(false);
  });

  it('does not treat a fist (thumb against the folded index) as a pinch', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, repeat(hand({ pinchCm: 1.5, gesture: 'Closed_Fist', score: 0.9 }), 10));
    expect(outputs.some((o) => o.click || o.pinching)).toBe(false);
  });

  it('still clicks when the model labels a pinch "Closed_Fist" (other fingers curled, index reaching)', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [
      ...repeat(hand(), 5),
      ...repeat(hand({ pinchCm: 2, gesture: 'Closed_Fist', score: 0.9, curled: false }), 15),
    ]);
    expect(outputs.filter((o) => o.click)).toHaveLength(1);
    expect(outputs.some((o) => o.grabbing)).toBe(false);
    expect(outputs.at(-1)!.gesture).toBe('None');
  });

  it('tells a folded index from a reaching one', () => {
    expect(indexReach(hand({ curled: true }))).toBeLessThan(HAND_CONFIG.INDEX_CURLED_BELOW);
    expect(indexReach(hand({ curled: false }))).toBeGreaterThan(HAND_CONFIG.INDEX_CURLED_BELOW);
  });
});

describe('fist and drag', () => {
  const fist = (palmY: number) => hand({ palmY, gesture: 'Closed_Fist', score: 0.9 });

  it('grabs after a short hold; moving the hand up scrolls down the page, and down scrolls up', () => {
    const interaction = new HandInteraction();
    const hold = run(interaction, repeat(fist(0.6), 6));
    expect(hold.at(-1)!.grabbing).toBe(true);

    const up = run(interaction, Array.from({ length: 10 }, (_, i) => fist(0.6 - (i + 1) * 0.02)), 1000);
    const scrolledDown = up.reduce((sum, o) => sum + o.scroll, 0);
    expect(scrolledDown).toBeGreaterThan(0.2); // 0.2 of the camera height × 2.2, minus filter lag

    const down = run(interaction, Array.from({ length: 10 }, (_, i) => fist(0.4 + (i + 1) * 0.02)), 2000);
    expect(down.reduce((sum, o) => sum + o.scroll, 0)).toBeLessThan(-0.2);
  });

  it('keeps the pointer still while grabbing', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [
      ...repeat(hand({ tip: { x: 0.5, y: 0.4 } }), 5),
      ...Array.from({ length: 10 }, (_, i) => hand({ tip: { x: 0.5, y: 0.4 - i * 0.02 }, palmY: 0.6 - i * 0.02, gesture: 'Closed_Fist' })),
    ]);
    const during = outputs.slice(10).map((o) => o.pointer!.y);
    expect(Math.max(...during) - Math.min(...during)).toBeLessThan(0.01);
  });

  it('coasts after release and comes to a stop', () => {
    const interaction = new HandInteraction();
    run(interaction, repeat(fist(0.6), 6));
    run(interaction, Array.from({ length: 6 }, (_, i) => fist(0.6 - (i + 1) * 0.04)), 1000);
    const after = run(interaction, repeat(hand(), 60), 2000);
    expect(after.slice(0, 6).some((o) => o.grabbing)).toBe(true); // release needs 200 ms of open hand
    const coasting = after.filter((o) => !o.grabbing);
    expect(coasting[0].scroll).toBeGreaterThan(0);
    expect(coasting.at(-1)!.scroll).toBe(0);
  });

  it('does not start a grab on a low-confidence fist', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, repeat(hand({ gesture: 'Closed_Fist', score: 0.5 }), 10));
    expect(outputs.some((o) => o.grabbing)).toBe(false);
  });
});

describe('commands', () => {
  it('fires thumbs-up once per gesture, not over and over while held', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, repeat(hand({ gesture: 'Thumb_Up', score: 0.8 }), 60)); // 2 s
    expect(outputs.filter((o) => o.command === 'Thumb_Up')).toHaveLength(1);
    const firstAt = outputs.findIndex((o) => o.command);
    expect(firstAt * 33).toBeGreaterThanOrEqual(HAND_CONFIG.COMMANDS.Thumb_Up.holdMs);
  });

  it('fires again after the hand changes gesture and the cooldown passes', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, [
      ...repeat(hand({ gesture: 'Thumb_Up', score: 0.9 }), 15),
      ...repeat(hand({ gesture: 'Open_Palm', score: 0.9 }), 40),
      ...repeat(hand({ gesture: 'Thumb_Up', score: 0.9 }), 15),
    ]);
    expect(outputs.filter((o) => o.command === 'Thumb_Up')).toHaveLength(2);
  });

  it('does nothing for the victory sign any more', () => {
    const interaction = new HandInteraction();
    const outputs = run(interaction, repeat(hand({ gesture: 'Victory', score: 0.95 }), 60));
    expect(outputs.some((o) => o.command)).toBe(false);
  });

  it('ignores weak or brief gestures', () => {
    const interaction = new HandInteraction();
    const weak = run(interaction, repeat(hand({ gesture: 'Thumb_Up', score: 0.5 }), 30));
    expect(weak.some((o) => o.command)).toBe(false);
    const brief = run(interaction, [...repeat(hand({ gesture: 'Thumb_Up', score: 0.9 }), 3), ...repeat(hand(), 10)], 2000);
    expect(brief.some((o) => o.command)).toBe(false);
  });
});
