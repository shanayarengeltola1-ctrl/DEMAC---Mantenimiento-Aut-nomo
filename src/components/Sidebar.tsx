import React from 'react';
import {
  LayoutDashboard,
  ShieldAlert,
  Droplets,
  ClipboardList,
  TrendingUp,
  CheckSquare,
  Factory,
  FileSpreadsheet,
  Database,
  X,
  RefreshCw,
  FlaskConical,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { DataOrigin, ModuleKey, StorageMode, SyncConnectionStatus } from '../types/demac';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeModule: ModuleKey;
  onSelectModule: (mod: ModuleKey) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  storageMode: StorageMode;
  syncStatus?: SyncConnectionStatus;
  dataOrigin?: DataOrigin;
  loadingDb?: boolean;
  onRefreshDb?: () => void;
  onOpenSettings: () => void;
  testMode?: boolean;
  testRecordsCount?: number;
  onOpenTestAdmin: () => void;
}

const NAV_ITEMS: {
  key: ModuleKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'dashboard', label: 'Inicio', icon: LayoutDashboard },
  { key: 'lda', label: 'Tarjetas LDA', icon: ShieldAlert },
  { key: 'fdc', label: 'Tarjetas FDC', icon: Droplets },
  { key: 'registro-general', label: 'Registro general', icon: ClipboardList },
  { key: 'mejoras', label: 'Seguimiento de mejoras', icon: TrendingUp },
  { key: 'lila', label: 'Estándares LILA', icon: CheckSquare },
  { key: 'areas-equipos', label: 'Áreas y equipos', icon: Factory },
  { key: 'informes', label: 'Informes', icon: FileSpreadsheet },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  mobileOpen,
  onCloseMobile,
  storageMode,
  syncStatus = 'local',
  dataOrigin = 'local-only',
  loadingDb,
  onRefreshDb,
  onOpenSettings,
  testMode = false,
  testRecordsCount = 0,
  onOpenTestAdmin,
}) => {
  const effectiveStatus: SyncConnectionStatus =
    storageMode === 'local' ? 'offline' : syncStatus === 'local' ? 'offline' : syncStatus;

  const statusLabel =
    effectiveStatus === 'connected'
      ? 'Conectado'
      : effectiveStatus === 'syncing'
        ? 'Sincronizando'
        : 'Sin conexión';

  const originLabel =
    storageMode === 'supabase'
      ? dataOrigin === 'supabase-synced' && effectiveStatus !== 'offline'
        ? 'Datos sincronizados · Supabase'
        : 'Respaldo local de contingencia'
      : 'Almacenamiento local (sin nube)';
  const sidebarBody = (
    <div className="h-full flex flex-col bg-[#14532D] text-white select-none">
      {/* Franja superior verde acento */}
      <div className="h-1.5 w-full bg-[#22C55E] shrink-0" />

      {/* Identidad corporativa Ariztía */}
      <div className="px-4 py-4 border-b border-white/15 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="bg-white rounded-lg px-3 py-2 flex items-center justify-center border border-emerald-950/15">
            <img
              src="/assets/aistudio/image_fe48648e.png"
              alt="Logo oficial de Ariztía"
              className="h-9 w-auto object-contain"
            />
          </div>
          <p className="px-0.5 text-[10px] font-semibold tracking-[0.16em] text-emerald-200 text-center uppercase">
            FÁBRICA DE ALIMENTOS
          </p>
          <p className="px-0.5 text-xs font-bold tracking-wider text-white text-center uppercase">
            MANTENIMIENTO AUTÓNOMO
          </p>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Cerrar menú lateral"
          className="lg:hidden p-1.5 rounded-md text-emerald-100 hover:text-white hover:bg-white/10 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navegación principal */}
      <nav aria-label="Módulos de navegación" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeModule === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                onSelectModule(item.key);
                onCloseMobile();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors text-left cursor-pointer ${
                active
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-emerald-50 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sección administrativa y Base de Datos */}
      <div className="p-3 border-t border-white/15 space-y-2 bg-[#0F3D22]/70">
        <PWAInstallButton variant="sidebar" />

        <div className="pt-1 border-t border-white/10 space-y-2">
          <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
            Base de Datos
          </p>

          <div
            aria-live="polite"
            className="px-3 py-2 rounded-lg bg-[#0B2E19]/80 border border-white/10 flex items-center justify-between gap-2 text-[11px]"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-bold text-white">
                {effectiveStatus === 'connected' ? (
                  <Wifi className="w-3.5 h-3.5 text-[#4ADE80] shrink-0" />
                ) : effectiveStatus === 'syncing' ? (
                  <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin shrink-0" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                )}
                <span>{statusLabel}</span>
              </div>
              <p className="text-[10px] text-emerald-100/80 truncate mt-0.5">{originLabel}</p>
            </div>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                effectiveStatus === 'connected'
                  ? 'bg-[#4ADE80]'
                  : effectiveStatus === 'syncing'
                    ? 'bg-amber-300 animate-pulse'
                    : 'bg-red-400'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenSettings();
              onCloseMobile();
            }}
            className="w-full px-3 py-2.5 rounded-lg bg-[#166534] hover:bg-[#15803D] border border-white/15 transition-colors flex items-center justify-between gap-2 text-xs text-white cursor-pointer"
          >
            <span className="inline-flex items-center gap-2 min-w-0 font-semibold">
              <Database
                className={`w-3.5 h-3.5 shrink-0 ${
                  storageMode === 'supabase' ? 'text-[#4ADE80]' : 'text-amber-300'
                }`}
              />
              <span className="truncate">Base de Datos</span>
            </span>
            <span
              className={`px-1.5 py-0.5 text-[10px] font-bold rounded shrink-0 ${
                storageMode === 'supabase'
                  ? 'bg-emerald-950/60 text-[#4ADE80]'
                  : 'bg-amber-950/50 text-amber-200'
              }`}
            >
              {storageMode === 'supabase' ? 'Supabase' : 'Local'}
            </span>
          </button>

          {storageMode === 'supabase' && onRefreshDb && (
            <button
              type="button"
              onClick={onRefreshDb}
              className="w-full px-3 py-2 rounded-lg bg-[#166534] hover:bg-[#15803D] border border-white/15 transition-colors flex items-center justify-between text-xs text-white cursor-pointer"
            >
              <span className="font-semibold">Actualizar datos</span>
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loadingDb ? 'animate-spin' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenTestAdmin();
              onCloseMobile();
            }}
            className={`w-full px-3 py-2 rounded-lg border transition-colors flex items-center justify-between gap-2 text-xs text-white cursor-pointer ${
              testMode
                ? 'bg-amber-600 hover:bg-amber-700 border-amber-400/60'
                : 'bg-[#166534] hover:bg-[#15803D] border-white/15'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0 font-semibold">
              <FlaskConical className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Administrar registros de prueba</span>
            </span>
            {(testMode || testRecordsCount > 0) && (
              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-white/20 text-white tabular-nums shrink-0">
                {testRecordsCount > 0 ? testRecordsCount : 'ON'}
              </span>
            )}
          </button>
        </div>

        <div className="px-2 py-1 flex items-center justify-between text-[11px] text-emerald-100/90">
          <span className="font-semibold text-white">Planta Ariztía</span>
          <span>Acceso directo</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Menú lateral fijo en computador */}
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-64 z-30 border-r border-[#0F3D22]">
        {sidebarBody}
      </aside>

      {/* Menú deslizable en celular y tablet */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-50">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
};
