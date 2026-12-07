import React, { useRef, useState } from 'react';
import { Camera, Trash2, Upload, ZoomIn, Image as ImageIcon } from 'lucide-react';
import { compressImageFile } from '../utils/imageUtils';
import { uploadDemacPhoto } from '../services/storageService';

interface PhotoFieldProps {
  label: string;
  value?: string;
  folder: string;
  fileNamePrefix: string;
  onChange: (urlOrDataUrl: string | undefined) => void;
}

export const PhotoField: React.FC<PhotoFieldProps> = ({
  label,
  value,
  folder,
  fileNamePrefix,
  onChange,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const { dataUrl, blob } = await compressImageFile(file);
      const finalUrl = await uploadDemacPhoto(blob, dataUrl, folder, fileNamePrefix);
      onChange(finalUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la fotografía.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-slate-700">{label}</label>
        {value && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="text-xs text-red-700 hover:text-red-800 inline-flex items-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Quitar</span>
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />

      {value ? (
        <div className="relative group rounded-lg border border-slate-200 overflow-hidden bg-slate-100 aspect-[4/3]">
          <img
            src={value}
            alt={label}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-[#14532D]/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="px-3 py-1.5 bg-white text-slate-900 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
              <span>Ampliar</span>
            </button>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="px-3 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Cambiar</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="w-full aspect-[4/3] rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 hover:border-[#14532D] transition-colors flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer"
        >
          {uploading ? (
            <span className="text-xs font-medium text-slate-600">Procesando imagen...</span>
          ) : (
            <>
              <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-600">
                <Camera className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700">Subir fotografía</p>
                <p className="text-[11px] text-slate-500 mt-0.5">JPG, PNG o WEBP desde PC o celular</p>
              </div>
            </>
          )}
        </button>
      )}

      {error && (
        <p className="text-xs text-red-700 flex items-center gap-1">
          <ImageIcon className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {previewOpen && value && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          onClick={() => setPreviewOpen(false)}
        >
          <div
            className="bg-white rounded-xl max-w-3xl w-full overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#14532D]">{label}</p>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="p-4 bg-slate-900 flex items-center justify-center max-h-[75vh]">
              <img
                src={value}
                alt={label}
                referrerPolicy="no-referrer"
                className="max-h-[70vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
