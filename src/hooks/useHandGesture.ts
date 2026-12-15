import { useEffect, useRef, useState, useCallback, type RefObject } from 'react';
// Type-only import: erased at build time so @mediapipe/tasks-vision stays OUT of the
// bundle. The runtime module is loaded on first enable (lib/mediapipe.ts).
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
import { HandInteraction, type HandCommand } from '@/lib/handInteraction';

export type { HandCommand } from '@/lib/handInteraction';

export interface PointerPosition {
    /** Viewport pixels. */
    x: number;
    y: number;
    /** 0 = fingers apart, 1 = pinched: drawn as a ring around the cursor. */
    pinch: number;
}

export interface UseHandGestureProps {
    enabled: boolean;
    /** Thumbs-up, once per gesture. */
    onCommand?: (command: HandCommand) => void;
    /** What the fist-drag scrolls: the ayat list, or the tafsir dialog while it is open. */
    scrollTargetRef?: RefObject<HTMLElement | null>;
}

export interface UseHandGestureReturn {
    videoRef: RefObject<HTMLVideoElement>;
    canvasRef: RefObject<HTMLCanvasElement>;
    isReady: boolean;
    error: string | null;
    /** Gesture shown in the panel (model category, or Closed_Fist while dragging). */
    gesture: string;
    /** Pointer; a store because it changes every camera frame (only the cursor reads it). */
    pointerStore: ValueStore<PointerPosition | null>;
    /** Raw pinch ratio for tuning (shown with ?smartdebug=1); null without a hand. */
    pinchRatioStore: ValueStore<number | null>;
    /** True from a confirmed pinch (a click) until the fingers open again. */
    isPinching: boolean;
    isGrabbing: boolean;
    isHandDetected: boolean;
}

const CONFIG = {
    VIDEO_WIDTH: 640,
    VIDEO_HEIGHT: 480,
    /** ~30 fps: smooth enough for a pointer, light enough for a laptop. */
    FRAME_INTERVAL_MS: 33,
    HAND_LOST_TIMEOUT_MS: 500,
    /** Share of the pending scroll applied per display frame (smooths 30 fps input to 60 fps). */
    SCROLL_EASE: 0.35,
    /** After this many failed frames in a row (e.g. the GPU context was lost), stop and recover. */
    MAX_FRAME_ERRORS: 5,
    LANDMARK_COLOR: '#00FF00',
    CONNECTOR_COLOR: '#00CC00',
} as const;

const FRAME_ERROR_MESSAGE = 'Smart Mode berhenti karena kamera atau grafis perangkat bermasalah. Tutup Smart Mode, lalu buka lagi.';

/** Same pixel and about the same pinch: no re-render for sub-pixel jitter. */
const samePointer = (a: PointerPosition | null, b: PointerPosition | null) =>
    a === b ||
    (!!a && !!b && Math.round(a.x) === Math.round(b.x) && Math.round(a.y) === Math.round(b.y) && Math.round(a.pinch * 10) === Math.round(b.pinch * 10));

export const useHandGesture = ({ enabled, onCommand, scrollTargetRef }: UseHandGestureProps): UseHandGestureReturn => {
    const [isReady, setIsReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [gesture, setGesture] = useState('None');
    const [pointerStore] = useState(() => createValueStore<PointerPosition | null>(null, samePointer));
    const [pinchRatioStore] = useState(() =>
        createValueStore<number | null>(null, (a, b) => a === b || (a !== null && b !== null && Math.abs(a - b) < 0.01))
    );
    const [isPinching, setIsPinching] = useState(false);
    const [isGrabbing, setIsGrabbing] = useState(false);
    const [isHandDetected, setIsHandDetected] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const recognizerRef = useRef<GestureRecognizer | null>(null);
    const drawingUtilsRef = useRef<DrawingUtils | null>(null);
    // The panel (and its canvas) is re-mounted each time Smart Mode opens: draw on the current one.
    const drawingCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const mpRef = useRef<typeof import('@mediapipe/tasks-vision') | null>(null);
    const stopLoopRef = useRef<(() => void) | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const lastDetectTimeRef = useRef(0);
    const frameErrorsRef = useRef(0);
    const needsInitRef = useRef(true);
    const handLostTimerRef = useRef<number | null>(null);
    const interactionRef = useRef(new HandInteraction());
    const clickConfirmedRef = useRef(false);

    // Scroll is applied on display frames, easing towards what the hand asked for.
    const pendingScrollRef = useRef(0);
    const scrollAnimRef = useRef<number | null>(null);

    const onCommandRef = useRef(onCommand);
    const enabledRef = useRef(enabled);
    const isReadyRef = useRef(isReady);
    const scrollTargetRefRef = useRef(scrollTargetRef);
    useEffect(() => { onCommandRef.current = onCommand; }, [onCommand]);
    useEffect(() => { enabledRef.current = enabled; }, [enabled]);
    useEffect(() => { isReadyRef.current = isReady; }, [isReady]);
    useEffect(() => { scrollTargetRefRef.current = scrollTargetRef; }, [scrollTargetRef]);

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
                    minHandDetectionConfidence: 0.7,
                    minHandPresenceConfidence: 0.6,
                    minTrackingConfidence: 0.6,
                })
            );
            recognizerRef.current = recognizer;
            setError(null);
            setIsReady(true);
        } catch (err) {
            console.error('[HandGesture] Init error:', err);
            needsInitRef.current = true;
            setError(MODEL_ERROR_MESSAGE);
        }
    }, []);

    // ─── Scroll animation (display rate) ───
    const runScroll = useCallback(() => {
        if (scrollAnimRef.current !== null) return;
        const tick = () => {
            const target = scrollTargetRefRef.current?.current;
            const pending = pendingScrollRef.current;
            if (!target || Math.abs(pending) < 0.5) {
                pendingScrollRef.current = 0;
                scrollAnimRef.current = null;
                return;
            }
            const step = Math.abs(pending) < 2 ? pending : pending * CONFIG.SCROLL_EASE;
            pendingScrollRef.current -= step;
            // Instant: the ayat list has scroll-behavior: smooth, which would fight a per-frame scroll.
            target.scrollBy({ top: step, behavior: 'instant' });
            scrollAnimRef.current = requestAnimationFrame(tick);
        };
        scrollAnimRef.current = requestAnimationFrame(tick);
    }, []);

    const stopScroll = useCallback(() => {
        if (scrollAnimRef.current !== null) cancelAnimationFrame(scrollAnimRef.current);
        scrollAnimRef.current = null;
        pendingScrollRef.current = 0;
    }, []);

    // ─── Draw hand landmarks on the preview canvas ───
    const drawHand = useCallback((landmarks: NormalizedLandmark[] | null) => {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const width = video?.videoWidth || CONFIG.VIDEO_WIDTH;
        const height = video?.videoHeight || CONFIG.VIDEO_HEIGHT;
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (drawingCanvasRef.current !== canvas && mpRef.current) {
            drawingUtilsRef.current = new mpRef.current.DrawingUtils(ctx);
            drawingCanvasRef.current = canvas;
        }
        const drawing = drawingUtilsRef.current;
        if (!landmarks || !drawing) return;
        drawing.drawConnectors(landmarks, mpRef.current?.GestureRecognizer.HAND_CONNECTIONS ?? [], {
            color: CONFIG.CONNECTOR_COLOR,
            lineWidth: 2,
        });
        drawing.drawLandmarks(landmarks, { color: CONFIG.LANDMARK_COLOR, lineWidth: 1, radius: 3 });
    }, []);

    const resetSession = useCallback(() => {
        interactionRef.current.reset();
        clickConfirmedRef.current = false;
        frameErrorsRef.current = 0;
        stopScroll();
        pointerStore.set(null);
        setGesture('None');
        setIsPinching(false);
        setIsGrabbing(false);
        setIsHandDetected(false);
    }, [pointerStore, stopScroll]);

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
        resetSession();
        drawHand(null);
    }, [drawHand, resetSession]);

    // ─── Per-frame detection (called once per new camera frame) ───
    const processFrame = useCallback((now: number) => {
        const recognizer = recognizerRef.current;
        const video = videoRef.current;
        if (!recognizer || !video || !enabledRef.current) return;
        if (video.videoWidth === 0 || video.videoHeight === 0) return;
        if (now - lastDetectTimeRef.current < CONFIG.FRAME_INTERVAL_MS) return;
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

        const landmarks = result.landmarks[0];
        const top = result.gestures[0]?.[0];
        const out = interactionRef.current.update(
            landmarks
                ? {
                    landmarks,
                    worldLandmarks: result.worldLandmarks?.[0],
                    gesture: top?.categoryName ?? 'None',
                    gestureScore: top?.score ?? 0,
                    aspect: video.videoWidth / video.videoHeight,
                }
                : null,
            now
        );

        drawHand(landmarks ? (landmarks as NormalizedLandmark[]) : null);

        // Hand present / lost (lost only after a short grace period, to avoid flicker).
        if (landmarks) {
            if (handLostTimerRef.current !== null) {
                clearTimeout(handLostTimerRef.current);
                handLostTimerRef.current = null;
            }
            setIsHandDetected(true);
        } else if (handLostTimerRef.current === null) {
            handLostTimerRef.current = window.setTimeout(() => {
                handLostTimerRef.current = null;
                setIsHandDetected(false);
            }, CONFIG.HAND_LOST_TIMEOUT_MS);
        }

        pinchRatioStore.set(out.pinchRatio);
        pointerStore.set(
            out.pointer
                ? { x: out.pointer.x * window.innerWidth, y: out.pointer.y * window.innerHeight, pinch: out.pinchStrength }
                : null
        );

        // A click is a confirmed pinch; the cursor component reacts to the rising edge.
        if (out.click) clickConfirmedRef.current = true;
        if (!out.pinching) clickConfirmedRef.current = false;
        setIsPinching(clickConfirmedRef.current);
        if (out.click && navigator.vibrate) navigator.vibrate(30);

        setIsGrabbing(out.grabbing);
        setGesture(out.gesture);

        if (out.scroll !== 0) {
            const target = scrollTargetRefRef.current?.current;
            if (target) {
                pendingScrollRef.current += out.scroll * target.clientHeight;
                runScroll();
            }
        }

        if (out.command) onCommandRef.current?.(out.command);
    }, [drawHand, pinchRatioStore, pointerStore, runScroll, stopCamera]);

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

    // ─── Initialize MediaPipe when first enabled (or again after it had to be dropped) ───
    useEffect(() => {
        if (!enabled || !needsInitRef.current) return;
        void initializeRecognizer();
    }, [enabled, initializeRecognizer]);

    // ─── Cleanup on unmount ───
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
        pinchRatioStore,
        isPinching,
        isGrabbing,
        isHandDetected,
    };
};
