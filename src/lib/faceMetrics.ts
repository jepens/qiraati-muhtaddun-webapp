// Ukuran wajah dari landmark FaceLandmarker (koordinat 0–1 terhadap gambar kamera).
//
// "Terlalu dekat" dulu memakai nilai z hidung, padahal z di MediaPipe adalah kedalaman relatif
// terhadap pusat wajah, bukan jarak ke kamera. Lebar wajah di gambar lebih jujur: makin dekat,
// makin lebar. Landmark 234 dan 454 adalah tepi pipi kiri dan kanan.

interface Point {
  x: number;
  y: number;
}

const LEFT_CHEEK = 234;
const RIGHT_CHEEK = 454;

/** Wajah yang memenuhi lebih dari ini dari lebar gambar dianggap terlalu dekat ke kamera. */
export const FACE_TOO_CLOSE_WIDTH = 0.65;

/** Lebar wajah sebagai bagian dari lebar gambar (0–1), atau null bila landmark tidak lengkap. */
export function faceWidth(landmarks: readonly Point[]): number | null {
  const left = landmarks[LEFT_CHEEK];
  const right = landmarks[RIGHT_CHEEK];
  if (!left || !right) return null;
  return Math.hypot(right.x - left.x, right.y - left.y);
}

export function isFaceTooClose(landmarks: readonly Point[], threshold = FACE_TOO_CLOSE_WIDTH): boolean {
  const width = faceWidth(landmarks);
  return width !== null && width > threshold;
}
