import { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { DashboardLayout } from './layouts/DashboardLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { SchoolProfilePage } from './pages/school/SchoolProfilePage';
import { AcademicYearsPage, SemestersPage } from './pages/settings/AcademicPages';
import { AppSettingsPage } from './pages/settings/AppSettingsPage';
import { AuditLogsPage } from './pages/settings/AuditLogsPage';
import { PermissionsPage } from './pages/settings/PermissionsPage';
import {
  ParentsDirectoryPage,
  StudentsDirectoryPage,
  TeachersDirectoryPage,
} from './pages/users/DirectoryPages';
import { UserManagementPage } from './pages/users/UserManagementPage';
import type { AppRouteKey } from './types';

function AppRouter() {
  const { gateState, hasPermission } = useAuth();
  const [activeRoute, setActiveRoute] = useState<AppRouteKey>('dashboard');

  if (gateState === 'LOADING') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-slate-300 border-t-[#0B1F3A]" />
          <p className="mt-3 text-sm font-medium text-slate-600">
            Memverifikasi sesi dan hak akses SIPENA RAPOR...
          </p>
        </div>
      </div>
    );
  }

  if (gateState !== 'AUTHENTICATED') {
    return <LoginPage />;
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'school':
        return hasPermission('school.view') ? (
          <SchoolProfilePage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'users':
        return hasPermission('users.view') ? (
          <UserManagementPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'teachers':
        return hasPermission('teachers.view') ? (
          <TeachersDirectoryPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'students':
        return hasPermission('students.view') ? (
          <StudentsDirectoryPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'parents':
        return hasPermission('parents.view') ? (
          <ParentsDirectoryPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'academic-years':
        return hasPermission('academic.view') ? (
          <AcademicYearsPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'semesters':
        return hasPermission('academic.view') ? (
          <SemestersPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'permissions':
        return hasPermission('roles.manage') ? (
          <PermissionsPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'audit-logs':
        return hasPermission('audit.view') ? (
          <AuditLogsPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'settings':
        return hasPermission('settings.manage') ? (
          <AppSettingsPage />
        ) : (
          <DashboardPage onNavigate={setActiveRoute} />
        );
      case 'dashboard':
      default:
        return <DashboardPage onNavigate={setActiveRoute} />;
    }
  };

  return (
    <DashboardLayout activeRoute={activeRoute} onNavigate={setActiveRoute}>
      {renderPage()}
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <NotificationProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </NotificationProvider>
    </ErrorBoundary>
  );
}
