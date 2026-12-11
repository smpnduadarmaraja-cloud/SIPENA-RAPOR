import { useCallback, useEffect, useState } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import {
  fetchAllUserPermissions,
  fetchRoleDefinitions,
  saveUserPermission,
  updateRolePermissions,
} from '../../services/settingsService';
import { fetchAllUsers } from '../../services/userService';
import type { PermissionKey, RoleDefinition, UserPermission, UserProfile, UserRole } from '../../types';
import { formatReadableError } from '../../utils/errorHandler';

const ROLE_ORDER: UserRole[] = [
  'ADMINISTRATOR',
  'KEPALA_SEKOLAH',
  'WAKASEK_KURIKULUM',
  'GURU_MAPEL',
  'WALI_KELAS',
  'ORANG_TUA',
  'PESERTA_DIDIK',
];

export function PermissionsPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('roles.manage');

  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userPerms, setUserPerms] = useState<UserPermission[]>([]);
  const [selectedRole, setSelectedRole] = useState<UserRole>('KEPALA_SEKOLAH');
  const [rolePermsDraft, setRolePermsDraft] = useState<PermissionKey[]>([]);
  const [savingRole, setSavingRole] = useState(false);

  const [selectedUserId, setSelectedUserId] = useState('');
  const [customPermsDraft, setCustomPermsDraft] = useState<PermissionKey[]>([]);
  const [revokedPermsDraft, setRevokedPermsDraft] = useState<PermissionKey[]>([]);
  const [userNotes, setUserNotes] = useState('');
  const [savingUserPerm, setSavingUserPerm] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rList, uList, upList] = await Promise.all([
        fetchRoleDefinitions().catch(() => []),
        fetchAllUsers().catch(() => []),
        fetchAllUserPermissions().catch(() => []),
      ]);
      setRoles(rList);
      setUsers(uList);
      setUserPerms(upList);
    } catch (err) {
      notify('error', 'Gagal Memuat Hak Akses', formatReadableError(err));
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const found = roles.find((r) => r.code === selectedRole);
    setRolePermsDraft(found?.defaultPermissions || DEFAULT_ROLE_PERMISSIONS[selectedRole] || []);
  }, [roles, selectedRole]);

  useEffect(() => {
    if (!selectedUserId) {
      setCustomPermsDraft([]);
      setRevokedPermsDraft([]);
      setUserNotes('');
      return;
    }
    const existing = userPerms.find((p) => p.userId === selectedUserId);
    setCustomPermsDraft(existing?.customPermissions || []);
    setRevokedPermsDraft(existing?.revokedPermissions || []);
    setUserNotes(existing?.notes || '');
  }, [selectedUserId, userPerms]);

  const handleToggleRolePerm = (perm: PermissionKey) => {
    if (!canEdit || selectedRole === 'ADMINISTRATOR') return;
    setRolePermsDraft((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm],
    );
  };

  const handleSaveRolePerms = async () => {
    if (!profile || !canEdit) return;
    setSavingRole(true);
    try {
      await updateRolePermissions(
        selectedRole,
        {
          name: ROLE_LABELS[selectedRole],
          description: ROLE_DESCRIPTIONS[selectedRole],
          defaultPermissions: rolePermsDraft,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Hak Akses Role Disimpan', `Matriks izin ${ROLE_LABELS[selectedRole]} diperbarui.`);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan Hak Akses', formatReadableError(err));
    } finally {
      setSavingRole(false);
    }
  };

  const handleSaveUserOverride = async () => {
    if (!profile || !selectedUserId || !canEdit) return;
    setSavingUserPerm(true);
    try {
      await saveUserPermission(
        selectedUserId,
        {
          customPermissions: customPermsDraft,
          revokedPermissions: revokedPermsDraft,
          notes: userNotes,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Hak Akses Pengguna Disimpan', 'Pengecualian izin pengguna berhasil diterapkan.');
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan Izin Pengguna', formatReadableError(err));
    } finally {
      setSavingUserPerm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#1D4ED8]" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Matriks Hak Akses Standar per Role
              </h2>
              <p className="text-xs text-slate-500">
                Hak akses ditegakkan pada Firestore Security Rules dan antarmuka. Role Administrator
                selalu memegang kewenangan penuh.
              </p>
            </div>
          </div>
          {canEdit && selectedRole !== 'ADMINISTRATOR' && (
            <button
              type="button"
              disabled={savingRole}
              onClick={() => void handleSaveRolePerms()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="h-4 w-4 text-[#E5B94C]" />
              {savingRole ? 'Menyimpan...' : 'Simpan Izin Role'}
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-4">
            {ROLE_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setSelectedRole(r)}
                className={`w-full rounded-lg border px-4 py-3 text-left transition-colors ${
                  selectedRole === r
                    ? 'border-[#1D4ED8] bg-blue-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <p className="text-sm font-semibold">{ROLE_LABELS[r]}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{ROLE_DESCRIPTIONS[r]}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {ALL_PERMISSIONS.map((perm) => {
                const active =
                  selectedRole === 'ADMINISTRATOR' || rolePermsDraft.includes(perm.key);
                return (
                  <label
                    key={perm.key}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
                      active ? 'border-blue-200 bg-blue-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      disabled={!canEdit || selectedRole === 'ADMINISTRATOR'}
                      onChange={() => handleToggleRolePerm(perm.key)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className="font-medium text-slate-900">{perm.label}</p>
                      <p className="text-[11px] text-slate-500">
                        {perm.group} · <span className="font-mono">{perm.key}</span>
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Penyesuaian Hak Akses Tambahan Per Pengguna */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="font-display text-base font-bold text-slate-900">
          Konfigurasi Hak Akses Tambahan Per Pengguna
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Berikan izin tambahan khusus atau cabut izin tertentu untuk akun individu tanpa mengubah
          role utama.
        </p>

        <div className="mt-4 max-w-md">
          <label className="block text-xs font-semibold text-slate-700">Pilih Pengguna</label>
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">-- Pilih pengguna --</option>
            {users.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.fullName} ({ROLE_LABELS[u.role]})
              </option>
            ))}
          </select>
        </div>

        {selectedUserId && (
          <div className="mt-5 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_PERMISSIONS.map((perm) => {
                const granted = customPermsDraft.includes(perm.key);
                const revoked = revokedPermsDraft.includes(perm.key);
                return (
                  <div key={perm.key} className="rounded-lg border border-slate-200 p-3 text-xs">
                    <p className="font-semibold text-slate-900">{perm.label}</p>
                    <div className="mt-2 flex items-center gap-4">
                      <label className="flex items-center gap-1.5 text-emerald-700">
                        <input
                          type="checkbox"
                          checked={granted}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setCustomPermsDraft((p) => [...p, perm.key]);
                              setRevokedPermsDraft((p) => p.filter((k) => k !== perm.key));
                            } else {
                              setCustomPermsDraft((p) => p.filter((k) => k !== perm.key));
                            }
                          }}
                        />
                        Tambah Izin
                      </label>
                      <label className="flex items-center gap-1.5 text-red-700">
                        <input
                          type="checkbox"
                          checked={revoked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setRevokedPermsDraft((p) => [...p, perm.key]);
                              setCustomPermsDraft((p) => p.filter((k) => k !== perm.key));
                            } else {
                              setRevokedPermsDraft((p) => p.filter((k) => k !== perm.key));
                            }
                          }}
                        />
                        Cabut Izin
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Catatan Penetapan Izin
              </label>
              <input
                type="text"
                maxLength={300}
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                placeholder="Alasan pemberian atau pencabutan hak akses"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={savingUserPerm || !canEdit}
                onClick={() => void handleSaveUserOverride()}
                className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-xs font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
              >
                {savingUserPerm ? 'Menyimpan...' : 'Simpan Izin Tambahan Pengguna'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
