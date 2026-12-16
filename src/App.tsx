/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu,
  Database,
  AlertTriangle,
  RefreshCw,
  X,
  FlaskConical,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AreaPlanta,
  DataOrigin,
  DemacDatabase,
  EquipoPlanta,
  EstandarLila,
  MejoraDemac,
  ModuleKey,
  RegistroEjecucionLila,
  StorageMode,
  SyncConnectionStatus,
  TarjetaDemac,
  TarjetaTipo,
} from './types/demac';
import {
  clearLocalDatabase,
  CloudWriteResult,
  deleteRecordFromSupabase,
  deleteTestRecordsBatchFromSupabase,
  deleteTestTarjetaFromSupabase,
  getSyncMeta,
  loadDatabase,
  loadLocalDatabase,
  saveAreaToSupabase,
  saveEjecucionLilaToSupabase,
  saveEquipoToSupabase,
  saveEstandarLilaToSupabase,
  saveLocalBackup,
  saveMejoraToSupabase,
  saveTarjetaToSupabase,
  TestRecordsBatchDeletePayload,
} from './services/storageService';
import {
  applyRealtimePayloadToDatabase,
  subscribeDemacRealtime,
} from './services/realtimeService';
import { isSupabaseConfigured } from './services/supabaseClient';
import { isTestRecordId, isTestTarjeta } from './utils/codeGenerator';
import { exportDatabaseToExcel } from './utils/exportUtils';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { TarjetasModule } from './components/TarjetasModule';
import { MejorasModule } from './components/MejorasModule';
import { LilaModule } from './components/LilaModule';
import { AreasEquiposModule } from './components/AreasEquiposModule';
import { InformesModule } from './components/InformesModule';
import { SupabaseConfigModal } from './components/SupabaseConfigModal';
import { TestRecordsAdminModal } from './components/TestRecordsAdminModal';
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
  isRlsError?: boolean;
}

const TEST_MODE_STORAGE_KEY = 'demac_ariztia_test_mode_v1';

export default function App() {
  const [activeModule, setActiveModule] = useState<ModuleKey>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusRls, setSettingsFocusRls] = useState(false);
  const [testAdminOpen, setTestAdminOpen] = useState(false);
  const [testMode, setTestMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TEST_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [db, setDb] = useState<DemacDatabase>(() => loadLocalDatabase());
  const [storageMode, setStorageMode] = useState<StorageMode>(() =>
    isSupabaseConfigured() ? 'supabase' : 'local'
  );
  const [syncStatus, setSyncStatus] = useState<SyncConnectionStatus>(() =>
    isSupabaseConfigured()
      ? typeof navigator !== 'undefined' && !navigator.onLine
        ? 'offline'
        : 'syncing'
      : 'local'
  );
  const [dataOrigin, setDataOrigin] = useState<DataOrigin>(() =>
    isSupabaseConfigured() ? 'local-backup' : 'local-only'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(
    () => getSyncMeta().lastSupabaseSyncAt
  );
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [loadingDb, setLoadingDb] = useState(true);
  const [preOpenCardTipo, setPreOpenCardTipo] = useState<TarjetaTipo | null>(null);
  const [realtimeEpoch, setRealtimeEpoch] = useState(0);
  const refreshingRef = useRef(false);

  const handleToggleTestMode = useCallback((enabled: boolean) => {
    setTestMode(enabled);
    try {
      localStorage.setItem(TEST_MODE_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const testRecordsCount = useMemo(() => {
    return (
      db.tarjetas.filter((t) => isTestTarjeta(t)).length +
      db.mejoras.filter((m) => isTestRecordId(m.id)).length +
      db.estandaresLila.filter((e) => isTestRecordId(e.id)).length +
      db.ejecucionesLila.filter((ej) => isTestRecordId(ej.id)).length
    );
  }, [db]);

  const refreshDatabase = useCallback(async (options?: { silent?: boolean }) => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    const silent = Boolean(options?.silent);
    if (!silent) {
      setLoadingDb(true);
    }
    if (isSupabaseConfigured() && (typeof navigator === 'undefined' || navigator.onLine)) {
      setSyncStatus('syncing');
    }

    try {
      const result = await loadDatabase();
      // Si falló o estamos sin conexión, conservar los datos existentes sin sobrescribir
      if (!result.offlineFallback) {
        setDb(result.db);
      } else {
        setDb((prev) =>
          prev.tarjetas.length === 0 && result.db.tarjetas.length > 0 ? result.db : prev
        );
      }
      setStorageMode(result.mode);
      setDataOrigin(result.dataOrigin);
      setLastSyncedAt(result.lastSyncedAt);
      setCloudNotice(result.cloudError || null);

      if (result.mode === 'local') {
        setSyncStatus('local');
      } else if (
        result.offlineFallback ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        setSyncStatus('offline');
      } else {
        setSyncStatus('connected');
      }
    } finally {
      refreshingRef.current = false;
      if (!silent) {
        setLoadingDb(false);
      }
    }
  }, []);

  useEffect(() => {
    void refreshDatabase();
  }, [refreshDatabase]);

  // Detectar pérdida y recuperación de conexión a Internet sin sobrescribir datos locales
  useEffect(() => {
    const handleOffline = () => {
      if (storageMode === 'supabase') {
        setSyncStatus('offline');
        setDataOrigin('local-backup');
        setCloudNotice(
          'Sin conexión a Internet. Se conserva y muestra el respaldo local de contingencia sin modificar datos existentes.'
        );
      }
    };

    const handleOnline = () => {
      if (storageMode === 'supabase' || isSupabaseConfigured()) {
        setSyncStatus('syncing');
        void refreshDatabase({ silent: true });
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [storageMode, refreshDatabase]);

  // Suscripción en tiempo real (Supabase Realtime) para sincronización multiusuario automática
  useEffect(() => {
    if (storageMode !== 'supabase') return;

    const unsubscribe = subscribeDemacRealtime({
      onChange: (table, payload) => {
        setDb((prev) => {
          const next = applyRealtimePayloadToDatabase(prev, table, payload);
          const syncedAt = saveLocalBackup(next, true);
          setLastSyncedAt(syncedAt);
          return next;
        });
        setDataOrigin('supabase-synced');
        setSyncStatus('connected');
        setCloudNotice(null);
      },
      onStatusChange: (status) => {
        setSyncStatus((prev) => {
          if (status === 'offline') {
            setDataOrigin('local-backup');
            return 'offline';
          }
          if (status === 'connected') {
            setDataOrigin('supabase-synced');
            return 'connected';
          }
          return prev === 'offline' ? 'syncing' : status;
        });
      },
      onReconnect: () => {
        void refreshDatabase({ silent: true });
      },
    });

    return () => {
      unsubscribe();
    };
  }, [storageMode, realtimeEpoch, refreshDatabase]);

  const applyLocalDbUpdate = useCallback(
    (updater: (prev: DemacDatabase) => DemacDatabase, fromSupabaseSync = false) => {
      setDb((prev) => {
        const next = updater(prev);
        const syncedAt = saveLocalBackup(next, fromSupabaseSync);
        if (fromSupabaseSync && syncedAt) {
          setLastSyncedAt(syncedAt);
        }
        return next;
      });
    },
    []
  );

  const executeCloudWrite = useCallback(
    async (
      cloudCall: (() => Promise<CloudWriteResult>) | null,
      updater: (prev: DemacDatabase) => DemacDatabase
    ): Promise<CrudActionResult> => {
      if (storageMode === 'supabase' && cloudCall) {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          const msg =
            'Sin conexión a Internet. No se modificaron los datos en Supabase ni se sobrescribió el respaldo local.';
          setSyncStatus('offline');
          setDataOrigin('local-backup');
          setCloudNotice(msg);
          return { ok: false, error: msg };
        }

        setSyncStatus('syncing');
        const res = await cloudCall();
        if (!res.ok) {
          const msg = res.message || 'No se pudo guardar el cambio en Supabase.';
          setCloudNotice(msg);
          setSyncStatus(
            typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected'
          );
          return { ok: false, error: msg, isRlsError: res.isRlsError };
        }
        setCloudNotice(null);
        setSyncStatus('connected');
        setDataOrigin('supabase-synced');
        applyLocalDbUpdate(updater, true);
        return { ok: true };
      }

      applyLocalDbUpdate(updater, false);
      return { ok: true };
    },
    [storageMode, applyLocalDbUpdate]
  );

  // Handlers CRUD conectados directamente a Supabase (y respaldo local cuando corresponde)
  const handleSaveTarjeta = async (tarjeta: TarjetaDemac): Promise<CrudActionResult> => {
    const isNew = !db.tarjetas.some((t) => t.id === tarjeta.id);
    return executeCloudWrite(
      () => saveTarjetaToSupabase(tarjeta, { isNew }),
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

  const handleDeleteTarjeta = async (
    id: string,
    options?: { legacyConfirmed?: boolean }
  ): Promise<CrudActionResult> => {
    const target = db.tarjetas.find((t) => t.id === id);
    if (!target || (!isTestTarjeta(target) && !options?.legacyConfirmed)) {
      return {
        ok: false,
        error:
          'Solo se permite eliminar registros marcados como prueba o confirmados individualmente por el administrador. Las tarjetas reales LDA y FDC están protegidas.',
      };
    }

    return executeCloudWrite(
      () =>
        deleteTestTarjetaFromSupabase(target, {
          legacyAdminConfirmed: options?.legacyConfirmed,
        }),
      (prev) => ({
        ...prev,
        tarjetas: prev.tarjetas.filter((t) => t.id !== id),
      })
    );
  };

  const handleSaveMejora = async (mejora: MejoraDemac): Promise<CrudActionResult> => {
    return executeCloudWrite(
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

  const handleDeleteMejora = async (id: string): Promise<CrudActionResult> => {
    return executeCloudWrite(
      () => deleteRecordFromSupabase('demac_mejoras', id),
      (prev) => ({
        ...prev,
        mejoras: prev.mejoras.filter((m) => m.id !== id),
      })
    );
  };

  const handleSaveEstandar = async (estandar: EstandarLila): Promise<CrudActionResult> => {
    return executeCloudWrite(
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

  const handleDeleteEstandar = async (id: string): Promise<CrudActionResult> => {
    return executeCloudWrite(
      () => deleteRecordFromSupabase('demac_lila_estandares', id),
      (prev) => ({
        ...prev,
        estandaresLila: prev.estandaresLila.filter((e) => e.id !== id),
      })
    );
  };

  const handleSaveEjecucion = async (ejecucion: RegistroEjecucionLila): Promise<CrudActionResult> => {
    return executeCloudWrite(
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

  const handleDeleteEjecucion = async (id: string): Promise<CrudActionResult> => {
    return executeCloudWrite(
      () => deleteRecordFromSupabase('demac_lila_ejecuciones', id),
      (prev) => ({
        ...prev,
        ejecucionesLila: prev.ejecucionesLila.filter((ej) => ej.id !== id),
      })
    );
  };

  const handleDeleteTestRecordsBatch = async (
    payload: TestRecordsBatchDeletePayload
  ): Promise<{ ok: boolean; deletedCount?: number; error?: string }> => {
    const tarjetaById = new Map(db.tarjetas.map((t) => [t.id, t]));
    const safeTarjetas = payload.tarjetas.filter((id) => isTestTarjeta(tarjetaById.get(id)));
    const tarjetaFlags: Record<string, boolean> = {};
    for (const id of safeTarjetas) {
      tarjetaFlags[id] = true;
    }
    const safeMejoras = payload.mejoras.filter((id) => isTestRecordId(id));
    const safeEstandares = payload.estandaresLila.filter((id) => isTestRecordId(id));
    const safeEjecuciones = payload.ejecucionesLila.filter((id) => isTestRecordId(id));
    const total =
      safeTarjetas.length + safeMejoras.length + safeEstandares.length + safeEjecuciones.length;

    if (total === 0) {
      return { ok: false, error: 'No hay registros de prueba seleccionados para eliminar.' };
    }

    if (storageMode === 'supabase') {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const msg =
          'Sin conexión a Internet. No se modificaron los datos en Supabase ni se sobrescribió el respaldo local.';
        setSyncStatus('offline');
        setDataOrigin('local-backup');
        setCloudNotice(msg);
        return { ok: false, error: msg };
      }

      setSyncStatus('syncing');
      const res = await deleteTestRecordsBatchFromSupabase({
        tarjetas: safeTarjetas,
        tarjetaFlags,
        mejoras: safeMejoras,
        estandaresLila: safeEstandares,
        ejecucionesLila: safeEjecuciones,
      });
      if (!res.ok) {
        const msg = res.message || 'No se pudieron eliminar los registros de prueba en Supabase.';
        setCloudNotice(msg);
        setSyncStatus(
          typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected'
        );
        return { ok: false, error: msg };
      }
      setCloudNotice(null);
      setSyncStatus('connected');
      setDataOrigin('supabase-synced');
    }

    const delTarjetas = new Set(safeTarjetas);
    const delMejoras = new Set(safeMejoras);
    const delEstandares = new Set(safeEstandares);
    const delEjecuciones = new Set(safeEjecuciones);

    applyLocalDbUpdate(
      (prev) => ({
        ...prev,
        tarjetas: prev.tarjetas.filter((t) => !delTarjetas.has(t.id)),
        mejoras: prev.mejoras.filter((m) => !delMejoras.has(m.id)),
        estandaresLila: prev.estandaresLila.filter((e) => !delEstandares.has(e.id)),
        ejecucionesLila: prev.ejecucionesLila.filter((ej) => !delEjecuciones.has(ej.id)),
      }),
      storageMode === 'supabase'
    );

    return { ok: true, deletedCount: total };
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
        syncStatus={syncStatus}
        dataOrigin={dataOrigin}
        loadingDb={loadingDb}
        onRefreshDb={() => void refreshDatabase()}
        onOpenSettings={() => {
          setSettingsFocusRls(false);
          setSettingsOpen(true);
        }}
        testMode={testMode}
        testRecordsCount={testRecordsCount}
        onOpenTestAdmin={() => setTestAdminOpen(true)}
      />

      <div className="lg:pl-64 flex flex-col min-h-screen bg-white">
        {/* Barra móvil compacta con estado de sincronización visible */}
        <header className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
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
          </div>

          <div
            aria-live="polite"
            title={
              storageMode === 'supabase' && dataOrigin === 'supabase-synced'
                ? 'Sincronización en tiempo real con Supabase'
                : 'Respaldo local de contingencia'
            }
            className={`px-2 py-1 rounded-md border text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 ${
              storageMode === 'supabase' && syncStatus === 'connected'
                ? 'bg-emerald-50 border-emerald-200 text-[#14532D]'
                : storageMode === 'supabase' && syncStatus === 'syncing'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
            }`}
          >
            {storageMode === 'supabase' && syncStatus === 'connected' ? (
              <Wifi className="w-3 h-3 text-[#15803D]" />
            ) : storageMode === 'supabase' && syncStatus === 'syncing' ? (
              <RefreshCw className="w-3 h-3 text-amber-700 animate-spin" />
            ) : (
              <WifiOff className="w-3 h-3 text-slate-600" />
            )}
            <span>
              {storageMode === 'supabase'
                ? syncStatus === 'connected'
                  ? 'Conectado'
                  : syncStatus === 'syncing'
                    ? 'Sincronizando'
                    : 'Sin conexión'
                : 'Sin conexión'}
            </span>
          </div>
        </header>

        {/* Barra instalable PWA cuando el navegador lo permite */}
        <PWAInstallButton variant="banner" />

        {/* Aviso claro de error o respaldo local de contingencia en Supabase */}
        {storageMode === 'supabase' && cloudNotice && (
          <div className="bg-red-50 border-b border-red-200 px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-red-900 no-print">
            <div className="flex items-start sm:items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                <strong>
                  {dataOrigin === 'local-backup'
                    ? 'Respaldo local de contingencia activo:'
                    : 'Error de sincronización con Supabase:'}
                </strong>{' '}
                {cloudNotice}
                {dataOrigin === 'local-backup' && lastSyncedAt
                  ? ` (Última sincronización: ${new Date(lastSyncedAt).toLocaleString('es-CL')})`
                  : ''}
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {cloudNotice.toLowerCase().includes('rls') && (
                <button
                  type="button"
                  onClick={() => {
                    setSettingsFocusRls(true);
                    setSettingsOpen(true);
                  }}
                  className="font-semibold text-red-900 bg-red-100 hover:bg-red-200 px-2.5 py-1 rounded border border-red-300 cursor-pointer"
                >
                  Ver solución SQL (RLS)
                </button>
              )}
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

        {/* Aviso activo cuando el Modo de Pruebas está encendido */}
        {testMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-950 no-print">
            <div className="flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Modo de pruebas activado:</strong> los nuevos registros que crees se identificarán como registros de prueba ({testRecordsCount} en total) sin afectar los datos reales.
              </span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setTestAdminOpen(true)}
                className="font-semibold text-[#14532D] underline hover:text-emerald-900 cursor-pointer"
              >
                Administrar registros de prueba
              </button>
              <button
                type="button"
                onClick={() => handleToggleTestMode(false)}
                className="font-semibold text-amber-900 underline hover:text-amber-950 cursor-pointer"
              >
                Desactivar
              </button>
            </div>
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
                  onDeleteTarjeta={handleDeleteTarjeta}
                  onOpenRlsHelp={() => {
                    setSettingsFocusRls(true);
                    setSettingsOpen(true);
                  }}
                />
              )}
              {activeModule === 'lda' && (
                <TarjetasModule
                  key="LDA"
                  mode="LDA"
                  db={db}
                  testMode={testMode}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                  onOpenRlsHelp={() => {
                    setSettingsFocusRls(true);
                    setSettingsOpen(true);
                  }}
                />
              )}
              {activeModule === 'fdc' && (
                <TarjetasModule
                  key="FDC"
                  mode="FDC"
                  db={db}
                  testMode={testMode}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                  onOpenRlsHelp={() => {
                    setSettingsFocusRls(true);
                    setSettingsOpen(true);
                  }}
                />
              )}
              {activeModule === 'registro-general' && (
                <TarjetasModule
                  key="ALL"
                  mode="ALL"
                  db={db}
                  testMode={testMode}
                  preOpenCreateTipo={preOpenCardTipo}
                  onClearPreOpen={() => setPreOpenCardTipo(null)}
                  onSaveTarjeta={handleSaveTarjeta}
                  onDeleteTarjeta={handleDeleteTarjeta}
                  onOpenRlsHelp={() => {
                    setSettingsFocusRls(true);
                    setSettingsOpen(true);
                  }}
                />
              )}
              {activeModule === 'mejoras' && (
                <MejorasModule
                  db={db}
                  testMode={testMode}
                  onSaveMejora={handleSaveMejora}
                  onDeleteMejora={handleDeleteMejora}
                />
              )}
              {activeModule === 'lila' && (
                <LilaModule
                  db={db}
                  testMode={testMode}
                  onSaveEstandar={handleSaveEstandar}
                  onDeleteEstandar={handleDeleteEstandar}
                  onSaveEjecucion={handleSaveEjecucion}
                  onDeleteEjecucion={handleDeleteEjecucion}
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
        focusRls={settingsFocusRls}
        storageMode={storageMode}
        db={db}
        onClose={() => {
          setSettingsOpen(false);
          setSettingsFocusRls(false);
        }}
        onConfigUpdated={() => {
          setRealtimeEpoch((prev) => prev + 1);
          return refreshDatabase();
        }}
        onResetLocalSeed={() => {
          const fresh = clearLocalDatabase();
          if (storageMode === 'supabase') {
            void refreshDatabase();
          } else {
            setDb(fresh);
          }
        }}
      />

      <TestRecordsAdminModal
        open={testAdminOpen}
        db={db}
        storageMode={storageMode}
        testMode={testMode}
        onToggleTestMode={handleToggleTestMode}
        onClose={() => setTestAdminOpen(false)}
        onDeleteTestRecords={handleDeleteTestRecordsBatch}
        onDeleteSingleTarjeta={handleDeleteTarjeta}
        onOpenRlsHelp={() => {
          setTestAdminOpen(false);
          setSettingsFocusRls(true);
          setSettingsOpen(true);
        }}
      />

      <OfflineIndicator />
    </div>
  );
}
