import { StrictMode, lazy, Suspense, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './index.css';
import { AuthProvider, ThemeProvider, ToastProvider, useAuth } from './context/AppContext';
import { Layout } from './components/Layout';
import { Loading } from './components/ui';
import LoginPage from './pages/LoginPage';

const Dashboard = lazy(() => import('./pages/DashboardPage'));
const Hunters = lazy(() => import('./pages/HuntersPage'));
const HunterProfile = lazy(() => import('./pages/HunterProfilePage'));
const Missions = lazy(() => import('./pages/MissionsPage'));
const MissionDetail = lazy(() => import('./pages/MissionDetailPage'));
const Licenses = lazy(() => import('./pages/LicensesPage'));
const Rankings = lazy(() => import('./pages/RankingsPage'));
const Statistics = lazy(() => import('./pages/StatisticsPage'));
const Reports = lazy(() => import('./pages/ReportsPage'));
const Admin = lazy(() => import('./pages/AdminPage'));
const MyDossier = lazy(() => import('./pages/MyDossierPage'));
const Account = lazy(() => import('./pages/AccountPage'));

function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth();
  return isAdmin ? <>{children}</> : <Navigate to="/" replace />;
}

function AppRoutes() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <div className="grid h-full place-items-center"><Loading label="Verifying credentials…" /></div>;
  if (!user) return <Routes><Route path="*" element={<LoginPage />} /></Routes>;
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={isAdmin ? <Dashboard /> : <MyDossier />} />
          <Route path="hunters" element={<AdminOnly><Hunters /></AdminOnly>} />
          <Route path="hunters/:id" element={<AdminOnly><HunterProfile /></AdminOnly>} />
          <Route path="missions" element={<Missions />} />
          <Route path="missions/:id" element={<MissionDetail />} />
          <Route path="licenses" element={<AdminOnly><Licenses /></AdminOnly>} />
          <Route path="rankings" element={<Rankings />} />
          <Route path="statistics" element={<AdminOnly><Statistics /></AdminOnly>} />
          <Route path="reports" element={<AdminOnly><Reports /></AdminOnly>} />
          <Route path="admin" element={<AdminOnly><Admin /></AdminOnly>} />
          <Route path="account" element={<Account />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
);
