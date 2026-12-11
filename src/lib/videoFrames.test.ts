import { describe, expect, it } from 'vitest';
import { onEachVideoFrame } from './videoFrames';

/** A fake clock-driven scheduler: run() fires the queued callbacks once. */
function fakeScheduler() {
  let queue = new Map<number, () => void>();
  let next = 1;
  return {
    requestAnimationFrame(callback: () => void) {
      const handle = next++;
      queue.set(handle, callback);
      return handle;
    },
    cancelAnimationFrame(handle: number) {
      queue.delete(handle);
    },
    run() {
      const due = queue;
      queue = new Map();
      due.forEach((callback) => callback());
    },
  };
}

describe('onEachVideoFrame', () => {
  it('uses requestVideoFrameCallback when the browser has it, and stops cleanly', () => {
    const frames = fakeScheduler();
    const video = {
      currentTime: 0,
      requestVideoFrameCallback: frames.requestAnimationFrame,
      cancelVideoFrameCallback: frames.cancelAnimationFrame,
    };
    let calls = 0;
    const stop = onEachVideoFrame(video, () => calls++, fakeScheduler(), () => 1);
    frames.run();
    frames.run();
    expect(calls).toBe(2);
    stop();
    frames.run();
    expect(calls).toBe(2);
  });

  it('falls back to animation frames and skips frames that did not change', () => {
    const scheduler = fakeScheduler();
    const video = { currentTime: 0 };
    let calls = 0;
    const stop = onEachVideoFrame(video, () => calls++, scheduler, () => 1);
    scheduler.run(); // new frame (time 0 vs -1)
    scheduler.run(); // same frame
    video.currentTime = 0.04;
    scheduler.run(); // new frame
    expect(calls).toBe(2);
    stop();
    video.currentTime = 0.08;
    scheduler.run();
    expect(calls).toBe(2);
  });
});
