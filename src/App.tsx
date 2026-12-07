/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Menu, Database, AlertTriangle, RefreshCw, X } from 'lucide-react';
import {
  AreaPlanta,
  DemacDatabase,
  EquipoPlanta,
  EstandarLila,
  MejoraDemac,
  ModuleKey,
  RegistroEjecucionLila,
  StorageMode,
  TarjetaDemac,
  TarjetaTipo,
} from './types/demac';
import {
  clearLocalDatabase,
  CloudWriteResult,
  deleteRecordFromSupabase,
  loadDatabase,
  loadLocalDatabase,
  saveAreaToSupabase,
  saveEjecucionLilaToSupabase,
  saveEquipoToSupabase,
  saveEstandarLilaToSupabase,
  saveLocalDatabase,
  saveMejoraToSupabase,
  saveTarjetaToSupabase,
} from './services/storageService';
import { exportDatabaseToExcel } from './utils/exportUtils';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { TarjetasModule } from './components/TarjetasModule';
import { MejorasModule } from './components/MejorasModule';
import { LilaModule } from './components/LilaModule';
import { AreasEquiposModule } from './components/AreasEquiposModule';
import { InformesModule } from './components/InformesModule';
import { SupabaseConfigModal } from './components/SupabaseConfigModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

const MODULE_LABELS: Record<ModuleKey, string> = {
  dashboard: 'Inicio',
  lda: 'Tarjetas LDA',
  fdc: 'Tarjetas FDC',
  'registro-general': 'Registro general',
  mejoras: 'Seguimiento de mejoras',
  lila: 'Estándares LILA',
  'areas-equipos': 'Áreas y equipos',
  informes: 'Informes',
};

export interface CrudActionResult {
  ok: boolean;
  error?: string;
}

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [db, setDb] = useState<DemacDatabase>(() => loadLocalDatabase());
  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [preOpenCardTipo, setPreOpenCardTipo] = useState<TarjetaTipo | null>(null);

  const refreshDatabase = useCallback(async () => {
    setLoadingDb(true);
    const result = await loadDatabase();
    setDb(result.db);
    setStorageMode(result.mode);
    setCloudNotice(result.cloudError || null);
    setLoadingDb(false);
  }, []);

  useEffect(() => {
    void refreshDatabase();
  }, [refreshDatabase]);

  const applyLocalDbUpdate = useCallback((updater: (prev: DemacDatabase) => DemacDatabase) => {
    setDb((prev) => {
      const next = updater(prev);
      saveLocalDatabase(next);
      return next;
    });
  }, []);

  const executeCloudWrite = useCallback(
    async (
      cloudCall: (() => Promise<CloudWriteResult>) | null,
      updater: (prev: DemacDatabase) => DemacDatabase
    ): Promise<CrudActionResult> => {
      if (storageMode === 'supabase' && cloudCall) {
        const res = await cloudCall();
        if (!res.ok) {
          const msg = res.message || 'No se pudo guardar el cambio en Supabase.';
          setCloudNotice(msg);
          return { ok: false, error: msg };
        }
        setCloudNotice(null);
      }

      applyLocalDbUpdate(updater);
      return { ok: true };
    },
    [storageMode, applyLocalDbUpdate]
  );

  // Handlers CRUD conectados directamente a Supabase (y respaldo local cuando corresponde)
  const handleSaveTarjeta = async (tarjeta: TarjetaDemac): Promise<CrudActionResult> => {
    return executeCloudWrite(
      () => saveTarjetaToSupabase(tarjeta),
      (prev) => {
        const exists = prev.tarjetas.some((t) => t.id === tarjeta.id);
        return {
          ...prev,
          tarjetas: exists
            ? prev.tarjetas.map((t) => (t.id === tarjeta.id ? tarjeta : t))
            : [tarjeta, ...prev.tarjetas],
        };
      }
    );
  };

  const handleDeleteTarjeta = async (id: string): Promise<CrudActionResult> => {
    return executeCloudWrite(
      () => deleteRecordFromSupabase('demac_tarjetas', id),
      (prev) => ({
        ...prev,
        tarjetas: prev.tarjetas.filter((t) => t.id !== id),
      })
    );
  };

  const handleSaveMejora = async (mejora: MejoraDemac): Promise<void> => {
    await executeCloudWrite(
      () => saveMejoraToSupabase(mejora),
      (prev) => {
        const exists = prev.mejoras.some((m) => m.id === mejora.id);
        return {
          ...prev,
          mejoras: exists
            ? prev.mejoras.map((m) => (m.id === mejora.id ? mejora : m))
            : [mejora, ...prev.mejoras],
        };
      }
    );
  };

  const handleDeleteMejora = async (id: string): Promise<void> => {
    await executeCloudWrite(
      () => deleteRecordFromSupabase('demac_mejoras', id),
      (prev) => ({
        ...prev,
        mejoras: prev.mejoras.filter((m) => m.id !== id),
      })
    );
  };

  const handleSaveEstandar = async (estandar: EstandarLila): Promise<void> => {
    await executeCloudWrite(
      () => saveEstandarLilaToSupabase(estandar),
      (prev) => {
        const exists = prev.estandaresLila.some((e) => e.id === estandar.id);
        return {
          ...prev,
          estandaresLila: exists
            ? prev.estandaresLila.map((e) => (e.id === estandar.id ? estandar : e))
            : [...prev.estandaresLila, estandar],
        };
      }
    );
  };

  const handleDeleteEstandar = async (id: string): Promise<void> => {
    await executeCloudWrite(
      () => deleteRecordFromSupabase('demac_lila_estandares', id),
      (prev) => ({
        ...prev,
        estandaresLila: prev.estandaresLila.filter((e) => e.id !== id),
      })
    );
  };

  const handleSaveEjecucion = async (ejecucion: RegistroEjecucionLila): Promise<void> => {
    await executeCloudWrite(
      () => saveEjecucionLilaToSupabase(ejecucion),
      (prev) => {
        const exists = prev.ejecucionesLila.some((ej) => ej.id === ejecucion.id);
        return {
          ...prev,
          ejecucionesLila: exists
            ? prev.ejecucionesLila.map((ej) => (ej.id === ejecucion.id ? ejecucion : ej))
            : [ejecucion, ...prev.ejecucionesLila],
        };
      }
    );
  };

  const handleSaveArea = async (area: AreaPlanta): Promise<void> => {
    await executeCloudWrite(
      () => saveAreaToSupabase(area),
      (prev) => {
        const exists = prev.areas.some((a) => a.id === area.id);
        return {
          ...prev,
          areas: exists
            ? prev.areas.map((a) => (a.id === area.id ? area : a))
            : [...prev.areas, area],
        };
      }
    );
  };

  const handleDeleteArea = async (id: string): Promise<void> => {
    await executeCloudWrite(
      () => deleteRecordFromSupabase('demac_areas', id),
      (prev) => ({
        ...prev,
        areas: prev.areas.filter((a) => a.id !== id),
      })
    );
  };

  const handleSaveEquipo = async (equipo: EquipoPlanta): Promise<void> => {
    await executeCloudWrite(
      () => saveEquipoToSupabase(equipo),
      (prev) => {
        const exists = prev.equipos.some((e) => e.id === equipo.id);
        return {
          ...prev,
          equipos: exists
            ? prev.equipos.map((e) => (e.id === equipo.id ? equipo : e))
            : [...prev.equipos, equipo],
        };
      }
    );
  };

  const handleDeleteEquipo = async (id: string): Promise<void> => {
    await executeCloudWrite(
      () => deleteRecordFromSupabase('demac_equipos', id),
      (prev) => ({
        ...prev,
        equipos: prev.equipos.filter((e) => e.id !== id),
      })
    );
  };

  const handleQuickCreateCard = (tipo: TarjetaTipo) => {
    setPreOpenCardTipo(tipo);
    setActiveModule(tipo === 'LDA' ? 'lda' : 'fdc');
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Sidebar
        activeModule={activeModule}
        onSelectModule={setActiveModule}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        storageMode={storageMode}
        loadingDb={loadingDb}
        onRefreshDb={() => void refreshDatabase()}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen bg-white">
        {/* Barra móvil compacta sin botones de acción en encabezado */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menú de navegación"
            className="p-2 rounded-lg border border-slate-300 text-[#14532D] hover:bg-emerald-50 cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <img
            src="/assets/aistudio/image_fe48648e.png"
            alt="Ariztía"
            className="h-7 w-auto object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#15803D] truncate">
              MANTENIMIENTO AUTÓNOMO
            </p>
            <p className="text-xs text-slate-600 truncate font-medium">
              {MODULE_LABELS[activeModule]}
            </p>
          </div>
        </header>

        {/* Barra instalable PWA cuando el navegador lo permite */}
        <PWAInstallButton variant="banner" />

        {/* Aviso claro de error al cargar o guardar en Supabase */}
        {storageMode === 'supabase' && cloudNotice && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-red-900 no-print">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>Error de sincronización con Supabase:</strong> {cloudNotice}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void refreshDatabase()}
                className="font-semibold text-red-800 underline hover:text-red-950 inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reintentar carga</span>
              </button>
              <button
                type="button"
                onClick={() => setCloudNotice(null)}
                aria-label="Cerrar aviso"
                className="p-1 rounded text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Aviso claro sobre almacenamiento local temporal cuando Supabase aún no está configurado */}
        {storageMode === 'local' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-950 no-print">
            <div className="flex items-start sm:items-center gap-2">
              {cloudNotice ? (
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              ) : (
                <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <span>
                <strong>Base de datos compartida no configurada:</strong>{' '}
                {cloudNotice ||
                  'Los registros se guardan temporalmente en almacenamiento local de este dispositivo. Configure Supabase para compartir datos entre computadores y celulares.'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="font-semibold text-[#15803D] underline hover:text-[#14532D] whitespace-nowrap shrink-0 text-left sm:text-right cursor-pointer"
            >
              Configurar Supabase
            </button>
          </div>
        )}

        {/* Contenido principal */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {loadingDb ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-sm text-slate-600 flex items-center gap-3">
              <RefreshCw className="w-4 h-4 text-[#15803D] animate-spin shrink-0" />
              <span>Consultando registros desde Supabase...</span>
            </div>
          ) : (
            <>
              {activeModule === 'dashboard' && (
                <DashboardView
                  db={db}
                  onNavigate={setActiveModule}
                  onQuickCreateCard={handleQuickCreateCard}
                  onExportExcel={() => exportDatabaseToExcel(db, 'DEMAC_Ariztia_Resumen')}
                />
              )}
              {activeModule === 'lda' && (
                <TarjetasModule
                  key="LDA"
                  mode="LDA"
                  db={db}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                />
              )}
              {activeModule === 'fdc' && (
                <TarjetasModule
                  key="FDC"
                  mode="FDC"
                  db={db}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                />
              )}
              {activeModule === 'registro-general' && (
                <TarjetasModule
                  key="ALL"
                  mode="ALL"
                  db={db}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                />
              )}
              {activeModule === 'mejoras' && (
                <MejorasModule
                  db={db}
                  onSaveMejora={handleSaveMejora}
                  onDeleteMejora={handleDeleteMejora}
                />
              )}
              {activeModule === 'lila' && (
                <LilaModule
                  db={db}
                  onSaveEstandar={handleSaveEstandar}
                  onDeleteEstandar={handleDeleteEstandar}
                  onSaveEjecucion={handleSaveEjecucion}
                />
              )}
              {activeModule === 'areas-equipos' && (
                <AreasEquiposModule
                  db={db}
                  onSaveArea={handleSaveArea}
                  onDeleteArea={handleDeleteArea}
                  onSaveEquipo={handleSaveEquipo}
                  onDeleteEquipo={handleDeleteEquipo}
                />
              )}
              {activeModule === 'informes' && <InformesModule db={db} />}
            </>
          )}
        </main>
      </div>

      <SupabaseConfigModal
        open={settingsOpen}
        storageMode={storageMode}
        db={db}
        onClose={() => setSettingsOpen(false)}
        onConfigUpdated={refreshDatabase}
        onResetLocalSeed={() => {
          const fresh = clearLocalDatabase();
          if (storageMode === 'supabase') {
            void refreshDatabase();
          } else {
            setDb(fresh);
          }
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
