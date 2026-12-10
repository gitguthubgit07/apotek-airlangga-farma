import React, { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';
import { getHariIniISO } from '../../utils/format';

export const BackupModal: React.FC = () => {
  const {
    isBackupModalOpen,
    setIsBackupModalOpen,
    exportBackupJSON,
    importBackupJSON,
    resetDemoData,
  } = useApotek();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isBackupModalOpen) return null;

  const handleDownload = () => {
    const content = exportBackupJSON();
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `backup-apotek-airlangga-${getHariIniISO()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.json') || file.size > 5 * 1024 * 1024) {
      setErrorMsg('Pilih file backup .json yang valid (maksimal 5 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = importBackupJSON(String(reader.result ?? ''));
      if (!result.ok) {
        setErrorMsg(result.message);
      } else {
        setErrorMsg(null);
        setIsBackupModalOpen(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="backup-modal-title" className="text-base font-bold text-slate-900">
            Backup & Restore Database
          </h2>
          <button
            type="button"
            onClick={() => setIsBackupModalOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Tutup jendela backup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            Unduh salinan cadangan seluruh 13 tabel relasional Apotek Airlangga Farma dalam
            format JSON, atau pulihkan data dari file cadangan sebelumnya.
          </p>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {errorMsg}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleDownload}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Backup JSON</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Upload className="h-4 w-4" />
              <span>Pulihkan dari File JSON</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetDemoData();
                setIsBackupModalOpen(false);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset ke Data Demo Awal</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
