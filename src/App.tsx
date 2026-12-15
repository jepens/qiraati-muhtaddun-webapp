import React, { Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/sonner';
import { Toaster as RadixToaster } from '@/components/ui/toaster';
import Layout from '@/components/Layout';
import AdminRoute from '@/components/AdminRoute';
import { AuthProvider } from '@/providers/auth-provider';
import { SmartReaderProvider } from '@/providers/SmartReaderContext';
import LoadingFallback from '@/components/LoadingFallback';
import { PWAPrompt } from '@/components/PWAPrompt';
import { LinkResultNotice } from '@/components/LinkResultNotice';
import ErrorBoundary from '@/components/ErrorBoundary';

// Lazy load pages
const Homepage = React.lazy(() => import('@/pages/Homepage'));
const Qiraati = React.lazy(() => import('@/pages/Qiraati'));
const SurahDetail = React.lazy(() => import('@/pages/SurahDetail'));
const ContinueReading = React.lazy(() => import('@/pages/ContinueReading'));
const JadwalSholat = React.lazy(() => import('@/pages/JadwalSholat'));
const Kegiatan = React.lazy(() => import('@/pages/Kegiatan'));
const Galeri = React.lazy(() => import('@/pages/Galeri'));
const TentangKami = React.lazy(() => import('@/pages/TentangKami'));
const GameLayout = React.lazy(() => import('@/pages/game/GameLayout'));
const GameHub = React.lazy(() => import('@/pages/game/GameHub'));
const TebakAyat = React.lazy(() => import('@/pages/game/TebakAyat'));
const MemoryCard = React.lazy(() => import('@/pages/game/MemoryCard'));
const SambungAyat = React.lazy(() => import('@/pages/game/SambungAyat'));
const NotFound = React.lazy(() => import('@/pages/NotFound'));
const Login = React.lazy(() => import('@/pages/Login'));
const Dashboard = React.lazy(() => import('@/pages/admin/Dashboard'));
const Doa = React.lazy(() => import('@/pages/Doa'));
const DoaDetail = React.lazy(() => import('@/pages/DoaDetail'));
const Bookmark = React.lazy(() => import('@/pages/Bookmark'));
const ProgressPage = React.lazy(() => import('@/pages/Progress'));
const KebijakanPrivasi = React.lazy(() => import('@/pages/KebijakanPrivasi'));
const SyaratKetentuan = React.lazy(() => import('@/pages/SyaratKetentuan'));
// AI Qur'an Companion: an isolated module (MVP_SPEC.md); its own chunk, its own routes.
const CompanionRoutes = React.lazy(() => import('@/modules/companion/routes'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 min — avoid refetching server state on every mount
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <AuthProvider>
          <SmartReaderProvider>
            <ErrorBoundary>
              <Suspense fallback={<LoadingFallback />}>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/" element={<Homepage />} />
                    <Route path="/qiraati" element={<Qiraati />} />
                    <Route path="/qiraati/surat/:id" element={<SurahDetail />} />
                    <Route path="/qiraati/lanjutkan" element={<ContinueReading />} />
                    <Route path="/game" element={<GameLayout />}>
                      <Route index element={<GameHub />} />
                      <Route path="tebak-ayat" element={<TebakAyat />} />
                      <Route path="memory-card" element={<MemoryCard />} />
                      <Route path="sambung-ayat" element={<SambungAyat />} />
                    </Route>
                    <Route path="/jadwal-sholat" element={<JadwalSholat />} />
                    <Route path="/kegiatan" element={<Kegiatan />} />
                    <Route path="/galeri" element={<Galeri />} />
                    <Route path="/tentang-kami" element={<TentangKami />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/doa" element={<Doa />} />
                    <Route path="/doa/:id" element={<DoaDetail />} />
                    <Route path="/bookmark" element={<Bookmark />} />
                    <Route path="/progress" element={<ProgressPage />} />
                    <Route path="/kebijakan-privasi" element={<KebijakanPrivasi />} />
                    <Route path="/syarat-ketentuan" element={<SyaratKetentuan />} />
                    <Route path="/belajar/*" element={<CompanionRoutes />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                  {/* Admin routes — outside Layout to use its own sidebar layout */}
                  <Route
                    path="/admin/*"
                    element={
                      <AdminRoute>
                        <Dashboard />
                      </AdminRoute>
                    }
                  />
                </Routes>
              </Suspense>
            </ErrorBoundary>
            <PWAPrompt />
            <LinkResultNotice />
            <Toaster />
            <RadixToaster />
          </SmartReaderProvider>
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  );
}

export default App;
