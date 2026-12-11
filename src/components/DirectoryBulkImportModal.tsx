import { useState, type ChangeEvent } from 'react';
import { CheckCircle2, Download, Upload, XCircle } from 'lucide-react';
import type { DirectoryBulkImportResult } from '../types';
import { formatReadableError } from '../utils/errorHandler';
import { Modal } from './Modal';

export interface PreviewRowBase {
  rowNumber: number;
  fullName: string;
  identifierLabel: string;
  detailLabel: string;
  isValid: boolean;
  errors: string[];
}

interface DirectoryBulkImportModalProps<TRaw extends { rowNumber: number; isValid: boolean; errors: string[] }> {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  columnsHint: string;
  onDownloadTemplate: () => void;
  onParseFile: (file: File) => Promise<{ raw: TRaw[]; preview: PreviewRowBase[] }>;
  onConfirmImport: (rows: TRaw[]) => Promise<DirectoryBulkImportResult>;
  onCompleted: () => Promise<void>;
}

export function DirectoryBulkImportModal<
  TRaw extends { rowNumber: number; isValid: boolean; errors: string[] },
>({
  open,
  onClose,
  title,
  subtitle,
  columnsHint,
  onDownloadTemplate,
  onParseFile,
  onConfirmImport,
  onCompleted,
}: DirectoryBulkImportModalProps<TRaw>) {
  const [fileName, setFileName] = useState('');
  const [rawRows, setRawRows] = useState<TRaw[]>([]);
  const [previewRows, setPreviewRows] = useState<PreviewRowBase[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<DirectoryBulkImportResult | null>(null);

  const resetState = () => {
    setFileName('');
    setRawRows([]);
    setPreviewRows([]);
    setParseError(null);
    setResult(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setParseError(null);
    setResult(null);
    setFileName(file.name);
    try {
      const parsed = await onParseFile(file);
      setRawRows(parsed.raw);
      setPreviewRows(parsed.preview);
      if (parsed.raw.length === 0) {
        setParseError('Tidak ditemukan baris data yang dapat diproses di dalam file Excel.');
      }
    } catch (err) {
      setParseError(formatReadableError(err));
      setRawRows([]);
      setPreviewRows([]);
    }
  };

  const validCount = previewRows.filter((r) => r.isValid).length;
  const invalidCount = previewRows.filter((r) => !r.isValid).length;

  const handleImport = async () => {
    if (validCount === 0) return;
    setImporting(true);
    setParseError(null);
    try {
      const res = await onConfirmImport(rawRows);
      setResult(res);
      await onCompleted();
    } catch (err) {
      setParseError(formatReadableError(err));
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal open={open} onClose={handleClose} title={title} subtitle={subtitle} size="xl">
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              1. Unduh Template & Unggah File Excel (.xlsx)
            </p>
            <p className="mt-0.5 text-xs text-slate-600">{columnsHint}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onDownloadTemplate}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" />
              Unduh Template (.xlsx)
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0">
              <Upload className="h-4 w-4" />
              <span>Unggah File Excel</span>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {parseError && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
          >
            {parseError}
          </div>
        )}

        {previewRows.length > 0 && !result && (
          <div className="space-y-3">
            <div className="text-xs text-slate-600">
              File: <strong className="text-slate-900">{fileName}</strong> · Total{' '}
              <strong className="tabular-nums">{previewRows.length}</strong> baris ·{' '}
              <span className="font-semibold text-emerald-700 tabular-nums">{validCount} valid</span>{' '}
              ·{' '}
              <span className="font-semibold text-red-700 tabular-nums">
                {invalidCount} bermasalah
              </span>
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Nama Lengkap</th>
                    <th className="px-3 py-2">Identitas</th>
                    <th className="px-3 py-2">Detail</th>
                    <th className="px-3 py-2">Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {previewRows.map((row) => (
                    <tr key={row.rowNumber} className={row.isValid ? 'bg-white' : 'bg-red-50/60'}>
                      <td className="px-3 py-2 font-mono tabular-nums">{row.rowNumber}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">
                        {row.fullName || '-'}
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {row.identifierLabel}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{row.detailLabel}</td>
                      <td className="px-3 py-2">
                        {row.isValid ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Siap Diimpor
                          </span>
                        ) : (
                          <span className="inline-flex items-start gap-1 text-red-700">
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{row.errors.join(' ')}</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importing || validCount === 0}
                onClick={() => void handleImport()}
                className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
              >
                {importing ? 'Menyimpan Data...' : `Konfirmasi & Impor ${validCount} Data Valid`}
              </button>
            </div>
          </div>
        )}

        {result && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-sm font-bold text-slate-900">Laporan Hasil Impor Massal</p>
              <div className="mt-2 flex flex-wrap gap-4 text-xs">
                <span className="font-semibold text-emerald-700 tabular-nums">
                  Berhasil: {result.successCount}
                </span>
                <span className="font-semibold text-amber-700 tabular-nums">
                  Dilewati: {result.skippedCount}
                </span>
                <span className="font-semibold text-red-700 tabular-nums">
                  Gagal: {result.failedCount}
                </span>
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 bg-slate-100 text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Nama</th>
                    <th className="px-3 py-2">Identitas</th>
                    <th className="px-3 py-2">Hasil</th>
                    <th className="px-3 py-2">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {result.items.map((item) => (
                    <tr key={item.rowNumber}>
                      <td className="px-3 py-2 font-mono tabular-nums">{item.rowNumber}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{item.fullName}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">{item.identifier}</td>
                      <td className="px-3 py-2 font-semibold">
                        <span
                          className={
                            item.outcome === 'SUCCESS'
                              ? 'text-emerald-700'
                              : item.outcome === 'SKIPPED'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }
                        >
                          {item.outcome}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600">{item.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white"
              >
                Selesai
              </button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
