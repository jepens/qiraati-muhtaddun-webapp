import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/use-auth';
import { canPostScore } from '@/lib/gameScores';

export type GameType = 'tebak-ayat' | 'memory-card' | 'sambung-ayat';

export interface GameScore {
    id: string;
    user_id: string;
    user_name: string;
    game_type: GameType;
    score: number;
    correct_answers: number;
    total_questions: number;
    accuracy: number;
    time_seconds: number;
    played_at: string;
}

export interface LeaderboardEntry {
    user_id: string;
    user_name: string;
    total_games: number;
    total_correct: number;
    total_questions: number;
    best_score: number;
    best_accuracy: number;
    total_time: number;
}

export function useGameScores() {
    const { user } = useAuth();

    const saveScore = useCallback(async (data: {
        game_type: GameType;
        score: number;
        correct_answers: number;
        total_questions: number;
        accuracy: number;
        time_seconds: number;
    }) => {
        // Tamu (pengguna anonim dari /belajar) boleh bermain, tetapi skornya tidak dikirim:
        // papan peringkat hanya untuk akun terdaftar, dan database juga menolaknya.
        if (!user || !canPostScore(user)) return null;

        // user_name dan played_at sengaja tidak dikirim: keduanya diisi oleh trigger di
        // database (nama dari akun, waktu dari server), sehingga tidak bisa dipalsukan.
        const { data: result, error } = await supabase
            .from('game_scores')
            .insert({
                user_id: user.id,
                ...data,
            })
            .select()
            .single();

        if (error) {
            console.error('Error saving score:', error);
            return null;
        }

        return result;
    }, [user]);

    // Leaderboard bulan berjalan, diagregasi di database lewat RPC get_leaderboard
    // (lihat supabase/migrations/20261210090000_create_user_feature_tables.sql).
    const getLeaderboard = useCallback(async (
        gameType: GameType,
        limit = 10
    ): Promise<LeaderboardEntry[]> => {
        const { data, error } = await supabase.rpc('get_leaderboard', {
            p_game_type: gameType,
            p_limit: limit,
        });

        if (error || !data) {
            console.error('Error fetching leaderboard:', error);
            return [];
        }

        return (data as LeaderboardEntry[]).map((entry) => ({
            user_id: entry.user_id,
            user_name: entry.user_name,
            total_games: Number(entry.total_games),
            total_correct: Number(entry.total_correct),
            total_questions: Number(entry.total_questions),
            best_score: Number(entry.best_score),
            best_accuracy: Number(entry.best_accuracy),
            total_time: Number(entry.total_time),
        }));
    }, []);

    const getUserStats = useCallback(async (gameType?: GameType) => {
        if (!user) return null;

        let query = supabase
            .from('game_scores')
            .select('*')
            .eq('user_id', user.id)
            .order('played_at', { ascending: false });

        if (gameType) {
            query = query.eq('game_type', gameType);
        }

        const { data, error } = await query;

        if (error || !data) {
            console.error('Error fetching user stats:', error);
            return null;
        }

        const totalGames = data.length;
        const totalCorrect = data.reduce((sum, s) => sum + s.correct_answers, 0);
        const totalQuestions = data.reduce((sum, s) => sum + s.total_questions, 0);
        const avgAccuracy = totalGames > 0
            ? data.reduce((sum, s) => sum + Number(s.accuracy), 0) / totalGames
            : 0;
        const bestScore = totalGames > 0
            ? Math.max(...data.map(s => s.score))
            : 0;

        return {
            totalGames,
            totalCorrect,
            totalQuestions,
            avgAccuracy: Math.round(avgAccuracy * 100) / 100,
            bestScore,
            recentScores: data.slice(0, 5),
        };
    }, [user]);

    return { saveScore, getLeaderboard, getUserStats };
}

export function useLeaderboard(gameType: GameType) {
    const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const { getLeaderboard } = useGameScores();

    const refresh = useCallback(async () => {
        setLoading(true);
        const data = await getLeaderboard(gameType);
        setLeaderboard(data);
        setLoading(false);
    }, [gameType, getLeaderboard]);

    useEffect(() => {
        refresh();
    }, [refresh]);

    return { leaderboard, loading, refresh };
}
