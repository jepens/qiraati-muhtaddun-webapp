import { Navigate, Route, Routes } from 'react-router-dom';
import Landing from './pages/Landing';
import LessonPage from './pages/Lesson';
import Path from './pages/Path';
import Placement from './pages/Placement';
import ProgressPage from './pages/Progress';

/**
 * Route tree of the AI Qur'an Companion, mounted by the host at /belajar/* (lazy, so the host
 * bundle does not grow). Host code must not import anything else from this module.
 */
export default function CompanionRoutes() {
  return (
    <Routes>
      <Route index element={<Landing />} />
      <Route path="penempatan" element={<Placement />} />
      <Route path="jalur" element={<Path />} />
      <Route path="pelajaran/:lessonId" element={<LessonPage />} />
      <Route path="kemajuan" element={<ProgressPage />} />
      <Route path="*" element={<Navigate to="/belajar" replace />} />
    </Routes>
  );
}
