import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Flame, Target, BookOpen, CalendarDays, LogIn, Trophy,
    Pencil, Trash2, MapPin, TrendingUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress as ProgressBar } from '@/components/ui/progress';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/hooks/use-auth';
import { useSurahList } from '@/hooks/useQuran';
import { useLastRead } from '@/hooks/useLastRead';
import { useReadingStats, useKhatam } from '@/hooks/useReadingProgress';
import { useToast } from '@/hooks/use-toast';
import {
    TOTAL_AYAT, SURAH_AYAT_COUNTS, toGlobalAyat, fromGlobalAyat, getJuz, localDateStr,
} from '@/utils/quranMeta';

/* ── Heatmap ─────────────────────────────────────────────────────────── */

const HEATMAP_WEEKS = 16;

function heatColor(count: number): string {
    if (count <= 0) return 'bg-muted/30';
    if (count < 10) return 'bg-emerald-900/70';
    if (count < 30) return 'bg-emerald-700';
    if (count < 60) return 'bg-emerald-500';
    return 'bg-emerald-400';
}

const Heatmap: React.FC<{ days: { read_date: string; ayat_count: number }[] }> = ({ days }) => {
    const weeks = useMemo(() => {
        const map = new Map(days.map((d) => [d.read_date, d.ayat_count]));
        const today = new Date();
        // Mulai dari Senin, HEATMAP_WEEKS minggu ke belakang
        const cells: { date: string; count: number }[] = [];
        const totalDays = HEATMAP_WEEKS * 7;
        const dayOfWeek = (today.getDay() + 6) % 7; // Senin = 0
        for (let i = totalDays - (7 - dayOfWeek); i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = localDateStr(d);
            cells.push({ date: key, count: map.get(key) ?? 0 });
        }
        const result: { date: string; count: number }[][] = [];
        for (let i = 0; i < cells.length; i += 7) result.push(cells.slice(i, i + 7));
        return result;
    }, [days]);

    return (
        <div>
            <div className="flex gap-1 overflow-x-auto pb-2">
                {weeks.map((week, wi) => (
                    <div key={wi} className="flex flex-col gap-1">
                        {week.map((cell) => (
                            <div
                                key={cell.date}
                                title={`${cell.date} — ${cell.count} ayat`}
                                className={`w-3.5 h-3.5 rounded-sm ${heatColor(cell.count)}`}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                <span>Sedikit</span>
                {[0, 5, 15, 40, 70].map((c) => (
                    <div key={c} className={`w-3 h-3 rounded-sm ${heatColor(c)}`} />
                ))}
                <span>Banyak</span>
            </div>
        </div>
    );
};

/* ── Dialog pilih posisi (surah + ayat) ──────────────────────────────── */

const PositionPicker: React.FC<{
    surahs: { nomor: number; namaLatin: string }[];
    surah: number;
    ayat: number;
    onChange: (surah: number, ayat: number) => void;
}> = ({ surahs, surah, ayat, onChange }) => {
    const maxAyat = SURAH_AYAT_COUNTS[surah - 1] ?? 1;
    return (
        <div className="flex gap-2">
            <Select value={String(surah)} onValueChange={(v) => onChange(Number(v), 1)}>
                <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Pilih surat" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                    {surahs.map((s) => (
                        <SelectItem key={s.nomor} value={String(s.nomor)}>
                            {s.nomor}. {s.namaLatin}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <Input
                type="number"
                min={1}
                max={maxAyat}
                value={ayat}
                onChange={(e) => {
                    const v = Math.min(maxAyat, Math.max(1, Number(e.target.value) || 1));
                    onChange(surah, v);
                }}
                className="w-24"
                aria-label="Nomor ayat"
            />
        </div>
    );
};

/* ── Halaman ─────────────────────────────────────────────────────────── */

const ProgressPage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const { toast } = useToast();
    const { surahs } = useSurahList();
    const { lastRead } = useLastRead();
    const { days, streak, todayCount, totalAyat, loading: statsLoading } = useReadingStats();
    const { target, isCompleted, stats, loading: khatamLoading, createTarget, updateTarget, deleteTarget } = useKhatam();

    // Dialog target
    const [targetDialogOpen, setTargetDialogOpen] = useState(false);
    const [durationDays, setDurationDays] = useState(30);
    const [customDate, setCustomDate] = useState('');
    const [startFrom, setStartFrom] = useState<'awal' | 'lastread'>('awal');

    // Dialog posisi
    const [posDialogOpen, setPosDialogOpen] = useState(false);
    const [posSurah, setPosSurah] = useState(1);
    const [posAyat, setPosAyat] = useState(1);

    const surahName = (nomor: number) =>
        surahs.find((s) => s.nomor === nomor)?.namaLatin ?? `Surat ${nomor}`;

    const positionInfo = useMemo(() => {
        if (!target || target.position <= 0) return null;
        const pos = fromGlobalAyat(target.position);
        if (!pos) return null;
        return { ...pos, juz: getJuz(pos.surah, pos.ayat) };
    }, [target]);

    const activeTarget = target && !isCompleted ? target : null;

    /* ── Guest gate ── */
    if (!user) {
        return (
            <div className="container mx-auto px-4 py-16 max-w-lg text-center">
                <div className="rounded-2xl border border-border/30 bg-card p-8">
                    <TrendingUp className="w-12 h-12 mx-auto mb-4 text-emerald-500" />
                    <h1 className="text-2xl font-bold mb-2">Progress Baca</h1>
                    <p className="text-muted-foreground mb-6">
                        Masuk untuk melihat streak membaca, heatmap aktivitas, dan target khatam Anda —
                        tersinkron di semua perangkat.
                    </p>
                    <Button onClick={() => navigate('/login')}>
                        <LogIn className="w-4 h-4 mr-2" /> Masuk / Daftar
                    </Button>
                </div>
            </div>
        );
    }

    const openCreateDialog = () => {
        setDurationDays(30);
        setCustomDate('');
        setStartFrom(lastRead ? 'lastread' : 'awal');
        setTargetDialogOpen(true);
    };

    const handleCreateTarget = async () => {
        let targetDate = customDate;
        if (!targetDate) {
            const d = new Date();
            d.setDate(d.getDate() + durationDays);
            targetDate = localDateStr(d);
        }
        if (targetDate <= localDateStr()) {
            toast({ variant: 'destructive', title: 'Tanggal tidak valid', description: 'Tanggal target harus setelah hari ini.' });
            return;
        }
        let startPosition = 0;
        if (startFrom === 'lastread' && lastRead) {
            startPosition = toGlobalAyat(lastRead.surat_nomor, lastRead.ayat_nomor) ?? 0;
        }
        try {
            await createTarget.mutateAsync({ targetDate, startPosition });
            setTargetDialogOpen(false);
            toast({ title: 'Target khatam dibuat', description: 'Bismillah, semoga istiqamah! 🤲' });
        } catch {
            toast({ variant: 'destructive', title: 'Gagal', description: 'Tidak dapat membuat target. Coba lagi.' });
        }
    };

    const openPosDialog = () => {
        if (positionInfo) {
            setPosSurah(positionInfo.surah);
            setPosAyat(positionInfo.ayat);
        } else {
            setPosSurah(1);
            setPosAyat(1);
        }
        setPosDialogOpen(true);
    };

    const handleSetPosition = async () => {
        if (!activeTarget) return;
        const global = toGlobalAyat(posSurah, posAyat);
        if (global === null) return;
        try {
            await updateTarget.mutateAsync({ id: activeTarget.id, position: global });
            setPosDialogOpen(false);
            toast({ title: 'Posisi diperbarui', description: `${surahName(posSurah)} : ${posAyat}` });
        } catch {
            toast({ variant: 'destructive', title: 'Gagal', description: 'Tidak dapat memperbarui posisi.' });
        }
    };

    const statusBadge = stats && (
        {
            'on-track': { text: 'Sesuai jadwal', cls: 'bg-emerald-500/15 text-emerald-400' },
            ahead: { text: 'Lebih cepat 🎉', cls: 'bg-sky-500/15 text-sky-400' },
            behind: { text: 'Perlu dikejar', cls: 'bg-amber-500/15 text-amber-400' },
            completed: { text: 'Khatam! 🎉', cls: 'bg-violet-500/15 text-violet-400' },
        } as const
    )[stats.status];

    return (
        <div className="container mx-auto px-4 py-8 max-w-4xl">
            <div className="mb-8">
                <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
                    <TrendingUp className="w-7 h-7 text-emerald-500" /> Progress Baca
                </h1>
                <p className="text-muted-foreground mt-1">
                    Aktivitas membaca Al-Qur'an dan target khatam Anda.
                </p>
            </div>

            {/* ── Kartu streak ── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
                {statsLoading ? (
                    Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)
                ) : (
                    <>
                        <div className="rounded-xl border border-border/30 bg-card p-4">
                            <div className="flex items-center gap-1.5 text-orange-400 text-xs font-medium mb-1">
                                <Flame className="w-4 h-4" /> Streak
                            </div>
                            <p className="text-2xl font-bold">{streak.current} <span className="text-sm font-normal text-muted-foreground">hari</span></p>
                        </div>
                        <div className="rounded-xl border border-border/30 bg-card p-4">
                            <div className="flex items-center gap-1.5 text-amber-400 text-xs font-medium mb-1">
                                <Trophy className="w-4 h-4" /> Terpanjang
                            </div>
                            <p className="text-2xl font-bold">{streak.longest} <span className="text-sm font-normal text-muted-foreground">hari</span></p>
                        </div>
                        <div className="rounded-xl border border-border/30 bg-card p-4">
                            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium mb-1">
                                <BookOpen className="w-4 h-4" /> Hari ini
                            </div>
                            <p className="text-2xl font-bold">{todayCount} <span className="text-sm font-normal text-muted-foreground">ayat</span></p>
                        </div>
                        <div className="rounded-xl border border-border/30 bg-card p-4">
                            <div className="flex items-center gap-1.5 text-sky-400 text-xs font-medium mb-1">
                                <CalendarDays className="w-4 h-4" /> 6 bulan
                            </div>
                            <p className="text-2xl font-bold">{totalAyat.toLocaleString('id-ID')} <span className="text-sm font-normal text-muted-foreground">ayat</span></p>
                        </div>
                    </>
                )}
            </div>

            {/* ── Kartu khatam ── */}
            <div className="rounded-2xl border border-border/30 bg-card p-6 mb-6">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="font-semibold flex items-center gap-2">
                        <Target className="w-5 h-5 text-emerald-500" /> Target Khatam
                    </h2>
                    {stats && statusBadge && (
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${statusBadge.cls}`}>
                            {statusBadge.text}
                        </span>
                    )}
                </div>

                {khatamLoading ? (
                    <Skeleton className="h-28 rounded-xl" />
                ) : isCompleted && target ? (
                    <div className="text-center py-6">
                        <Trophy className="w-14 h-14 mx-auto mb-3 text-amber-400" />
                        <p className="text-xl font-bold mb-1">Alhamdulillah, khatam! 🎉</p>
                        <p className="text-muted-foreground text-sm mb-5">
                            Anda menyelesaikan 30 juz. Semoga menjadi amal jariyah.
                        </p>
                        <Button onClick={openCreateDialog}>Mulai Target Baru</Button>
                    </div>
                ) : activeTarget && stats ? (
                    <div className="space-y-4">
                        <div>
                            <div className="flex items-baseline justify-between mb-2">
                                <span className="text-2xl font-bold">{stats.percent}%</span>
                                <span className="text-xs text-muted-foreground">
                                    {activeTarget.position.toLocaleString('id-ID')} / {TOTAL_AYAT.toLocaleString('id-ID')} ayat
                                </span>
                            </div>
                            <ProgressBar value={stats.percent} className="h-2.5" />
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                            <div>
                                <p className="text-muted-foreground text-xs mb-0.5">Posisi</p>
                                <p className="font-medium flex items-center gap-1">
                                    <MapPin className="w-3.5 h-3.5 text-emerald-500" />
                                    {positionInfo
                                        ? `${surahName(positionInfo.surah)} : ${positionInfo.ayat}`
                                        : 'Belum mulai'}
                                </p>
                                {positionInfo && (
                                    <p className="text-xs text-muted-foreground">Juz {positionInfo.juz}</p>
                                )}
                            </div>
                            <div>
                                <p className="text-muted-foreground text-xs mb-0.5">Kuota harian</p>
                                <p className="font-medium">{stats.dailyQuota} ayat/hari</p>
                            </div>
                            <div>
                                <p className="text-muted-foreground text-xs mb-0.5">Sisa waktu</p>
                                <p className="font-medium">{stats.daysLeft} hari</p>
                            </div>
                            <div>
                                <p className="text-muted-foreground text-xs mb-0.5">Target</p>
                                <p className="font-medium">
                                    {new Date(activeTarget.target_date + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-2 pt-1">
                            {positionInfo && (
                                <Button size="sm" onClick={() => navigate(`/qiraati/surat/${positionInfo.surah}#ayat-${positionInfo.ayat}`)}>
                                    <BookOpen className="w-4 h-4 mr-1.5" /> Lanjut Baca
                                </Button>
                            )}
                            <Button size="sm" variant="outline" onClick={openPosDialog}>
                                <Pencil className="w-4 h-4 mr-1.5" /> Atur Posisi
                            </Button>
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button size="sm" variant="ghost" className="text-muted-foreground hover:text-destructive">
                                        <Trash2 className="w-4 h-4 mr-1.5" /> Hapus Target
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Hapus target khatam?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            Progress khatam target ini akan dihapus. Streak dan riwayat baca harian tetap tersimpan.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Batal</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => deleteTarget.mutate(activeTarget.id)}>
                                            Hapus
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-6">
                        <Target className="w-12 h-12 mx-auto mb-3 text-muted-foreground/40" />
                        <p className="text-muted-foreground text-sm mb-4">
                            Belum ada target khatam. Tetapkan target, dan progress akan tercatat otomatis saat Anda membaca.
                        </p>
                        <Button onClick={openCreateDialog}>
                            <Target className="w-4 h-4 mr-2" /> Mulai Target Khatam
                        </Button>
                    </div>
                )}
            </div>

            {/* ── Heatmap ── */}
            <div className="rounded-2xl border border-border/30 bg-card p-6">
                <h2 className="font-semibold flex items-center gap-2 mb-4">
                    <CalendarDays className="w-5 h-5 text-emerald-500" /> Aktivitas {HEATMAP_WEEKS} Minggu Terakhir
                </h2>
                {statsLoading ? <Skeleton className="h-28 rounded-xl" /> : <Heatmap days={days} />}
                <p className="text-xs text-muted-foreground mt-3">
                    Ayat terhitung otomatis saat terlihat di layar beberapa saat atau saat audionya diputar.
                </p>
            </div>

            {/* ── Dialog buat target ── */}
            <Dialog open={targetDialogOpen} onOpenChange={setTargetDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Target Khatam Baru</DialogTitle>
                        <DialogDescription>
                            Tentukan tenggat dan posisi awal. Kuota harian dihitung otomatis.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div>
                            <p className="text-sm font-medium mb-2">Durasi</p>
                            <div className="flex gap-2">
                                {[30, 60, 90].map((d) => (
                                    <button
                                        key={d}
                                        onClick={() => { setDurationDays(d); setCustomDate(''); }}
                                        className={`flex-1 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${!customDate && durationDays === d
                                            ? 'bg-emerald-600 text-white border-emerald-600'
                                            : 'bg-card border-border/50 text-muted-foreground hover:text-foreground'
                                            }`}
                                    >
                                        {d} hari
                                    </button>
                                ))}
                            </div>
                            <div className="mt-2">
                                <p className="text-xs text-muted-foreground mb-1">atau tanggal tertentu:</p>
                                <Input
                                    type="date"
                                    value={customDate}
                                    min={localDateStr()}
                                    onChange={(e) => setCustomDate(e.target.value)}
                                />
                            </div>
                        </div>
                        <div>
                            <p className="text-sm font-medium mb-2">Mulai dari</p>
                            <div className="space-y-2">
                                <label className="flex items-center gap-2 cursor-pointer text-sm">
                                    <input
                                        type="radio"
                                        checked={startFrom === 'awal'}
                                        onChange={() => setStartFrom('awal')}
                                        className="accent-emerald-500"
                                    />
                                    Awal mushaf (Al-Fatihah)
                                </label>
                                {lastRead && (
                                    <label className="flex items-center gap-2 cursor-pointer text-sm">
                                        <input
                                            type="radio"
                                            checked={startFrom === 'lastread'}
                                            onChange={() => setStartFrom('lastread')}
                                            className="accent-emerald-500"
                                        />
                                        Lanjut dari terakhir dibaca ({lastRead.surat_nama} : {lastRead.ayat_nomor})
                                    </label>
                                )}
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTargetDialogOpen(false)}>Batal</Button>
                        <Button onClick={handleCreateTarget} disabled={createTarget.isPending}>
                            {createTarget.isPending ? 'Menyimpan…' : 'Mulai Target'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* ── Dialog atur posisi ── */}
            <Dialog open={posDialogOpen} onOpenChange={setPosDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Atur Posisi Khatam</DialogTitle>
                        <DialogDescription>
                            Pilih ayat terakhir yang sudah selesai Anda baca (misal saat membaca dari mushaf fisik).
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-2">
                        <PositionPicker
                            surahs={surahs}
                            surah={posSurah}
                            ayat={posAyat}
                            onChange={(s, a) => { setPosSurah(s); setPosAyat(a); }}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPosDialogOpen(false)}>Batal</Button>
                        <Button onClick={handleSetPosition} disabled={updateTarget.isPending}>
                            {updateTarget.isPending ? 'Menyimpan…' : 'Simpan Posisi'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default ProgressPage;
