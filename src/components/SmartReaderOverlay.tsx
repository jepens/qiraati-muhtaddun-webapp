import React from 'react';
import { Loader2, X, ChevronDown, AlertTriangle, Hand } from 'lucide-react';
import { HAND_CONFIG } from '@/lib/handInteraction';
import { isSmartModeDebug } from '@/lib/mediapipe';
import { useStoreValue, type ValueStore } from '@/lib/valueStore';

interface SmartReaderOverlayProps {
    videoRef: React.RefObject<HTMLVideoElement>;
    canvasRef: React.RefObject<HTMLCanvasElement>;
    isReady: boolean;
    error?: string | null;
    /** Gesture from the model, or Closed_Fist while dragging. */
    gesture: string;
    isHandDetected: boolean;
    isPinching: boolean;
    isGrabbing: boolean;
    /** Raw pinch ratio, shown only with ?smartdebug=1 to tune the pinch threshold. */
    pinchRatioStore?: ValueStore<number | null>;
    onClose: () => void;
}

// ─── What each gesture does, in the reader's words ───
const GESTURE_LABEL: Record<string, string> = {
    Open_Palm: '✋ Tangan terbuka',
    Closed_Fist: '✊ Geser untuk gulir',
    Thumb_Up: '👍 Putar/jeda murattal',
    Pointing_Up: '☝️ Menunjuk',
};

const HINT = '☝️ Tunjuk • 🤏 Cubit = klik • ✊ Kepal & geser = gulir • 👍 Murattal';

/** Live pinch ratio for tuning: the click starts below PINCH_ENTER. */
const PinchDebug: React.FC<{ store: ValueStore<number | null> }> = ({ store }) => {
    const ratio = useStoreValue(store);
    return (
        <p className="font-mono text-[10px] text-muted-foreground text-center">
            {`cubit ${ratio === null ? '–' : ratio.toFixed(2)} (klik < ${HAND_CONFIG.PINCH_ENTER}, lepas > ${HAND_CONFIG.PINCH_EXIT})`}
        </p>
    );
};

/**
 * SmartReaderOverlay — floating mini panel (bottom-right) for hand-gesture Smart Mode:
 * camera preview with the hand skeleton, status, and what the current gesture does.
 */
const SmartReaderOverlay: React.FC<SmartReaderOverlayProps> = ({
    videoRef,
    canvasRef,
    isReady,
    error,
    gesture,
    isHandDetected,
    isPinching,
    isGrabbing,
    pinchRatioStore,
    onClose,
}) => {
    const [isExpanded, setIsExpanded] = React.useState(false);
    const [showDebug] = React.useState(isSmartModeDebug);

    // A problem (camera refused, model not loaded) must be seen: open the panel to show it.
    React.useEffect(() => {
        if (error) setIsExpanded(true);
    }, [error]);

    const statusColor = !isReady ? 'text-muted-foreground' : isHandDetected ? 'text-emerald-500' : 'text-amber-500';
    const status = !isReady
        ? 'Memuat...'
        : !isHandDetected
            ? 'Menunggu tangan...'
            : isPinching
                ? '🤏 Klik'
                : GESTURE_LABEL[gesture] ?? '☝️ Menunjuk';

    return (
        <div
            className={`
                fixed z-50 right-24 transition-all duration-300 ease-out
                bg-background/95 backdrop-blur-md shadow-2xl border border-primary/20
                ${isExpanded ? 'w-44 sm:w-48 rounded-xl p-2' : 'w-auto rounded-full'}
            `}
            style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            onClick={!isExpanded ? () => setIsExpanded(true) : undefined}
            onKeyDown={!isExpanded ? (event) => { if (event.key === 'Enter' || event.key === ' ') setIsExpanded(true); } : undefined}
            role={!isExpanded ? 'button' : undefined}
            tabIndex={!isExpanded ? 0 : undefined}
            aria-label={!isExpanded ? 'Buka panel Smart Mode' : undefined}
            title={!isExpanded ? 'Buka panel Smart Mode' : undefined}
        >
            {/* ── Camera preview — always mounted (the camera feeds this video), resized by CSS ── */}
            <div className={`
                relative overflow-hidden bg-black transition-all duration-300
                ${isExpanded ? 'aspect-video rounded-lg mb-1.5 w-full' : 'w-8 h-6 rounded m-2 mr-0 flex-shrink-0'}
            `}>
                <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)' }}
                />
                <canvas
                    ref={canvasRef}
                    className="absolute inset-0 w-full h-full object-cover"
                    style={{ transform: 'scaleX(-1)', pointerEvents: 'none' }}
                />
                {!isReady && !error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white gap-1 z-10">
                        <Loader2 className={`animate-spin ${isExpanded ? 'w-5 h-5' : 'w-3 h-3'}`} aria-hidden="true" />
                        {isExpanded && <span className="text-[10px] font-medium">Memuat model...</span>}
                    </div>
                )}
                {error && (
                    <div className="absolute inset-0 flex items-center justify-center bg-red-500/80 text-white z-10">
                        <AlertTriangle className={isExpanded ? 'w-5 h-5' : 'w-3 h-3'} aria-hidden="true" />
                    </div>
                )}
                {isReady && !isHandDetected && !error && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-amber-500/70 text-white gap-0.5 z-10">
                        <Hand className={isExpanded ? 'w-4 h-4' : 'w-3 h-3'} aria-hidden="true" />
                        {isExpanded && <span className="text-[10px] font-medium">Tangan tidak terlihat</span>}
                    </div>
                )}
            </div>

            {/* ── Collapsed: status dot next to the preview ── */}
            {!isExpanded && (
                <div className="flex items-center gap-2 px-3 py-2.5">
                    <div
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${isReady ? (isHandDetected ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse') : 'bg-muted-foreground animate-pulse'}`}
                        aria-hidden="true"
                    />
                    <Hand className={`w-3 h-3 ${statusColor}`} aria-hidden="true" />
                </div>
            )}

            {/* ── Expanded: status, hint, controls ── */}
            {isExpanded && (
                <div className="space-y-1">
                    <p className={`flex items-center gap-1 text-[11px] font-medium ${statusColor}`} aria-live="polite">
                        <Hand className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                        {status}
                    </p>

                    {isReady && isGrabbing && (
                        <p className="px-1.5 py-0.5 text-[10px] text-violet-300 bg-violet-500/15 border border-violet-500/40 rounded-md">
                            Gerakkan kepalan naik/turun untuk menggulir
                        </p>
                    )}

                    {error && (
                        <p role="alert" className="text-[11px] leading-snug text-red-300 text-center">
                            {error}
                        </p>
                    )}
                    <p className="text-[10px] text-muted-foreground leading-snug text-center">
                        {error ? 'Smart Mode tidak bisa berjalan' : !isReady ? 'Memuat model gestur tangan...' : HINT}
                    </p>
                    {showDebug && pinchRatioStore && <PinchDebug store={pinchRatioStore} />}

                    <div className="flex items-center justify-between mt-1.5 pt-1.5 border-t border-border/20">
                        <button
                            onClick={() => setIsExpanded(false)}
                            className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center bg-muted/50 text-muted-foreground hover:bg-muted transition-colors"
                            aria-label="Kecilkan panel Smart Mode"
                            title="Kecilkan"
                        >
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                            onClick={onClose}
                            className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center bg-red-500/20 text-red-500 border border-red-500/40 hover:bg-red-500/30 transition-colors"
                            aria-label="Tutup Smart Mode"
                            title="Tutup Smart Mode"
                        >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default SmartReaderOverlay;
