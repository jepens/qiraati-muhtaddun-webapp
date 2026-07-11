import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Flame, Target, BookOpen, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress as ProgressBar } from '@/components/ui/progress';
import { useAuth } from '@/hooks/use-auth';
import { useLastRead } from '@/hooks/useLastRead';
import { useReadingStats, useKhatam } from '@/hooks/useReadingProgress';

/**
 * Widget ringkas di halaman Qiraati: streak, progress khatam, tombol lanjut baca.
 * Hanya tampil untuk user yang login.
 */
const ReadingProgressWidget: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { lastRead } = useLastRead();
    const { streak, todayCount, loading: statsLoading } = useReadingStats();
    const { target, isCompleted, stats } = useKhatam();

    if (!user || statsLoading) return null;

    const activeStats = target && !isCompleted ? stats : null;

    return (
        <div className="mb-8 rounded-2xl border border-border/30 bg-card p-4 md:p-5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Streak */}
                <div className="flex items-center gap-3 sm:pr-5 sm:border-r border-border/30">
                    <div className="w-11 h-11 rounded-full bg-orange-500/10 flex items-center justify-center">
                        <Flame className="w-5 h-5 text-orange-400" />
                    </div>
                    <div>
                        <p className="text-lg font-bold leading-tight">{streak.current} hari</p>
                        <p className="text-xs text-muted-foreground">
                            streak • {todayCount} ayat hari ini
                        </p>
                    </div>
                </div>

                {/* Khatam progress */}
                <div className="flex-1 min-w-0">
                    {activeStats ? (
                        <div>
                            <div className="flex items-center justify-between text-xs mb-1.5">
                                <span className="flex items-center gap-1 text-muted-foreground">
                                    <Target className="w-3.5 h-3.5 text-emerald-500" /> Khatam {activeStats.percent}%
                                </span>
                                <span className="text-muted-foreground">
                                    {activeStats.dailyQuota} ayat/hari • {activeStats.daysLeft} hari lagi
                                </span>
                            </div>
                            <ProgressBar value={activeStats.percent} className="h-2" />
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            {isCompleted
                                ? 'Alhamdulillah, khatam! Mulai target baru di halaman Progress.'
                                : 'Belum ada target khatam — tetapkan di halaman Progress.'}
                        </p>
                    )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0">
                    {lastRead && (
                        <Button
                            size="sm"
                            onClick={() => navigate(`/qiraati/surat/${lastRead.surat_nomor}#ayat-${lastRead.ayat_nomor}`)}
                        >
                            <BookOpen className="w-4 h-4 mr-1.5" />
                            Lanjut: {lastRead.surat_nama} : {lastRead.ayat_nomor}
                        </Button>
                    )}
                    <Button size="sm" variant="ghost" asChild className="text-muted-foreground">
                        <Link to="/progress">
                            Detail <ChevronRight className="w-4 h-4" />
                        </Link>
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default ReadingProgressWidget;
