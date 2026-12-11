import { useState, type ReactNode } from 'react';
import {
  Building2,
  CalendarDays,
  CalendarRange,
  FileClock,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import { ROLE_LABELS } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';
import { SchoolCrest } from '../components/SchoolCrest';
import { Modal } from '../components/Modal';
import type { AppRouteKey, PermissionKey } from '../types';

interface NavItem {
  key: AppRouteKey;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: PermissionKey;
  badgeNote?: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'school', label: 'Identitas Sekolah', icon: Building2, permission: 'school.view' },
  { key: 'users', label: 'Manajemen Pengguna', icon: Users, permission: 'users.view' },
  { key: 'teachers', label: 'Data Guru', icon: UserCheck, permission: 'teachers.view', badgeNote: 'Fondasi' },
  { key: 'students', label: 'Data Peserta Didik', icon: GraduationCap, permission: 'students.view', badgeNote: 'Fondasi' },
  { key: 'parents', label: 'Data Orang Tua/Wali', icon: UsersRound, permission: 'parents.view', badgeNote: 'Fondasi' },
  { key: 'academic-years', label: 'Tahun Pelajaran', icon: CalendarRange, permission: 'academic.view' },
  { key: 'semesters', label: 'Semester', icon: CalendarDays, permission: 'academic.view' },
  { key: 'permissions', label: 'Pengaturan Hak Akses', icon: ShieldCheck, permission: 'roles.manage' },
  { key: 'audit-logs', label: 'Audit Log', icon: FileClock, permission: 'audit.view' },
  { key: 'settings', label: 'Pengaturan Aplikasi', icon: Settings, permission: 'settings.manage' },
];

interface DashboardLayoutProps {
  activeRoute: AppRouteKey;
  onNavigate: (route: AppRouteKey) => void;
  children: ReactNode;
}

export function DashboardLayout({ activeRoute, onNavigate, children }: DashboardLayoutProps) {
  const { profile, school, hasPermission, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.permission || hasPermission(item.permission),
  );

  const currentNav = visibleNavItems.find((n) => n.key === activeRoute) || visibleNavItems[0];

  const handleNavClick = (key: AppRouteKey) => {
    onNavigate(key);
    setMobileMenuOpen(false);
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
    }
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-[#0B1F3A] text-white">
      <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
        <SchoolCrest logoUrl={school.logoUrl} schoolName={school.name} size="md" />
        <div className="min-w-0">
          <p className="font-display text-base font-bold tracking-tight text-white truncate">
            SIPENA RAPOR
          </p>
          <p className="text-xs text-slate-300 truncate">{school.name}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu Utama">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNavClick(item.key)}
              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                active
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#E5B94C]' : 'text-slate-300'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badgeNote && (
                <span className="shrink-0 text-[11px] font-normal text-slate-300/80">
                  {item.badgeNote}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 rounded-lg bg-white/5 px-3 py-2.5">
          <p className="truncate text-xs font-semibold text-white">{profile?.fullName}</p>
          <p className="mt-0.5 truncate text-[11px] text-[#E5B94C]">
            {profile ? ROLE_LABELS[profile.role] : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-red-500/15 hover:text-red-200"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden w-[264px] shrink-0 lg:block">{renderSidebarContent()}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{renderSidebarContent()}</div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Tutup menu"
            className="relative z-10 m-3 h-10 w-10 rounded-lg bg-white/90 p-2 text-slate-900 shadow"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka navigasi"
              className="rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="truncate font-medium text-[#0B1F3A]">{school.name}</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">TP {school.activeAcademicYear || '2026/2027'}</span>
              </div>
              <h1 className="truncate font-display text-lg font-bold text-slate-900 sm:text-xl">
                {currentNav?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="max-w-[200px] truncate text-sm font-semibold text-slate-900">
                {profile?.fullName}
              </p>
              <p className="text-xs text-slate-500">
                {profile ? ROLE_LABELS[profile.role] : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          {children}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-500 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1440px] flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <span>
              SIPENA RAPOR · Sistem Informasi Pengelolaan Nilai dan Rapor · {school.name}
            </span>
            <span>Fase 1: Fondasi Sistem Terpusat</span>
          </div>
        </footer>
      </div>

      <Modal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title="Konfirmasi Keluar Akun"
        subtitle="Sesi aktif Anda akan diakhiri dan dicatat pada audit log sistem."
        size="md"
      >
        <p className="text-sm text-slate-600">
          Apakah Anda yakin ingin keluar dari aplikasi SIPENA RAPOR?
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(false)}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleConfirmLogout}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {loggingOut ? 'Memproses...' : 'Ya, Keluar Sekarang'}
          </button>
        </div>
      </Modal>
    </div>
  );
}
