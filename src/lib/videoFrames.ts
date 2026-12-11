// Panggil `callback` untuk tiap frame kamera yang baru. requestVideoFrameCallback (didukung
// browser modern) hanya berbunyi saat ada frame baru, jadi model tidak dijalankan dua kali pada
// gambar yang sama; browser lama memakai requestAnimationFrame.

type FrameVideo = Pick<HTMLVideoElement, 'currentTime'> & {
  requestVideoFrameCallback?: (callback: () => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
};

interface FrameScheduler {
  requestAnimationFrame(callback: () => void): number;
  cancelAnimationFrame(handle: number): void;
}

/** Mulai memanggil `callback(now)` tiap frame video baru. Mengembalikan fungsi untuk berhenti. */
export function onEachVideoFrame(
  video: FrameVideo,
  callback: (now: number) => void,
  scheduler: FrameScheduler = window,
  clock: () => number = () => performance.now()
): () => void {
  let stopped = false;
  let handle = 0;
  let lastTime = -1;

  if (typeof video.requestVideoFrameCallback === 'function') {
    const step = () => {
      if (stopped) return;
      callback(clock());
      if (!stopped) handle = video.requestVideoFrameCallback!(step);
    };
    handle = video.requestVideoFrameCallback(step);
    return () => {
      stopped = true;
      video.cancelVideoFrameCallback?.(handle);
    };
  }

  const step = () => {
    if (stopped) return;
    if (video.currentTime !== lastTime) {
      lastTime = video.currentTime;
      callback(clock());
    }
    if (!stopped) handle = scheduler.requestAnimationFrame(step);
  };
  handle = scheduler.requestAnimationFrame(step);
  return () => {
    stopped = true;
    scheduler.cancelAnimationFrame(handle);
  };
}
