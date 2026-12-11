import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileClock, RefreshCw, Search } from 'lucide-react';
import { ROLE_LABELS } from '../../config/constants';
import { useNotification } from '../../contexts/NotificationContext';
import { fetchAuditLogs } from '../../services/auditService';
import type { AuditLogEntry, UserRole } from '../../types';
import { formatReadableError } from '../../utils/errorHandler';
import { formatDateTimeID } from '../../utils/validation';
import { EmptyState } from '../../components/StatCard';

export function AuditLogsPage() {
  const { notify } = useNotification();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setLogs(await fetchAuditLogs({ actionType: actionFilter, maxRows: 150 }));
    } catch (err) {
      notify('error', 'Gagal Memuat Audit Log', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [actionFilter, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter(
      (l) =>
        l.actorName.toLowerCase().includes(q) ||
        l.actionType.toLowerCase().includes(q) ||
        l.summary.toLowerCase().includes(q),
    );
  }, [logs, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Audit Log Aktivitas Sistem
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Rekaman aktivitas login, perubahan akun, perubahan identitas sekolah, dan impor massal
            yang bersifat permanen (tidak dapat diubah atau dihapus).
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama aktor, jenis aktivitas, atau ringkasan..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="ALL">Semua Jenis Aktivitas</option>
            <option value="LOGIN">Login</option>
            <option value="LOGOUT">Logout</option>
            <option value="USER_CREATE">Pembuatan Akun</option>
            <option value="USER_UPDATE">Perubahan Akun</option>
            <option value="ROLE_CHANGE">Perubahan Role</option>
            <option value="USER_DEACTIVATE">Penonaktifan Akun</option>
            <option value="BULK_IMPORT">Impor Massal</option>
            <option value="SCHOOL_UPDATE">Perubahan Identitas Sekolah</option>
            <option value="SETTINGS_UPDATE">Perubahan Konfigurasi</option>
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat catatan audit...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<FileClock className="h-5 w-5" />}
              title="Belum Ada Catatan Audit"
              description="Aktivitas autentikasi dan administrasi sistem akan tercatat otomatis di sini."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3">Ringkasan</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTimeID(log.createdAt)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{log.actorName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {ROLE_LABELS[log.actorRole as UserRole] || log.actorRole}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{log.actionType}</td>
                    <td className="px-4 py-3 text-slate-700">{log.summary}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={log.status === 'SUCCESS' ? 'text-emerald-700' : 'text-red-700'}>
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
