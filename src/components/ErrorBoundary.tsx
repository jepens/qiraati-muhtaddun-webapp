import React from 'react';

interface ErrorBoundaryProps {
    children: React.ReactNode;
    fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

/**
 * Catches render-time errors in the subtree so a single broken page (or a failed
 * lazy chunk load) shows a recoverable fallback instead of a blank white screen.
 */
class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
    constructor(props: ErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: React.ErrorInfo) {
        // Surfaced here so it can later be wired to an error-tracking service (e.g. Sentry).
        console.error('ErrorBoundary caught an error:', error, info.componentStack);
    }

    handleReload = () => {
        this.setState({ hasError: false, error: null });
        window.location.reload();
    };

    render() {
        if (this.state.hasError) {
            if (this.props.fallback) return this.props.fallback;

            return (
                <div className="min-h-screen flex items-center justify-center bg-background p-6">
                    <div className="max-w-md w-full text-center space-y-4">
                        <h1 className="text-2xl font-semibold text-foreground">
                            Terjadi kesalahan
                        </h1>
                        <p className="text-muted-foreground">
                            Maaf, halaman ini gagal dimuat. Silakan muat ulang. Jika masalah
                            berlanjut, periksa koneksi internet Anda.
                        </p>
                        <button
                            onClick={this.handleReload}
                            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
                        >
                            Muat ulang halaman
                        </button>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
