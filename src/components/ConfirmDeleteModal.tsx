import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, ShieldAlert, Trash2 } from 'lucide-react';

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  itemLabel?: string;
  recordId?: string;
  recordDescription?: string;
  message?: string;
  deleting?: boolean;
  error?: string;
  isRlsError?: boolean;
  onOpenRlsHelp?: () => void;
  confirmLabel?: string;
  requireAdminAck?: boolean;
  requireTypedConfirmation?: string;
  onCancel: () => void;
  onConfirm: () => void | Promise<void>;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  open,
  title,
  itemLabel,
  recordId,
  recordDescription,
  message = '¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer.',
  deleting = false,
  error = '',
  isRlsError = false,
  onOpenRlsHelp,
  confirmLabel = 'Eliminar',
  requireAdminAck = false,
  requireTypedConfirmation,
  onCancel,
  onConfirm,
}) => {
  const [adminAck, setAdminAck] = useState(false);
  const [typedCode, setTypedCode] = useState('');

  useEffect(() => {
    if (open) {
      setAdminAck(false);
      setTypedCode('');
    }
  }, [open, recordId, itemLabel]);

  if (!open) return null;

  const normalizedExpected = (requireTypedConfirmation || '').trim().toLowerCase();
  const normalizedId = (recordId || '').trim().toLowerCase();
  const normalizedTyped = typedCode.trim().toLowerCase();
  const typedMatches =
    !normalizedExpected ||
    normalizedTyped === normalizedExpected ||
    (Boolean(normalizedId) && normalizedTyped === normalizedId);

  const canConfirm = (!requireAdminAck || adminAck) && typedMatches;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print"
      onClick={() => {
        if (!deleting) onCancel();
      }}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-red-50 border-b border-red-200 flex items-center gap-2.5 shrink-0">
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0" />
          <h3 className="text-sm font-bold text-red-900">{title}</h3>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {(itemLabel || recordId || recordDescription) && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-2 text-xs">
              {itemLabel && <p className="font-bold text-[#14532D]">{itemLabel}</p>}
              {recordId && (
                <p className="text-slate-600 font-mono text-[11px] break-all">
                  <span className="font-sans font-semibold text-slate-500">ID único:</span>{' '}
                  {recordId}
                </p>
              )}
              {recordDescription && (
                <div className="pt-1 border-t border-slate-200">
                  <p className="text-[11px] font-semibold text-slate-500">Descripción del registro:</p>
                  <p className="text-slate-800 mt-0.5 whitespace-pre-wrap break-words">
                    {recordDescription}
                  </p>
                </div>
              )}
            </div>
          )}

          <p className="text-sm text-slate-700 leading-relaxed">{message}</p>

          {(requireAdminAck || requireTypedConfirmation) && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 space-y-3 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">
                    Identificación y confirmación individual de administrador
                  </p>
                  <p className="text-[11px] text-amber-900 mt-0.5 leading-relaxed">
                    Este registro no tiene marca automática de prueba (puede ser una tarjeta real
                    histórica o un registro de prueba creado antes de esta función). Para proteger
                    los registros reales de planta, confirme individualmente antes de eliminar.
                  </p>
                </div>
              </div>

              {requireAdminAck && (
                <label className="flex items-start gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={adminAck}
                    onChange={(e) => setAdminAck(e.target.checked)}
                    className="mt-0.5 accent-red-700 w-4 h-4 shrink-0"
                  />
                  <span className="font-semibold text-slate-900 leading-snug">
                    Confirmo que identifiqué este registro por su código e ID como una prueba y
                    autorizo eliminarlo definitivamente.
                  </span>
                </label>
              )}

              {requireTypedConfirmation && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-800 mb-1">
                    Escriba el código (<span className="font-mono">{requireTypedConfirmation}</span>
                    ){recordId ? ' o su ID único' : ''} para confirmar:
                  </label>
                  <input
                    type="text"
                    value={typedCode}
                    onChange={(e) => setTypedCode(e.target.value)}
                    placeholder={requireTypedConfirmation}
                    className="w-full px-3 py-2 text-xs font-mono border border-amber-300 rounded-lg bg-white text-slate-900 focus:border-red-700 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="break-words">{error}</span>
              </div>
              {(isRlsError || error.toLowerCase().includes('rls') || error.includes('42501')) &&
                onOpenRlsHelp && (
                  <button
                    type="button"
                    onClick={onOpenRlsHelp}
                    className="px-2.5 py-1 rounded bg-red-100 hover:bg-red-200 border border-red-300 text-red-900 font-semibold cursor-pointer"
                  >
                    Ver solución SQL (RLS)
                  </button>
                )}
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
              disabled={deleting || !canConfirm}
              onClick={() => void onConfirm()}
              className="px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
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
