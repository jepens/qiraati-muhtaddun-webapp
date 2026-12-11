import { useEffect, useRef, useState, useCallback, type RefObject, type MutableRefObject } from 'react';
// Type-only import: keeps @mediapipe/tasks-vision out of the bundle. The runtime module
// is loaded on first enable (lib/mediapipe.ts).
import type { FaceLandmarker } from '@mediapipe/tasks-vision';
import {
    MEDIAPIPE_MODELS,
    MODEL_ERROR_MESSAGE,
    cameraErrorMessage,
    loadVision,
    openFrontCamera,
    withGpuFallback,
} from '@/lib/mediapipe';
import { createValueStore, type ValueStore } from '@/lib/valueStore';
import { onEachVideoFrame } from '@/lib/videoFrames';
import { isFaceTooClose } from '@/lib/faceMetrics';

interface UseFaceScrollProps {
    onScroll: (speed: number) => void;
    enabled: boolean;
}

interface UseFaceScrollReturn {
    videoRef: RefObject<HTMLVideoElement>;
    isReady: boolean;
    error: string | null;
    isFaceLost: boolean;
    isTooClose: boolean;
    /**
     * Normalized head position: -1 (full up) to +1 (full down), 0 = neutral/deadzone.
     * A store, not state: it changes every camera frame, and only the small indicator reads it.
     */
    headPositionStore: ValueStore<number>;
    debugRefs: {
        ratio: MutableRefObject<number>;
        speed: MutableRefObject<number>;
    };
}

// ─── Mobile Detection ───
const isMobileDevice = () => {
    if (typeof window === 'undefined') return false;
    return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        || ('ontouchstart' in window && window.innerWidth < 768);
};

// ─── EMA Smoothing Helper ───
class EMASmooth {
    private value: number;
    private alpha: number;

    constructor(alpha = 0.15, initialValue = 0.5) {
        this.alpha = alpha;
        this.value = initialValue;
    }

    update(raw: number): number {
        this.value = this.alpha * raw + (1 - this.alpha) * this.value;
        return this.value;
    }

    reset(value = 0.5) {
        this.value = value;
    }

    get current() { return this.value; }
}

// ─── Configuration Constants ───
const CONFIG = {
    CALIBRATION_COUNT: 20,
    DEADZONE: 0.06,                    // Normalized Y threshold (docs: 0.05–0.1)
    SENSITIVITY_MOBILE: 35,
    SENSITIVITY_DESKTOP: 50,
    EMA_ALPHA_MOBILE: 0.12,            // Smoother on mobile (docs: 0.1–0.2)
    EMA_ALPHA_DESKTOP: 0.18,
    FACE_LOST_TIMEOUT_MS: 1000,        // Auto-stop after 1s without face
    BASE_SCROLL_SPEED: 1.5,            // Minimum speed when outside deadzone
    MAX_SCROLL_SPEED: 25,              // Cap max scroll speed
    /** The indicator moves in steps of 1/20: finer changes are invisible and only cost renders. */
    POSITION_STEPS: 20,
    /** After this many failed frames in a row (e.g. the GPU context was lost), stop and recover. */
    MAX_FRAME_ERRORS: 5,
} as const;

const FRAME_ERROR_MESSAGE = 'Smart Mode berhenti karena kamera atau grafis perangkat bermasalah. Tutup Smart Mode, lalu buka lagi.';

export const useFaceScroll = ({ onScroll, enabled }: UseFaceScrollProps): UseFaceScrollReturn => {
    const [isReady, setIsReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isFaceLost, setIsFaceLost] = useState(false);
    const [isTooClose, setIsTooClose] = useState(false);
    const [headPositionStore] = useState(() => createValueStore(0));

    const videoRef = useRef<HTMLVideoElement>(null);
    const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
    const stopLoopRef = useRef<(() => void) | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const debugRatioRef = useRef<number>(0);
    const debugSpeedRef = useRef<number>(0);
    const frameErrorsRef = useRef(0);
    // Set when the landmarker had to be dropped; the next enable creates a new one.
    const needsInitRef = useRef(true);

    // ─── Refs for mutable values (prevents stale closures & re-creation cascade) ───
    const onScrollRef = useRef(onScroll);
    const enabledRef = useRef(enabled);
    const isReadyRef = useRef(isReady);

    useEffect(() => { onScrollRef.current = onScroll; }, [onScroll]);
    useEffect(() => { enabledRef.current = enabled; }, [enabled]);
    useEffect(() => { isReadyRef.current = isReady; }, [isReady]);

    // ─── Mobile Optimization Refs ───
    const isMobile = useRef(isMobileDevice());
    const smoother = useRef(new EMASmooth(
        isMobile.current ? CONFIG.EMA_ALPHA_MOBILE : CONFIG.EMA_ALPHA_DESKTOP,
        0.5
    ));
    const lastDetectTimeRef = useRef<number>(0);

    // ─── Nose-Tip Y Calibration ───
    const calibrationSamples = useRef<number[]>([]);
    const yRefRef = useRef<number | null>(null);       // Neutral Y position
    const isCalibrated = useRef(false);

    // ─── Face-Lost Tracking ───
    const faceLostTimerRef = useRef<number | null>(null);

    // ─── Frame Rate Control ───
    // Mobile: ~12fps, Desktop: ~20fps for face detection
    const targetInterval = isMobile.current ? 83 : 50;

    const resetSession = useCallback(() => {
        calibrationSamples.current = [];
        isCalibrated.current = false;
        yRefRef.current = null;
        smoother.current.reset(0.5);
        frameErrorsRef.current = 0;
        headPositionStore.set(0);
        setIsFaceLost(false);
        setIsTooClose(false);
    }, [headPositionStore]);

    const initializeFaceLandmarker = useCallback(async () => {
        needsInitRef.current = false;
        try {
            const { mp, fileset } = await loadVision();
            const landmarker = await withGpuFallback((delegate) =>
                mp.FaceLandmarker.createFromOptions(fileset, {
                    baseOptions: { modelAssetPath: MEDIAPIPE_MODELS.face, delegate },
                    outputFaceBlendshapes: false,
                    outputFacialTransformationMatrixes: false, // Not needed for nose-tip Y
                    runningMode: 'VIDEO',
                    numFaces: 1,
                })
            );
            faceLandmarkerRef.current = landmarker;
            setError(null);
            setIsReady(true);
        } catch (err) {
            console.error('[FaceScroll] Init error:', err);
            needsInitRef.current = true;
            setError(MODEL_ERROR_MESSAGE);
        }
    }, []);

    // ─── Auto-Calibration ───
    // Collects first N samples of nose-tip Y to determine neutral position
    const calibrate = useCallback((currentY: number) => {
        if (isCalibrated.current) return;

        calibrationSamples.current.push(currentY);

        if (calibrationSamples.current.length >= CONFIG.CALIBRATION_COUNT) {
            // Calculate median as neutral (more robust than mean)
            const sorted = [...calibrationSamples.current].sort((a, b) => a - b);
            const median = sorted[Math.floor(sorted.length / 2)];
            yRefRef.current = median;
            isCalibrated.current = true;
            smoother.current.reset(median);
        }
    }, []);

    // ─── Face-Lost Handler ───
    const handleFaceLost = useCallback(() => {
        if (faceLostTimerRef.current !== null) return; // Already running

        faceLostTimerRef.current = window.setTimeout(() => {
            setIsFaceLost(true);
            headPositionStore.set(0);
            debugSpeedRef.current = 0;
        }, CONFIG.FACE_LOST_TIMEOUT_MS);
    }, [headPositionStore]);

    const handleFaceFound = useCallback(() => {
        if (faceLostTimerRef.current !== null) {
            clearTimeout(faceLostTimerRef.current);
            faceLostTimerRef.current = null;
        }
        setIsFaceLost(false);
    }, []);

    const stopCamera = useCallback(() => {
        stopLoopRef.current?.();
        stopLoopRef.current = null;
        if (streamRef.current) {
            streamRef.current.getTracks().forEach((track) => track.stop());
            streamRef.current = null;
        }
        if (videoRef.current) {
            videoRef.current.onloadeddata = null;
            videoRef.current.srcObject = null;
        }
        if (faceLostTimerRef.current !== null) {
            clearTimeout(faceLostTimerRef.current);
            faceLostTimerRef.current = null;
        }
    }, []);

    // ─── Per-frame detection (called once per new camera frame) ───
    const processFrame = useCallback((now: number) => {
        const video = videoRef.current;
        const faceLandmarker = faceLandmarkerRef.current;
        if (!video || !faceLandmarker || !enabledRef.current) return;
        if (video.paused || video.ended || video.videoWidth === 0 || video.videoHeight === 0) return;

        // ─── Frame Rate Throttle ───
        if (now - lastDetectTimeRef.current < targetInterval) return;
        lastDetectTimeRef.current = now;

        let results: ReturnType<FaceLandmarker['detectForVideo']>;
        try {
            results = faceLandmarker.detectForVideo(video, now);
            frameErrorsRef.current = 0;
        } catch (err) {
            frameErrorsRef.current += 1;
            console.warn('[FaceScroll] Frame error:', err);
            if (frameErrorsRef.current >= CONFIG.MAX_FRAME_ERRORS) {
                // Typically the GPU context was lost (iOS after the app was in the background).
                stopCamera();
                faceLandmarkerRef.current?.close();
                faceLandmarkerRef.current = null;
                needsInitRef.current = true;
                setIsReady(false);
                setError(FRAME_ERROR_MESSAGE);
            }
            return;
        }

        if (!results.faceLandmarks || results.faceLandmarks.length === 0) {
            handleFaceLost();
            return;
        }

        // ─── Face Found ───
        handleFaceFound();

        const landmarks = results.faceLandmarks[0];
        const currentY = landmarks[4].y; // Landmark 4 — nose tip

        setIsTooClose(isFaceTooClose(landmarks));

        // ─── Auto-calibrate with first N frames ───
        calibrate(currentY);
        if (!isCalibrated.current || yRefRef.current === null) return;

        // ─── EMA Smoothing ───
        const smoothedY = smoother.current.update(currentY);
        const deltaY = smoothedY - yRefRef.current;
        debugRatioRef.current = smoothedY;

        // ─── Deadzone & Velocity Calculation ───
        let speed = 0;
        let normalizedPosition: number;

        if (Math.abs(deltaY) > CONFIG.DEADZONE) {
            const direction = deltaY > 0 ? 1 : -1; // +1 = down, -1 = up
            const intensity = Math.abs(deltaY) - CONFIG.DEADZONE;
            const sensitivity = isMobile.current ? CONFIG.SENSITIVITY_MOBILE : CONFIG.SENSITIVITY_DESKTOP;
            speed = direction * Math.min(CONFIG.BASE_SCROLL_SPEED + intensity * sensitivity, CONFIG.MAX_SCROLL_SPEED);
            // Normalized position for the indicator: max useful deltaY is about 0.2.
            normalizedPosition = Math.max(-1, Math.min(1, deltaY / 0.2));
        } else {
            // In deadzone — position is proportional but scaled smaller
            normalizedPosition = (deltaY / CONFIG.DEADZONE) * 0.3;
        }

        debugSpeedRef.current = speed;
        headPositionStore.set(Math.round(normalizedPosition * CONFIG.POSITION_STEPS) / CONFIG.POSITION_STEPS);

        if (speed !== 0) onScrollRef.current(speed);
    }, [calibrate, targetInterval, handleFaceFound, handleFaceLost, headPositionStore, stopCamera]);

    // ─── Start Camera ───
    const startCamera = useCallback(async () => {
        if (!videoRef.current || streamRef.current) return;

        try {
            const mobile = isMobile.current;
            const stream = await openFrontCamera({
                width: mobile ? 320 : 640,
                height: mobile ? 240 : 480,
                ...(mobile ? { frameRate: { ideal: 15, max: 20 } } : {}),
            });

            // Disabled or hidden while the permission prompt was open: release the camera again.
            if (!enabledRef.current || document.hidden || !videoRef.current) {
                stream.getTracks().forEach((track) => track.stop());
                return;
            }

            streamRef.current = stream;
            const video = videoRef.current;
            video.srcObject = stream;
            video.onloadeddata = () => {
                stopLoopRef.current?.();
                stopLoopRef.current = onEachVideoFrame(video, processFrame);
            };
        } catch (err) {
            console.error('[FaceScroll] Camera error:', err);
            setError(cameraErrorMessage(err));
        }
    }, [processFrame]);

    // ─── Initialize MediaPipe when first enabled (or again after it had to be dropped) ───
    useEffect(() => {
        if (!enabled || !needsInitRef.current) return;
        void initializeFaceLandmarker();
    }, [enabled, initializeFaceLandmarker]);

    // ─── Cleanup face landmarker/camera on unmount ───
    useEffect(() => {
        return () => {
            stopCamera();
            faceLandmarkerRef.current?.close();
            faceLandmarkerRef.current = null;
        };
    }, [stopCamera]);

    // ─── Start/Stop camera based on enabled + isReady ───
    useEffect(() => {
        if (isReady && enabled) {
            setError(null); // a camera problem from the last session may be solved now
            resetSession();
            void startCamera();
        } else {
            stopCamera();
        }
        // startCamera/stopCamera/resetSession are stable; only these two values decide.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isReady, enabled]);

    // ─── Tab in the background: turn the camera off (battery, privacy), back on when visible ───
    useEffect(() => {
        const onVisibilityChange = () => {
            if (document.hidden) {
                stopCamera();
            } else if (enabledRef.current && isReadyRef.current) {
                resetSession();
                void startCamera();
            }
        };
        document.addEventListener('visibilitychange', onVisibilityChange);
        return () => document.removeEventListener('visibilitychange', onVisibilityChange);
    }, [resetSession, startCamera, stopCamera]);

    return {
        videoRef,
        isReady,
        error,
        isFaceLost,
        isTooClose,
        headPositionStore,
        debugRefs: { ratio: debugRatioRef, speed: debugSpeedRef },
    };
};
