import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
// Type-only import: erased at build time so @mediapipe/tasks-vision stays OUT of the
// bundle. The runtime module is dynamically imported on first enable (see mpRef below).
import type { GestureRecognizer, DrawingUtils, NormalizedLandmark } from '@mediapipe/tasks-vision';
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

// ─── Types ───
export type HandGestureName =
    | 'None'
    | 'Open_Palm'
    | 'Closed_Fist'
    | 'Thumb_Up'
    | 'Victory'
    | 'Pointing_Up'
    | 'Thumb_Down'
    | 'ILoveYou';

export interface PointerPosition {
    x: number; // pixel position on viewport
    y: number;
    rawX: number; // normalized 0-1
    rawY: number;
}

export interface UseHandGestureProps {
    enabled: boolean;
    onGesture?: (gesture: HandGestureName) => void;
    onPinchClick?: () => void;
    /** What the fist gesture scrolls: the ayat list, or the tafsir dialog while it is open. */
    containerRef?: RefObject<HTMLElement | null>;
}

export interface UseHandGestureReturn {
    videoRef: RefObject<HTMLVideoElement>;
    canvasRef: RefObject<HTMLCanvasElement>;
    isReady: boolean;
    error: string | null;
    gesture: HandGestureName;
    /** Index-finger pointer. A store, not state: it changes every camera frame. */
    pointerStore: ValueStore<PointerPosition | null>;
    isPinching: boolean;
    isGrabbing: boolean;
    isHandDetected: boolean;
    scrollVelocity?: number;
}

// ─── EMA Smoothing ───
class EMA {
    private value: number;
    private alpha: number;

    constructor(alpha = 0.3, initial = 0) {
        this.alpha = alpha;
        this.value = initial;
    }

    update(raw: number): number {
        this.value = this.alpha * raw + (1 - this.alpha) * this.value;
        return this.value;
    }

    reset(v = 0) { this.value = v; }
    get current() { return this.value; }
}

// ─── Constants ───
const CONFIG = {
    // Camera
    VIDEO_WIDTH: 640,
    VIDEO_HEIGHT: 480,
    TARGET_FPS_INTERVAL: 50, // ~20fps

    // Pointer smoothing
    POINTER_EMA_ALPHA: 0.3,

    // Pinch detection (now used for click)
    PINCH_THRESHOLD: 0.04,        // Reduced: fingers must be closer to pinch (was 0.06)
    PINCH_RELEASE_THRESHOLD: 0.06, // Reduced: tighter release zone (was 0.08)
    PINCH_CLICK_COOLDOWN: 600, // ms between pinch clicks


    // Gesture cooldown (ms)
    GESTURE_COOLDOWNS: {
        Open_Palm: 1500,
        Thumb_Up: 1200,  // Lower than Victory for snappy toggle
        Victory: 2000,
    } as Record<string, number>,

    // Per-gesture sensitivity config
    // Thumb_Up scores lower confidence in MediaPipe's model vs Victory,
    // so it needs a lower threshold and shorter hold to feel equally responsive.
    GESTURE_SENSITIVITY: {
        Thumb_Up: { confidence: 0.65, holdMs: 120 },
        Victory: { confidence: 0.80, holdMs: 200 },
        Open_Palm: { confidence: 0.80, holdMs: 200 },
        _default: { confidence: 0.80, holdMs: 200 },
    } as Record<string, { confidence: number; holdMs: number }>,

    // Hand lost timeout
    HAND_LOST_TIMEOUT_MS: 500,

    // Drawing
    LANDMARK_COLOR: '#00FF00',
    CONNECTOR_COLOR: '#00CC00',
    LANDMARK_RADIUS: 3,
    CONNECTOR_LINE_WIDTH: 2,

    // ─── AUTO-SCROLL DOWN (Grab = scroll down slowly) ───
    // Per second, so the speed does not depend on the screen's refresh rate (60/120 Hz).
    GRAB_SCROLL_PX_PER_SEC: 240,

    /** After this many failed frames in a row (e.g. the GPU context was lost), stop and recover. */
    MAX_FRAME_ERRORS: 5,
} as const;

const FRAME_ERROR_MESSAGE = 'Smart Mode berhenti karena kamera atau grafis perangkat bermasalah. Tutup Smart Mode, lalu buka lagi.';

/** Pointer positions that round to the same pixel are the same: no re-render for sub-pixel jitter. */
const samePointer = (a: PointerPosition | null, b: PointerPosition | null) =>
    a === b || (!!a && !!b && Math.round(a.x) === Math.round(b.x) && Math.round(a.y) === Math.round(b.y));

export const useHandGesture = ({
    enabled,
    onGesture,
    onPinchClick,
    containerRef,
}: UseHandGestureProps): UseHandGestureReturn => {
    const [isReady, setIsReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [gesture, setGesture] = useState<HandGestureName>('None');
    const [pointerStore] = useState(() => createValueStore<PointerPosition | null>(null, samePointer));
    const [isPinching, setIsPinching] = useState(false);
    const [isGrabbing, setIsGrabbing] = useState(false);
    const [isHandDetected, setIsHandDetected] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const recognizerRef = useRef<GestureRecognizer | null>(null);
    const drawingUtilsRef = useRef<DrawingUtils | null>(null);
    // Lazily-loaded MediaPipe module (kept off the initial bundle; loaded on first enable).
    const mpRef = useRef<typeof import('@mediapipe/tasks-vision') | null>(null);
    const stopLoopRef = useRef<(() => void) | null>(null);
    const lastDetectTimeRef = useRef<number>(0);
    const streamRef = useRef<MediaStream | null>(null);
    const frameErrorsRef = useRef(0);
    // Set when the recognizer had to be dropped; the next enable creates a new one.
    const needsInitRef = useRef(true);

    // Stable refs for callbacks
    const onGestureRef = useRef(onGesture);
    const onPinchClickRef = useRef(onPinchClick);
    const enabledRef = useRef(enabled);
    const isReadyRef = useRef(isReady);
    const containerRefInternal = useRef(containerRef);

    useEffect(() => { onGestureRef.current = onGesture; }, [onGesture]);
    useEffect(() => { onPinchClickRef.current = onPinchClick; }, [onPinchClick]);
    useEffect(() => { enabledRef.current = enabled; }, [enabled]);
    useEffect(() => { isReadyRef.current = isReady; }, [isReady]);
    useEffect(() => { containerRefInternal.current = containerRef; }, [containerRef]);

    // Smoothing
    const pointerEmaX = useRef(new EMA(CONFIG.POINTER_EMA_ALPHA));
    const pointerEmaY = useRef(new EMA(CONFIG.POINTER_EMA_ALPHA));

    // Auto-scroll state
    const isGrabbingRef = useRef(false);
    const autoScrollAnimRef = useRef<number | null>(null); // rAF ID for auto-scroll
    const [scrollVelocity, setScrollVelocity] = useState(0);

    // Pinch click state
    const isPinchingRef = useRef(false);
    const lastPinchClickTimeRef = useRef(0);

    // Gesture cooldown & Debounce
    const lastGestureTimeRef = useRef<Map<string, number>>(new Map());
    const gestureHoldStartRef = useRef<number>(0);
    const lastRawGestureRef = useRef<HandGestureName>('None');

    // Hand lost tracking
    const handLostTimerRef = useRef<number | null>(null);

    // ─── Initialize GestureRecognizer ───
    const initializeRecognizer = useCallback(async () => {
        needsInitRef.current = false;
        try {
            const { mp, fileset } = await loadVision();
            mpRef.current = mp;
            const recognizer = await withGpuFallback((delegate) =>
                mp.GestureRecognizer.createFromOptions(fileset, {
                    baseOptions: { modelAssetPath: MEDIAPIPE_MODELS.gesture, delegate },
                    runningMode: 'VIDEO',
                    numHands: 1,
                    minHandDetectionConfidence: 0.75,
                    minHandPresenceConfidence: 0.7,
                    minTrackingConfidence: 0.6,
                })
            );

            recognizerRef.current = recognizer;

            // Initialize DrawingUtils for hand landmark visualization
            if (canvasRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) {
                    drawingUtilsRef.current = new mp.DrawingUtils(ctx);
                }
            }

            setError(null);
            setIsReady(true);
        } catch (err) {
            console.error('[HandGesture] Init error:', err);
            needsInitRef.current = true;
            setError(MODEL_ERROR_MESSAGE);
        }
    }, []);

    // ─── Check gesture cooldown ───
    const isGestureOnCooldown = useCallback((gestureName: string): boolean => {
        const cooldown = CONFIG.GESTURE_COOLDOWNS[gestureName];
        if (!cooldown) return false;
        const lastTime = lastGestureTimeRef.current.get(gestureName) || 0;
        return performance.now() - lastTime < cooldown;
    }, []);

    // ─── Pinch detection → CLICK ───
    const detectPinch = useCallback((landmarks: { x: number; y: number; z: number }[]) => {
        const thumb = landmarks[4];
        const index = landmarks[8];

        const dx = thumb.x - index.x;
        const dy = thumb.y - index.y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        const wasPinching = isPinchingRef.current;
        const threshold = wasPinching
            ? CONFIG.PINCH_RELEASE_THRESHOLD
            : CONFIG.PINCH_THRESHOLD;

        const nowPinching = distance < threshold;

        if (nowPinching && !wasPinching) {
            // Pinch START → fire click if cooldown passed
            isPinchingRef.current = true;
            setIsPinching(true);

            const now = performance.now();
            if (now - lastPinchClickTimeRef.current > CONFIG.PINCH_CLICK_COOLDOWN) {
                lastPinchClickTimeRef.current = now;
                onPinchClickRef.current?.();
                // Haptic feedback
                if (navigator.vibrate) navigator.vibrate(30);
            }
        } else if (!nowPinching && wasPinching) {
            // Pinch END
            isPinchingRef.current = false;
            setIsPinching(false);
        }
    }, []);

    // ─── Auto-Scroll Down (Closed_Fist = scroll down slowly) ───
    const startAutoScroll = useCallback(() => {
        // Cancel any existing animation
        if (autoScrollAnimRef.current) {
            cancelAnimationFrame(autoScrollAnimRef.current);
        }

        // Scroll only the visible target (ayat list, or the tafsir dialog when open), once per
        // frame, by the time elapsed. Fractions are carried over: scrollTop drops sub-pixels.
        let last = performance.now();
        let carry = 0;
        setScrollVelocity(CONFIG.GRAB_SCROLL_PX_PER_SEC / 60);

        const tick = (now: number) => {
            if (!isGrabbingRef.current) {
                autoScrollAnimRef.current = null;
                setScrollVelocity(0);
                return;
            }
            const elapsed = Math.min(now - last, 100); // a long gap (tab switch) is not a jump
            last = now;
            carry += (CONFIG.GRAB_SCROLL_PX_PER_SEC * elapsed) / 1000;
            const step = Math.floor(carry);
            carry -= step;
            const target = containerRefInternal.current?.current;
            // Instant: the ayat list has scroll-behavior: smooth, and a new smooth animation every
            // frame starts from a position that lags behind, which made the speed erratic.
            if (target && step > 0) target.scrollBy({ top: step, behavior: 'instant' });
            autoScrollAnimRef.current = requestAnimationFrame(tick);
        };

        autoScrollAnimRef.current = requestAnimationFrame(tick);
    }, []);

    const stopAutoScroll = useCallback(() => {
        if (autoScrollAnimRef.current) {
            cancelAnimationFrame(autoScrollAnimRef.current);
            autoScrollAnimRef.current = null;
        }
        setScrollVelocity(0);
    }, []);

    // ─── Draw hand landmarks on canvas ───
    const drawHandLandmarks = useCallback((landmarks: NormalizedLandmark[]) => {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        const drawingUtils = drawingUtilsRef.current;
        if (!canvas || !video || !drawingUtils) return;

        // Match canvas size to video display size
        const displayWidth = video.videoWidth || CONFIG.VIDEO_WIDTH;
        const displayHeight = video.videoHeight || CONFIG.VIDEO_HEIGHT;
        if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
            canvas.width = displayWidth;
            canvas.height = displayHeight;
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Clear previous frame
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Draw connectors (skeleton lines)
        drawingUtils.drawConnectors(
            landmarks,
            mpRef.current?.GestureRecognizer.HAND_CONNECTIONS ?? [],
            { color: CONFIG.CONNECTOR_COLOR, lineWidth: CONFIG.CONNECTOR_LINE_WIDTH }
        );

        // Draw landmarks (dots)
        drawingUtils.drawLandmarks(
            landmarks,
            {
                color: CONFIG.LANDMARK_COLOR,
                lineWidth: 1,
                radius: CONFIG.LANDMARK_RADIUS,
            }
        );

        // Draw yellow pointer at index finger tip (landmark #8)
        const indexTip = landmarks[8];
        if (indexTip) {
            const x = indexTip.x * canvas.width;
            const y = indexTip.y * canvas.height;
            ctx.beginPath();
            ctx.arc(x, y, 8, 0, 2 * Math.PI);
            ctx.fillStyle = '#facc15';
            ctx.fill();
            ctx.strokeStyle = '#eab308';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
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
        if (handLostTimerRef.current !== null) {
            clearTimeout(handLostTimerRef.current);
            handLostTimerRef.current = null;
        }
        if (isGrabbingRef.current) {
            isGrabbingRef.current = false;
            setIsGrabbing(false);
        }
        stopAutoScroll();
        pointerStore.set(null);
        const canvas = canvasRef.current;
        canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    }, [pointerStore, stopAutoScroll]);

    // ─── Per-frame detection (called once per new camera frame) ───
    const processFrame = useCallback((now: number) => {
        const recognizer = recognizerRef.current;
        const video = videoRef.current;
        if (!recognizer || !video || !enabledRef.current) return;
        if (video.videoWidth === 0 || video.videoHeight === 0) return;

        // Frame rate throttling (~20 fps)
        if (now - lastDetectTimeRef.current < CONFIG.TARGET_FPS_INTERVAL) return;
        lastDetectTimeRef.current = now;

        let result: ReturnType<GestureRecognizer['recognizeForVideo']>;
        try {
            result = recognizer.recognizeForVideo(video, now);
            frameErrorsRef.current = 0;
        } catch (err) {
            frameErrorsRef.current += 1;
            console.warn('[HandGesture] Frame error:', err);
            if (frameErrorsRef.current >= CONFIG.MAX_FRAME_ERRORS) {
                stopCamera();
                recognizerRef.current?.close();
                recognizerRef.current = null;
                needsInitRef.current = true;
                setIsReady(false);
                setError(FRAME_ERROR_MESSAGE);
            }
            return;
        }

        if (result.landmarks.length > 0) {
            // Hand detected
            if (handLostTimerRef.current !== null) {
                clearTimeout(handLostTimerRef.current);
                handLostTimerRef.current = null;
            }
            setIsHandDetected(true);

            const landmarks = result.landmarks[0];

            // ── Draw hand landmarks on canvas ──
            drawHandLandmarks(landmarks as NormalizedLandmark[]);

            // ── Update pointer (index finger tip = landmark 8) ──
            const indexTip = landmarks[8];
            const mirroredX = 1 - indexTip.x;
            const smoothX = pointerEmaX.current.update(mirroredX);
            const smoothY = pointerEmaY.current.update(indexTip.y);

            pointerStore.set({
                x: smoothX * window.innerWidth,
                y: smoothY * window.innerHeight,
                rawX: mirroredX,
                rawY: indexTip.y,
            });

            // ── Process gesture ──
            if (result.gestures.length > 0) {
                const topGesture = result.gestures[0][0];
                const rawGestureName = topGesture.categoryName as HandGestureName;
                const confidence = topGesture.score;

                // ─── DEBOUNCE / HOLD LOGIC (per-gesture sensitivity) ───
                const gestureSens = CONFIG.GESTURE_SENSITIVITY[rawGestureName]
                    || CONFIG.GESTURE_SENSITIVITY._default;
                const minConfidence = gestureSens.confidence;
                const holdRequired = gestureSens.holdMs;

                // Only process result if confidence meets per-gesture threshold
                if (confidence >= minConfidence) {
                    // If gesture changed from last frame's raw gesture
                    if (rawGestureName !== lastRawGestureRef.current) {
                        lastRawGestureRef.current = rawGestureName;
                        gestureHoldStartRef.current = now;
                    }
                } else {
                    // Low confidence -> treat as "None" or reset hold
                    if (lastRawGestureRef.current !== 'None') {
                        lastRawGestureRef.current = 'None';
                        gestureHoldStartRef.current = now;
                    }
                }

                // Check if held long enough (using per-gesture hold duration)
                const holdDuration = now - gestureHoldStartRef.current;
                const isStableGesture = holdDuration >= holdRequired;

                const activeGesture = isStableGesture ? lastRawGestureRef.current : 'None';
                // ─────────────────────────────

                // Handle Closed_Fist (grab) → auto-scroll down
                if (activeGesture === 'Closed_Fist') {
                    if (!isGrabbingRef.current) {
                        // Grab START — begin auto-scrolling down
                        isGrabbingRef.current = true;
                        setIsGrabbing(true);
                        setGesture('Closed_Fist');
                        startAutoScroll();
                    }
                    // No per-frame processing needed — auto-scroll runs in its own rAF loop
                } else {
                    // End grab → stop auto-scroll
                    if (isGrabbingRef.current) {
                        isGrabbingRef.current = false;
                        stopAutoScroll();
                        setIsGrabbing(false);
                    }

                    // Detect pinch (for click)
                    detectPinch(landmarks);

                    // Process other gestures (only when not pinching)
                    if (
                        !isPinchingRef.current &&
                        activeGesture !== 'None' &&
                        !isGestureOnCooldown(activeGesture)
                    ) {
                        const recognized: HandGestureName[] = [
                            'Open_Palm', 'Thumb_Up', 'Victory'
                        ];
                        if (recognized.includes(activeGesture)) {
                            setGesture(activeGesture);
                            lastGestureTimeRef.current.set(activeGesture, now);
                            onGestureRef.current?.(activeGesture);
                        }
                    } else if (activeGesture === 'None') {
                        setGesture('None');
                    }
                }
            }
        } else {
            // No hand detected — clear canvas
            const canvas = canvasRef.current;
            canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);

            pointerStore.set(null);

            // End grab if active (stop auto-scroll)
            if (isGrabbingRef.current) {
                isGrabbingRef.current = false;
                stopAutoScroll();
                setIsGrabbing(false);
            }

            if (handLostTimerRef.current === null) {
                handLostTimerRef.current = window.setTimeout(() => {
                    setIsHandDetected(false);
                    setGesture('None');
                    setIsPinching(false);
                    isPinchingRef.current = false;
                    handLostTimerRef.current = null;
                    lastRawGestureRef.current = 'None';
                }, CONFIG.HAND_LOST_TIMEOUT_MS);
            }
        }
    }, [detectPinch, startAutoScroll, stopAutoScroll, drawHandLandmarks, isGestureOnCooldown, pointerStore, stopCamera]);

    // ─── Start Camera ───
    const startCamera = useCallback(async () => {
        if (!videoRef.current || streamRef.current) return;

        try {
            const stream = await openFrontCamera({ width: CONFIG.VIDEO_WIDTH, height: CONFIG.VIDEO_HEIGHT });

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
            console.error('[HandGesture] Camera error:', err);
            setError(cameraErrorMessage(err));
        }
    }, [processFrame]);

    const resetSession = useCallback(() => {
        setGesture('None');
        pointerStore.set(null);
        setIsPinching(false);
        setIsGrabbing(false);
        setIsHandDetected(false);
        isPinchingRef.current = false;
        isGrabbingRef.current = false;
        stopAutoScroll();
        pointerEmaX.current.reset(0.5);
        pointerEmaY.current.reset(0.5);
        lastGestureTimeRef.current.clear();
        lastRawGestureRef.current = 'None';
        gestureHoldStartRef.current = 0;
        frameErrorsRef.current = 0;
    }, [pointerStore, stopAutoScroll]);

    // ─── Initialize MediaPipe when first enabled (or again after it had to be dropped) ───
    useEffect(() => {
        if (!enabled || !needsInitRef.current) return;
        void initializeRecognizer();
    }, [enabled, initializeRecognizer]);

    // ─── Cleanup recognizer/camera on unmount ───
    useEffect(() => {
        return () => {
            stopCamera();
            recognizerRef.current?.close();
            recognizerRef.current = null;
        };
    }, [stopCamera]);

    // ─── Start/Stop camera based on enabled + isReady ───
    useEffect(() => {
        if (isReady && enabled) {
            setError(null); // a camera problem from the last session may be solved now
            resetSession();
            // Re-init DrawingUtils if needed (MediaPipe is already loaded by this point)
            if (!drawingUtilsRef.current && canvasRef.current && mpRef.current) {
                const ctx = canvasRef.current.getContext('2d');
                if (ctx) drawingUtilsRef.current = new mpRef.current.DrawingUtils(ctx);
            }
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
        canvasRef,
        isReady,
        error,
        gesture,
        pointerStore,
        isPinching,
        isGrabbing,
        isHandDetected,
        scrollVelocity, // Expose for UI trail feedback
    };
};

