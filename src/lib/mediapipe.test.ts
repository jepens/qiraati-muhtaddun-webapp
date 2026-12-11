import { describe, expect, it } from 'vitest';
import { MEDIAPIPE_MODELS, MEDIAPIPE_VERSION, MEDIAPIPE_WASM_PATH, cameraErrorMessage, withGpuFallback } from './mediapipe';
import pkg from '../../package.json';

const named = (name: string) => Object.assign(new Error(name), { name });

describe('MediaPipe assets', () => {
  it('serves WASM of exactly the installed package version, from this site', () => {
    expect(MEDIAPIPE_VERSION).toBe(pkg.dependencies['@mediapipe/tasks-vision']);
    expect(MEDIAPIPE_WASM_PATH).toBe(`/mediapipe/${MEDIAPIPE_VERSION}/wasm`);
    for (const path of Object.values(MEDIAPIPE_MODELS)) expect(path).toMatch(/^\/mediapipe\/models\/.+\.task$/);
  });

  it('pins a version without the 1.x usage telemetry', () => {
    expect(MEDIAPIPE_VERSION).toMatch(/^0\.10\.\d+$/);
  });
});

describe('cameraErrorMessage', () => {
  it('turns browser camera errors into Indonesian guidance', () => {
    expect(cameraErrorMessage(named('NotAllowedError'))).toContain('Izin kamera ditolak');
    expect(cameraErrorMessage(named('NotFoundError'))).toContain('tidak ditemukan');
    expect(cameraErrorMessage(named('OverconstrainedError'))).toContain('tidak ditemukan');
    expect(cameraErrorMessage(named('NotReadableError'))).toContain('dipakai aplikasi lain');
    expect(cameraErrorMessage(named('CameraUnsupported'))).toContain('tidak mendukung kamera');
    expect(cameraErrorMessage(named('WeirdError'))).toContain('Muat ulang');
    expect(cameraErrorMessage('not an error')).toContain('Muat ulang');
  });
});

describe('withGpuFallback', () => {
  it('uses the GPU when it works, the CPU when it does not', async () => {
    await expect(withGpuFallback(async (delegate) => delegate)).resolves.toBe('GPU');
    const tried: string[] = [];
    const result = await withGpuFallback(async (delegate) => {
      tried.push(delegate);
      if (delegate === 'GPU') throw new Error('no WebGL2');
      return 'ok';
    });
    expect(result).toBe('ok');
    expect(tried).toEqual(['GPU', 'CPU']);
  });
});
