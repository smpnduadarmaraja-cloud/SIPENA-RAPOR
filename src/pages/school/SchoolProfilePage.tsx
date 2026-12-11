import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, Building2, Save, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { updateSchoolProfile, uploadSchoolLogo } from '../../services/schoolService';
import { formatReadableError } from '../../utils/errorHandler';
import { SchoolCrest } from '../../components/SchoolCrest';

export function SchoolProfilePage() {
  const { profile, school, hasPermission, refreshSchool } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('school.edit');

  const [name, setName] = useState(school.name);
  const [npsn, setNpsn] = useState(school.npsn);
  const [educationLevel, setEducationLevel] = useState<'SMP' | 'SD' | 'SMA' | 'SMK'>(
    school.educationLevel,
  );
  const [address, setAddress] = useState(school.address);
  const [village, setVillage] = useState(school.village);
  const [district, setDistrict] = useState(school.district);
  const [regency, setRegency] = useState(school.regency);
  const [province, setProvince] = useState(school.province);
  const [postalCode, setPostalCode] = useState(school.postalCode);
  const [phone, setPhone] = useState(school.phone);
  const [email, setEmail] = useState(school.email);
  const [website, setWebsite] = useState(school.website);
  const [logoUrl, setLogoUrl] = useState(school.logoUrl);
  const [principalName, setPrincipalName] = useState(school.principalName);
  const [principalNip, setPrincipalNip] = useState(school.principalNip);
  const [activeAcademicYear, setActiveAcademicYear] = useState(school.activeAcademicYear);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(school.name);
    setNpsn(school.npsn);
    setEducationLevel(school.educationLevel);
    setAddress(school.address);
    setVillage(school.village);
    setDistrict(school.district);
    setRegency(school.regency);
    setProvince(school.province);
    setPostalCode(school.postalCode);
    setPhone(school.phone);
    setEmail(school.email);
    setWebsite(school.website);
    setLogoUrl(school.logoUrl);
    setPrincipalName(school.principalName);
    setPrincipalNip(school.principalNip);
    setActiveAcademicYear(school.activeAcademicYear);
  }, [school]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;

    setLogoError(null);
    setUploadingLogo(true);
    try {
      const url = await uploadSchoolLogo(file, {
        uid: profile.uid,
        fullName: profile.fullName,
        role: profile.role,
      });
      setLogoUrl(url);
      // Simpan langsung referensi logo baru ke Firestore agar langsung aktif di header dan dashboard
      await updateSchoolProfile(
        {
          name,
          npsn,
          educationLevel,
          address,
          village,
          district,
          regency,
          province,
          postalCode,
          phone,
          email,
          website,
          logoUrl: url,
          principalName,
          principalNip,
          activeAcademicYear,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      await refreshSchool();
      notify(
        'success',
        'Logo Sekolah Diperbarui',
        'Logo baru berhasil diunggah ke Firebase Storage dan langsung disimpan pada profil sekolah.',
      );
    } catch (err) {
      const readable = formatReadableError(err);
      setLogoError(readable);
      notify('error', 'Gagal Mengganti Logo Sekolah', readable);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleRemoveLogo = async () => {
    if (!profile || !canEdit) return;
    setLogoError(null);
    setSaving(true);
    try {
      setLogoUrl('');
      await updateSchoolProfile(
        {
          name,
          npsn,
          educationLevel,
          address,
          village,
          district,
          regency,
          province,
          postalCode,
          phone,
          email,
          website,
          logoUrl: '',
          principalName,
          principalNip,
          activeAcademicYear,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      await refreshSchool();
      notify('success', 'Logo Dihapus', 'Logo sekolah dikembalikan ke lambang standar.');
    } catch (err) {
      const readable = formatReadableError(err);
      setLogoError(readable);
      notify('error', 'Gagal Menghapus Logo', readable);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !canEdit) return;
    setFormError(null);
    setSaving(true);
    try {
      await updateSchoolProfile(
        {
          name,
          npsn,
          educationLevel,
          address,
          village,
          district,
          regency,
          province,
          postalCode,
          phone,
          email,
          website,
          logoUrl,
          principalName,
          principalNip,
          activeAcademicYear,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      await refreshSchool();
      notify(
        'success',
        'Identitas Sekolah Disimpan',
        'Perubahan identitas sekolah telah diperbarui di seluruh header dan dashboard.',
      );
    } catch (err) {
      const readable = formatReadableError(err);
      setFormError(readable);
      notify('error', 'Gagal Menyimpan Identitas', readable);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Preview Identitas & Ganti Logo */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <SchoolCrest
              logoUrl={logoUrl}
              schoolName={name}
              size="lg"
              onImageError={() =>
                setLogoError(
                  'File gambar logo gagal dimuat dari server penyimpanan. Silakan unggah ulang logo yang valid.',
                )
              }
            />
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">
                Identitas Resmi Satuan Pendidikan
              </p>
              <h2 className="font-display text-xl font-bold text-slate-900">{name}</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                NPSN: {npsn || 'Belum diisi'} · Tahun Pelajaran Aktif:{' '}
                {activeAcademicYear || '2026/2027'}
              </p>
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-2.5">
              {logoUrl && (
                <button
                  type="button"
                  disabled={uploadingLogo || saving}
                  onClick={() => void handleRemoveLogo()}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Logo</span>
                </button>
              )}
              <label
                className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 ${
                  uploadingLogo ? 'pointer-events-none opacity-60' : ''
                }`}
              >
                <Upload className="h-4 w-4 text-[#1D4ED8]" />
                <span>
                  {uploadingLogo
                    ? 'Mengunggah Logo...'
                    : logoUrl
                      ? 'Ganti Logo Sekolah'
                      : 'Unggah Logo Sekolah'}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  disabled={uploadingLogo}
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
          )}
        </div>

        <p className="mt-3 text-xs text-slate-500">
          Ketentuan file logo: format PNG, JPG, WebP, atau SVG dengan ukuran maksimal 2 MB dan
          resolusi minimal 16x16 piksel.
        </p>

        {logoError && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs leading-relaxed text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <div>
                <p className="font-semibold text-red-900">Gagal Mengganti Logo Sekolah</p>
                <p className="mt-0.5">{logoError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLogoError(null)}
              aria-label="Tutup pesan error logo"
              className="rounded p-1 text-red-600 hover:bg-red-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Formulir Identitas */}
      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex items-center gap-2 border-b border-slate-200 pb-3">
          <Building2 className="h-4 w-4 text-[#0B1F3A]" />
          <h3 className="font-display text-base font-bold text-slate-900">
            Data Pokok Sekolah & Pimpinan
          </h3>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-slate-700">Nama Sekolah *</label>
            <input
              type="text"
              required
              disabled={!canEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">NPSN</label>
            <input
              type="text"
              disabled={!canEdit}
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              placeholder="Diisi oleh Administrator"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Jenjang *</label>
            <select
              disabled={!canEdit}
              value={educationLevel}
              onChange={(e) =>
                setEducationLevel(e.target.value as 'SMP' | 'SD' | 'SMA' | 'SMK')
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-50"
            >
              <option value="SMP">Sekolah Menengah Pertama (SMP)</option>
              <option value="SD">Sekolah Dasar (SD)</option>
              <option value="SMA">Sekolah Menengah Atas (SMA)</option>
              <option value="SMK">Sekolah Menengah Kejuruan (SMK)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Tahun Pelajaran Aktif
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={activeAcademicYear}
              onChange={(e) => setActiveAcademicYear(e.target.value)}
              placeholder="2026/2027"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Kode Pos</label>
            <input
              type="text"
              disabled={!canEdit}
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder="Belum diisi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-sm font-medium text-slate-700">Alamat Jalan</label>
            <input
              type="text"
              disabled={!canEdit}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Desa / Kelurahan</label>
            <input
              type="text"
              disabled={!canEdit}
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Kecamatan</label>
            <input
              type="text"
              disabled={!canEdit}
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Kabupaten / Kota</label>
            <input
              type="text"
              disabled={!canEdit}
              value={regency}
              onChange={(e) => setRegency(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Provinsi</label>
            <input
              type="text"
              disabled={!canEdit}
              value={province}
              onChange={(e) => setProvince(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Nomor Telepon</label>
            <input
              type="text"
              disabled={!canEdit}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Belum diisi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Email Sekolah</label>
            <input
              type="email"
              disabled={!canEdit}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Belum diisi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Website</label>
            <input
              type="text"
              disabled={!canEdit}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="Belum diisi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Nama Kepala Sekolah</label>
            <input
              type="text"
              disabled={!canEdit}
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              placeholder="Diisi sesuai SK resmi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">NIP Kepala Sekolah</label>
            <input
              type="text"
              disabled={!canEdit}
              value={principalNip}
              onChange={(e) => setPrincipalNip(e.target.value)}
              placeholder="Diisi sesuai SK resmi"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm disabled:bg-slate-50"
            />
          </div>
        </div>

        {canEdit && (
          <div className="mt-6 flex justify-end border-t border-slate-200 pt-5">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
            >
              <Save className="h-4 w-4 text-[#E5B94C]" />
              {saving ? 'Menyimpan...' : 'Simpan Perubahan Identitas'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
