import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

export interface ApiStatus {
  name: string;
  url: string;
  status: 'online' | 'offline' | 'checking' | 'error';
  responseTime: number | null;
  lastChecked: Date | null;
  errorMessage?: string;
}

type CheckResult = Pick<ApiStatus, 'status' | 'responseTime' | 'lastChecked' | 'errorMessage'>;

const CHECK_TIMEOUT_MS = 5000;
const CHECK_INTERVAL_MS = 5 * 60 * 1000;

// Layanan yang benar-benar dipakai aplikasi: database Supabase dan tiga jalur proxy
// same-origin ke equran.id. Tiap jalur dicek dengan permintaan GET terkecil yang ada.
const EQURAN_SERVICES = [
  { name: 'Al-Quran (equran.id)', url: '/equran-api/surat/114' },
  { name: 'Jadwal Sholat (equran.id)', url: '/equran-api/shalat/provinsi' },
  { name: 'Doa (equran.id)', url: '/equran-doa/1' },
] as const;

const SUPABASE_SERVICE = { name: 'Supabase Database', url: 'Supabase Cloud' } as const;

const checkSupabase = async (): Promise<CheckResult> => {
  const startTime = Date.now();
  try {
    const { error } = await supabase.from('homepage_content').select('id').limit(1);
    const responseTime = Date.now() - startTime;
    if (error) {
      return { status: 'error', responseTime, lastChecked: new Date(), errorMessage: error.message };
    }
    return { status: 'online', responseTime, lastChecked: new Date() };
  } catch (error) {
    return {
      status: 'offline',
      responseTime: null,
      lastChecked: new Date(),
      errorMessage: error instanceof Error ? error.message : 'Unknown error',
    };
  }
};

const checkJsonEndpoint = async (url: string): Promise<CheckResult> => {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  const startTime = Date.now();

  try {
    const response = await fetch(url, { signal: controller.signal });
    const responseTime = Date.now() - startTime;

    if (!response.ok) {
      return {
        status: 'error',
        responseTime,
        lastChecked: new Date(),
        errorMessage: `HTTP ${response.status}: ${response.statusText}`,
      };
    }

    // Bila jalur proxy tidak terpasang, server menjawab 200 dengan index.html (fallback SPA).
    // Tanpa pemeriksaan ini jalur yang hilang akan terlihat "online".
    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('json')) {
      return {
        status: 'error',
        responseTime,
        lastChecked: new Date(),
        errorMessage: 'Jawaban bukan JSON; jalur proxy kemungkinan tidak terpasang',
      };
    }

    return { status: 'online', responseTime, lastChecked: new Date() };
  } catch (error) {
    return {
      status: 'offline',
      responseTime: null,
      lastChecked: new Date(),
      errorMessage: error instanceof Error ? error.message : 'Connection failed',
    };
  } finally {
    clearTimeout(timeoutId);
  }
};

export const useApiMonitor = () => {
  const [apiStatuses, setApiStatuses] = useState<ApiStatus[]>(() =>
    [SUPABASE_SERVICE, ...EQURAN_SERVICES].map((service) => ({
      ...service,
      status: 'checking',
      responseTime: null,
      lastChecked: null,
    }))
  );

  const checkAllApis = useCallback(async () => {
    const results = await Promise.all([
      checkSupabase(),
      ...EQURAN_SERVICES.map((service) => checkJsonEndpoint(service.url)),
    ]);

    setApiStatuses((prev) =>
      prev.map((api, index) => ({ ...api, errorMessage: undefined, ...results[index] }))
    );
  }, []);

  useEffect(() => {
    checkAllApis();
    const interval = setInterval(checkAllApis, CHECK_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [checkAllApis]);

  const onlineCount = apiStatuses.filter((api) => api.status === 'online').length;
  const overallStatus =
    onlineCount === apiStatuses.length ? 'healthy' : onlineCount === 0 ? 'critical' : 'warning';

  const responseTimes = apiStatuses
    .map((api) => api.responseTime)
    .filter((time): time is number => time !== null);
  const averageResponseTime = responseTimes.length
    ? Math.round(responseTimes.reduce((sum, time) => sum + time, 0) / responseTimes.length)
    : null;

  return {
    apiStatuses,
    checkAllApis,
    overallStatus,
    averageResponseTime,
    lastUpdated: new Date(),
  };
};
