import { useEffect, useState, type FormEvent } from 'react';
import { Save, Server, Settings } from 'lucide-react';
import { firebaseRuntimeMeta } from '../../config/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { updateAppSettings } from '../../services/settingsService';
import { formatReadableError } from '../../utils/errorHandler';

export function AppSettingsPage() {
  const { profile, appSettings, refreshSettings } = useAuth();
  const { notify } = useNotification();

  const [appName, setAppName] = useState(appSettings?.appName || 'SIPENA RAPOR');
  const [appSubtitle, setAppSubtitle] = useState(
    appSettings?.appSubtitle ||
      'Sistem Informasi Pengelolaan Nilai dan Rapor - SMP Negeri 2 Darmaraja',
  );
  const [maintenanceMode, setMaintenanceMode] = useState(appSettings?.maintenanceMode ?? false);
  const [allowPasswordReset, setAllowPasswordReset] = useState(
    appSettings?.allowPasswordReset ?? true,
  );
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(
    appSettings?.sessionTimeoutMinutes ?? 120,
  );
  const [cloudFunctionsEnabled, setCloudFunctionsEnabled] = useState(
    appSettings?.cloudFunctionsEnabled ?? firebaseRuntimeMeta.useCloudFunctions,
  );
  const [offlineSyncPlanned, setOfflineSyncPlanned] = useState(
    appSettings?.offlineSyncPlanned ?? true,
  );
  const [localServerNote, setLocalServerNote] = useState(
    appSettings?.localServerNote ||
      'Fase 1 beroperasi terpusat di Cloud Firestore agar dapat diakses dari LAN sekolah maupun internet. Arsitektur sinkronisasi server lokal disiapkan untuk fase lanjutan.',
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!appSettings) return;
    setAppName(appSettings.appName);
    setAppSubtitle(appSettings.appSubtitle);
    setMaintenanceMode(appSettings.maintenanceMode);
    setAllowPasswordReset(appSettings.allowPasswordReset);
    setSessionTimeoutMinutes(appSettings.sessionTimeoutMinutes);
    setCloudFunctionsEnabled(appSettings.cloudFunctionsEnabled);
    setOfflineSyncPlanned(appSettings.offlineSyncPlanned);
    setLocalServerNote(appSettings.localServerNote);
  }, [appSettings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await updateAppSettings(
        {
          appName,
          appSubtitle,
          maintenanceMode,
          allowPasswordReset,
          sessionTimeoutMinutes,
          cloudFunctionsEnabled,
          offlineSyncPlanned,
          localServerNote,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      await refreshSettings();
      notify('success', 'Pengaturan Disimpan', 'Konfigurasi sistem SIPENA RAPOR berhasil diperbarui.');
    } catch (err) {
      notify('error', 'Gagal Menyimpan Pengaturan', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center gap-2 border-b border-slate-200 pb-3">
          <Settings className="h-4 w-4 text-[#0B1F3A]" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Pengaturan Konfigurasi Aplikasi
          </h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700">Nama Aplikasi</label>
            <input
              type="text"
              required
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">
              Batas Waktu Sesi Tidak Aktif (Menit)
            </label>
            <input
              type="number"
              min={5}
              max={1440}
              required
              value={sessionTimeoutMinutes}
              onChange={(e) => setSessionTimeoutMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">Subjudul Sistem</label>
            <input
              type="text"
              value={appSubtitle}
              onChange={(e) => setAppSubtitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-3 sm:col-span-2">
            <label className="flex items-center gap-3 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={allowPasswordReset}
                onChange={(e) => setAllowPasswordReset(e.target.checked)}
              />
              <span>Izinkan fitur reset kata sandi mandiri melalui email terdaftar</span>
            </label>

            <label className="flex items-center gap-3 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
              />
              <span>Aktifkan tanda pemeliharaan sistem (Maintenance Mode)</span>
            </label>

            <label className="flex items-center gap-3 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={offlineSyncPlanned}
                onChange={(e) => setOfflineSyncPlanned(e.target.checked)}
              />
              <span>Siapkan arsitektur antrean sinkronisasi server lokal untuk fase lanjutan</span>
            </label>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700">
              Catatan Arsitektur LAN & Sinkronisasi Lokal
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={localServerNote}
              onChange={(e) => setLocalServerNote(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
          >
            <Save className="h-4 w-4 text-[#E5B94C]" />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Ringkasan Topologi Cloud Terpusat */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-4 flex items-center gap-2">
          <Server className="h-4 w-4 text-[#1D4ED8]" />
          <h3 className="font-display text-base font-bold text-slate-900">
            Informasi Topologi Cloud Terpusat (LAN & Internet)
          </h3>
        </div>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">ID Proyek Firebase Terhubung</dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-slate-900">
              {firebaseRuntimeMeta.projectId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Database Cloud Firestore</dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-slate-900">
              {firebaseRuntimeMeta.firestoreDatabaseId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Mode Cloud Functions</dt>
            <dd className="mt-1 font-mono text-xs font-semibold text-slate-900">
              {firebaseRuntimeMeta.useCloudFunctions ? 'Aktif (Cloud Functions)' : 'SDK Klien + Security Rules'}
            </dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
