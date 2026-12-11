import { describe, expect, it } from 'vitest';
import { faceWidth, isFaceTooClose } from './faceMetrics';

/** 478 landmarks in the middle of the image, with the cheeks set to the given x positions. */
function face(leftX: number, rightX: number) {
  const points = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  points[234] = { x: leftX, y: 0.5 };
  points[454] = { x: rightX, y: 0.5 };
  return points;
}

describe('face size', () => {
  it('measures the face width as a share of the image', () => {
    expect(faceWidth(face(0.35, 0.65))).toBeCloseTo(0.3);
    expect(faceWidth([])).toBeNull();
  });

  it('warns only when the face fills most of the image', () => {
    expect(isFaceTooClose(face(0.3, 0.7))).toBe(false); // ~50 cm: about a third to a half
    expect(isFaceTooClose(face(0.1, 0.9))).toBe(true); // very close
    expect(isFaceTooClose([])).toBe(false);
  });
});
