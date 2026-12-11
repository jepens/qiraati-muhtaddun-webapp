import React, { Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import AdminSidebar from '@/components/admin/AdminSidebar';
import AdminHeader from '@/components/admin/AdminHeader';
import Overview from './Overview';
import AdminBeranda from './Beranda';
import AdminKegiatan from './Kegiatan';
import AdminGaleri from './Galeri';
import AdminTentangKami from './TentangKami';
import AdminMonitoring from './Monitoring';
import Pengaturan from './Pengaturan';
import UserManagement from './UserManagement';

// AI Qur'an Companion cohort view: lives in the isolated module (MVP_SPEC.md, ADR-005) and is only
// registered here, lazily, so the admin bundle does not carry it.
const CompanionCohort = React.lazy(() => import('@/modules/companion/admin/CohortPage'));

const Dashboard: React.FC = () => {
  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset>
        <AdminHeader />
        <div className="flex-1">
          <Routes>
            <Route index element={<Overview />} />
            <Route path="beranda" element={<AdminBeranda />} />
            <Route path="kegiatan" element={<AdminKegiatan />} />
            <Route path="galeri" element={<AdminGaleri />} />
            <Route path="tentang-kami" element={<AdminTentangKami />} />
            <Route path="monitoring" element={<AdminMonitoring />} />
            <Route path="pengaturan" element={<Pengaturan />} />
            <Route path="users" element={<UserManagement />} />
            <Route
              path="belajar"
              element={
                <Suspense fallback={<div className="p-6 text-sm text-muted-foreground">Memuat…</div>}>
                  <CompanionCohort />
                </Suspense>
              }
            />
          </Routes>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default Dashboard;