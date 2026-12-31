import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { isFirebaseConfigured } from './services/firebase';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DepartmentProvider } from './contexts/DepartmentContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { KidneyEmblem } from './components/KidneyEmblem';
import { AppLayout } from './components/AppLayout';
import { SetupRequiredPage } from './pages/SetupRequiredPage';
import { AuthPage } from './pages/AuthPage';
import { PendingApprovalPage } from './pages/PendingApprovalPage';
import { DashboardPage } from './pages/DashboardPage';
import { PatientDetailPage } from './pages/PatientDetailPage';
import { ConsultsPage } from './pages/ConsultsPage';
import { ArchivePage } from './pages/ArchivePage';
import { CalculatorsPage } from './pages/CalculatorsPage';
import { StatsPage } from './pages/StatsPage';
import { AdminPage } from './pages/AdminPage';

const AppRoutes: React.FC = () => {
  const { firebaseUser, loading, isApproved, isAdmin } = useAuth();

  if (!isFirebaseConfigured) {
    return <SetupRequiredPage />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4 p-4">
        <KidneyEmblem className="w-20 h-20 animate-pulse" />
        <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
          جاري تحميل نظام قسم الكلى...
        </p>
      </div>
    );
  }

  if (!firebaseUser) {
    return <AuthPage />;
  }

  if (!isApproved) {
    return <PendingApprovalPage />;
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route
          path="/"
          element={
            <ErrorBoundary sectionName="المرضى النشطون">
              <DashboardPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/patients/:patientId"
          element={
            <ErrorBoundary sectionName="ملف المريض">
              <PatientDetailPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/consults"
          element={
            <ErrorBoundary sectionName="العروض الجارية">
              <ConsultsPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/calculators"
          element={
            <ErrorBoundary sectionName="الحاسبات الطبية">
              <CalculatorsPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/stats"
          element={
            <ErrorBoundary sectionName="الإحصائيات الشهرية">
              <StatsPage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/archive"
          element={
            <ErrorBoundary sectionName="الأرشيف">
              <ArchivePage />
            </ErrorBoundary>
          }
        />
        <Route
          path="/admin"
          element={
            isAdmin ? (
              <ErrorBoundary sectionName="إدارة القسم">
                <AdminPage />
              </ErrorBoundary>
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
};

export const App: React.FC = () => {
  return (
    <ErrorBoundary sectionName="التطبيق الرئيسي">
      <ThemeProvider>
        <AuthProvider>
          <DepartmentProvider>
            <BrowserRouter>
              <PwaUpdateBanner />
              <AppRoutes />
            </BrowserRouter>
          </DepartmentProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default App;
