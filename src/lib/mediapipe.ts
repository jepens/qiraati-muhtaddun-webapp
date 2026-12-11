// Pemuat MediaPipe Tasks Vision untuk Smart Mode.
//
// WASM dan model disajikan dari situs ini sendiri (bukan jsDelivr/Google): versinya selalu sama
// dengan paket npm yang terpasang, tidak ada permintaan ke pihak ketiga, dan service worker
// menyimpannya sehingga Smart Mode tetap jalan setelah sekali diunduh.
// - WASM: disalin dari node_modules saat build ke /mediapipe/<versi>/wasm (plugin di vite.config.ts).
// - Model: public/mediapipe/models, salinan resmi dari storage.googleapis.com/mediapipe-models
//   (Apache-2.0, lihat NOTICE.txt di folder itu):
//     face_landmarker/float16/1     3.758.596 B  sha256 64184e22…0bc9ff
//     gesture_recognizer/float16/1  8.373.440 B  sha256 97952348…2b0482
//
// Versi dipaku 0.10.35: versi 1.x mengirim statistik pemakaian ke Google tiap 60 detik.

declare const __MEDIAPIPE_VERSION__: string;

export const MEDIAPIPE_VERSION = __MEDIAPIPE_VERSION__;
export const MEDIAPIPE_WASM_PATH = `/mediapipe/${MEDIAPIPE_VERSION}/wasm`;
export const MEDIAPIPE_MODELS = {
  face: '/mediapipe/models/face_landmarker-v1.task',
  gesture: '/mediapipe/models/gesture_recognizer-v1.task',
} as const;

type TasksVision = typeof import('@mediapipe/tasks-vision');
type WasmFileset = Awaited<ReturnType<TasksVision['FilesetResolver']['forVisionTasks']>>;

let visionPromise: Promise<{ mp: TasksVision; fileset: WasmFileset }> | null = null;

/** Modul dan WASM dimuat sekali per halaman, dipakai bersama mode wajah dan tangan. */
export function loadVision(): Promise<{ mp: TasksVision; fileset: WasmFileset }> {
  if (!visionPromise) {
    const loading = (async () => {
      const mp = await import('@mediapipe/tasks-vision');
      const fileset = await mp.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_PATH);
      return { mp, fileset };
    })();
    // Gagal (mis. offline): izinkan coba lagi pada kesempatan berikutnya.
    loading.catch(() => {
      if (visionPromise === loading) visionPromise = null;
    });
    visionPromise = loading;
  }
  return visionPromise;
}

/** Coba GPU dulu; bila tidak didukung perangkat (mis. WebGL2 tidak ada), pakai CPU. */
export async function withGpuFallback<T>(create: (delegate: 'GPU' | 'CPU') => Promise<T>): Promise<T> {
  try {
    return await create('GPU');
  } catch (gpuError) {
    console.warn('[SmartMode] GPU tidak tersedia, memakai CPU:', gpuError);
    return create('CPU');
  }
}

export const MODEL_ERROR_MESSAGE =
  'Model Smart Mode gagal dimuat. Periksa koneksi internet Anda, lalu buka Smart Mode lagi.';

/** Pesan yang bisa ditindaklanjuti pengguna, bukan teks bahasa Inggris dari browser. */
export function cameraErrorMessage(error: unknown): string {
  const name = error instanceof Error || (typeof DOMException !== 'undefined' && error instanceof DOMException)
    ? (error as { name: string }).name
    : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'Izin kamera ditolak. Izinkan kamera untuk situs ini di pengaturan browser, lalu buka Smart Mode lagi.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'Kamera depan tidak ditemukan di perangkat ini.';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu buka Smart Mode lagi.';
    case 'CameraUnsupported':
      return 'Browser ini tidak mendukung kamera untuk situs web. Coba buka di Chrome atau Safari terbaru.';
    default:
      return 'Kamera tidak bisa dibuka. Muat ulang halaman, lalu coba lagi.';
  }
}

/** getUserMedia untuk kamera depan; melempar galat bernama bila browser tidak mendukungnya. */
export function openFrontCamera(video: MediaTrackConstraints): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    const unsupported = new Error('getUserMedia tidak tersedia');
    unsupported.name = 'CameraUnsupported';
    return Promise.reject(unsupported);
  }
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', ...video }, audio: false });
}

/** Angka debug Smart Mode hanya tampil bila diminta: ?smartdebug=1 atau localStorage smartmode-debug=1. */
export function isSmartModeDebug(): boolean {
  try {
    return new URLSearchParams(window.location.search).has('smartdebug') || localStorage.getItem('smartmode-debug') === '1';
  } catch {
    return false;
  }
}
