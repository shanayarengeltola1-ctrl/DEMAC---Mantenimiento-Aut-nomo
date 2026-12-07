import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const iosModal = showIOSGuide ? (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      onClick={() => setShowIOSGuide(false)}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 shadow-xl text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-[#14532D]">Instalar en iPhone / iPad</h3>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            aria-label="Cerrar instrucciones"
            className="p-1 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <ol className="mt-3 space-y-2 text-xs text-slate-700 list-decimal pl-4">
          <li>
            Toque el botón <strong>Compartir</strong> en la barra de Safari.
          </li>
          <li>
            Desplácese hacia abajo y seleccione <strong>Agregar a inicio</strong>.
          </li>
          <li>
            Confirme tocando <strong>Agregar</strong> para abrir DEMAC como aplicación.
          </li>
        </ol>
        <button
          type="button"
          onClick={() => setShowIOSGuide(false)}
          className="mt-4 w-full rounded-lg bg-[#14532D] hover:bg-[#0F3D22] py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Entendido
        </button>
      </div>
    </div>
  ) : null;

  if (variant === 'banner') {
    if (bannerDismissed) return iosModal;
    return (
      <>
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[#14532D] no-print">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#15803D] shrink-0" />
            <span>
              <strong>Aplicación instalable:</strong> Instale{' '}
              <span className="font-semibold">Mantenimiento Autónomo - Ariztía</span> para abrirla
              directamente desde su computador o celular.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (isInstallable) {
                  void install();
                } else {
                  setShowIOSGuide(true);
                }
              }}
              className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Instalar aplicación</span>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="Ocultar aviso de instalación"
              className="p-1 rounded text-[#14532D]/70 hover:bg-emerald-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {iosModal}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (isInstallable) {
            void install();
          } else {
            setShowIOSGuide(true);
          }
        }}
        className="w-full px-3 py-2 rounded-lg bg-[#15803D] hover:bg-[#22C55E] hover:text-[#0F3D22] border border-white/20 transition-colors flex items-center justify-between text-xs text-white cursor-pointer"
      >
        <span className="truncate font-semibold">Instalar aplicación</span>
        <Download className="w-3.5 h-3.5 shrink-0" />
      </button>
      {iosModal}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Sin conexión — Verifique su red para sincronizar con Supabase.</span>
    </div>
  );
};
