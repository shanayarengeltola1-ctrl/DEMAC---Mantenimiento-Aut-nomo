import React from 'react';
import { AlertCircle, AlertTriangle, Trash2 } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  itemLabel?: string;
  message?: string;
  deleting?: boolean;
  error?: string;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  itemLabel,
  message = '¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer.',
  deleting = false,
  error = '',
  confirmLabel = 'Eliminar',
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print"
      onClick={() => {
        if (!deleting) onCancel();
      }}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 w-full max-w-md overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-red-50 border-b border-red-200 flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
          <h3 className="text-sm font-bold text-red-900">{title}</h3>
        </div>

        <div className="p-5 space-y-4">
          {itemLabel && (
            <p className="text-xs font-semibold text-[#14532D] bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              {itemLabel}
            </p>
          )}

          <p className="text-sm text-slate-700 leading-relaxed">{message}</p>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={deleting}
              onClick={onCancel}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void onConfirm()}
              className="px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleting ? 'Eliminando...' : confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
