import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import {
  clearSupabaseConfig,
  diagnoseSupabaseConfig,
  getSavedSupabaseConfig,
  hasEnvSupabaseConfig,
  inspectSupabaseUrl,
  isForbiddenSecretSupabaseKey,
  saveSupabaseConfig,
  SUPABASE_RLS_FIX_SQL,
  SUPABASE_SQL_SCHEMA,
  SupabaseTableCheckResult,
  testSupabaseConnection,
  testTarjetaWriteAndRead,
  WriteReadDiagnosticResult,
} from '../services/supabaseClient';
import { syncFullDatabaseToSupabase } from '../services/storageService';
import { DemacDatabase, StorageMode } from '../types/demac';

interface SupabaseConfigModalProps {
  open: boolean;
  focusRls?: boolean;
  storageMode: StorageMode;
  db: DemacDatabase;
  onClose: () => void;
  onConfigUpdated: () => Promise<void>;
  onResetLocalSeed: () => void;
}

export const SupabaseConfigModal: React.FC<SupabaseConfigModalProps> = ({
  open,
  focusRls = false,
  storageMode,
  db,
  onClose,
  onConfigUpdated,
  onResetLocalSeed,
}) => {
  const initial = getSavedSupabaseConfig();
  const [url, setUrl] = useState(initial.url);
  const [anonKey, setAnonKey] = useState(initial.anonKey);
  const [bucket, setBucket] = useState(initial.bucket || 'demac-fotos');
  const [testing, setTesting] = useState(false);
  const [testingWrite, setTestingWrite] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    ok: boolean;
    text: string;
    tableResults?: SupabaseTableCheckResult[];
    realtimeOk?: boolean;
    realtimeDetail?: string;
  } | null>(null);
  const [writeDiag, setWriteDiag] = useState<WriteReadDiagnosticResult | null>(null);
  const [copiedDiag, setCopiedDiag] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [copiedRlsSql, setCopiedRlsSql] = useState(false);
  const rlsSectionRef = useRef<HTMLDivElement | null>(null);
  const currentDiagnostic = open ? diagnoseSupabaseConfig() : null;

  useEffect(() => {
    if (open) {
      const current = getSavedSupabaseConfig();
      setUrl(current.url);
      setAnonKey(current.anonKey);
      setBucket(current.bucket || 'demac-fotos');
      setStatusMsg(null);
      setWriteDiag(null);
      setCopiedDiag(false);
      if (focusRls) {
        setTimeout(() => {
          rlsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    }
  }, [open, focusRls]);

  if (!open) return null;

  const handleTestAndSave = async () => {
    setTesting(true);
    setStatusMsg(null);
    const inspected = inspectSupabaseUrl(url);
    const cleanUrl = inspected.isValid ? inspected.normalizedUrl : url.trim().replace(/\/+$/, '');
    if (inspected.isValid && inspected.hadExtraPath) {
      setUrl(cleanUrl);
    }
    const cfg = {
      url: cleanUrl,
      anonKey: anonKey.trim(),
      bucket: bucket.trim() || 'demac-fotos',
    };
    if (inspected.isValid && !isForbiddenSecretSupabaseKey(cfg.anonKey)) {
      saveSupabaseConfig(cfg);
    }
    const res = await testSupabaseConnection(cfg);
    setStatusMsg({
      ok: res.ok,
      text: res.message,
      tableResults: res.tableResults,
      realtimeOk: res.realtimeOk,
      realtimeDetail: res.realtimeDetail,
    });
    setTesting(false);
    if (res.ok) {
      await onConfigUpdated();
    }
  };

  const handleTestWriteRead = async () => {
    setTestingWrite(true);
    setWriteDiag(null);
    setCopiedDiag(false);
    const inspected = inspectSupabaseUrl(url);
    const cleanUrl = inspected.isValid ? inspected.normalizedUrl : url.trim().replace(/\/+$/, '');
    const cfg = {
      url: cleanUrl,
      anonKey: anonKey.trim(),
      bucket: bucket.trim() || 'demac-fotos',
    };
    const res = await testTarjetaWriteAndRead(cfg);
    setWriteDiag(res);
    setTestingWrite(false);
    if (res.insertOk && !res.cleanupOk) {
      await onConfigUpdated();
    }
  };

  const handleCopyDiagnostic = async () => {
    const parts: string[] = [];
    if (writeDiag?.reportText) {
      parts.push(writeDiag.reportText);
    }
    if (statusMsg) {
      parts.push(
        [
          `=== VERIFICACIÓN DE CONEXIÓN ===`,
          `Resultado: ${statusMsg.ok ? 'OK' : 'ERROR'}`,
          `Mensaje: ${statusMsg.text}`,
          ...(statusMsg.tableResults || []).map((t) => `  ${t.table}: ${t.ok ? 'OK' : t.detail}`),
        ].join('\n')
      );
    }
    const text = parts.join('\n\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDiag(true);
      setTimeout(() => setCopiedDiag(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleSyncToCloud = async () => {
    setSyncing(true);
    setStatusMsg(null);
    const res = await syncFullDatabaseToSupabase(db);
    setStatusMsg({ ok: res.ok, text: res.message });
    setSyncing(false);
    if (res.ok) {
      await onConfigUpdated();
    }
  };

  const handleDisconnect = async () => {
    clearSupabaseConfig();
    setUrl('');
    setAnonKey('');
    setBucket('demac-fotos');
    setStatusMsg({
      ok: true,
      text: 'Conexión a la base de datos compartida desconectada. El sistema continúa operando con respaldo local.',
    });
    await onConfigUpdated();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleCopyRlsSql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_RLS_FIX_SQL);
      setCopiedRlsSql(true);
      setTimeout(() => setCopiedRlsSql(false), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#14532D] border-b-2 border-[#22C55E] text-white flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold">Base de Datos Compartida en la Nube (Supabase)</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Acceso directo multi-dispositivo para consultar y guardar registros desde computadores y celulares
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#14532D]">
                Estado actual:{' '}
                {storageMode === 'supabase'
                  ? 'Conectado a Base de Datos Compartida (Supabase)'
                  : 'Almacenamiento Local Temporal (Sin base de datos en la nube configurada)'}
              </p>
              <p className="text-xs text-slate-600 mt-1">
                {storageMode === 'supabase'
                  ? 'Los registros y fotografías se guardan y consultan directamente desde la base de datos compartida en cualquier computador o celular.'
                  : 'Mientras no conecte Supabase, los datos se guardan solo en este navegador. Al configurar la conexión compartida (sin login ni usuarios), toda la planta verá la misma información.'}
              </p>
            </div>
            <Cloud
              className={`w-5 h-5 shrink-0 ${
                storageMode === 'supabase' ? 'text-[#15803D]' : 'text-amber-600'
              }`}
            />
          </div>

          {(currentDiagnostic?.blockingError || currentDiagnostic?.startupWarning) && (
            <div className="p-3.5 rounded-lg border border-amber-300 bg-amber-50 text-xs text-amber-950 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{currentDiagnostic.blockingError || currentDiagnostic.startupWarning}</span>
            </div>
          )}

          {/* Diagnóstico real INSERT + SELECT en demac_tarjetas */}
          <div className="p-4 rounded-lg border border-emerald-200 bg-emerald-50/50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#14532D]">
                  Diagnóstico real en public.demac_tarjetas (INSERT + SELECT)
                </p>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  Inserta un registro de prueba identificado, confirma su lectura con SELECT y solo lo elimina tras verificar su creación.
                </p>
              </div>
              <button
                type="button"
                onClick={handleTestWriteRead}
                disabled={testingWrite || !url.trim() || !anonKey.trim()}
                className="px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                {testingWrite ? 'Probando INSERT + SELECT...' : 'Probar inserción (INSERT + SELECT)'}
              </button>
            </div>

            {writeDiag && (
              <div
                className={`p-3.5 rounded-lg border text-xs space-y-2.5 ${
                  writeDiag.ok
                    ? 'bg-white border-emerald-300 text-emerald-950'
                    : 'bg-red-50 border-red-300 text-red-950'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    {writeDiag.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    )}
                    <span className="font-semibold">{writeDiag.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyDiagnostic}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedDiag ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedDiag ? 'Diagnóstico copiado' : 'Copiar diagnóstico'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] font-mono">
                  <div className="px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <span>INSERT:</span>
                    <strong className={writeDiag.insertOk ? 'text-emerald-700' : 'text-red-700'}>
                      {writeDiag.insertOk ? 'OK' : 'FALLÓ'}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <span>SELECT:</span>
                    <strong className={writeDiag.selectOk ? 'text-emerald-700' : 'text-red-700'}>
                      {writeDiag.selectOk ? 'OK' : writeDiag.insertOk ? 'FALLÓ' : 'NO EJECUTADO'}
                    </strong>
                  </div>
                  <div className="px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <span>Limpieza:</span>
                    <strong
                      className={
                        writeDiag.cleanupOk
                          ? 'text-emerald-700'
                          : writeDiag.selectOk
                            ? 'text-amber-700'
                            : 'text-slate-500'
                      }
                    >
                      {writeDiag.cleanupOk
                        ? 'OK'
                        : writeDiag.selectOk
                          ? 'PENDIENTE'
                          : 'OMITIDA'}
                    </strong>
                  </div>
                </div>

                {writeDiag.rawError && (
                  <pre className="p-2.5 rounded bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap">
                    {[
                      `Paso: ${writeDiag.rawError.step}`,
                      `code: ${writeDiag.rawError.code || 'N/A'}`,
                      `message: ${writeDiag.rawError.message || 'N/A'}`,
                      `details: ${writeDiag.rawError.details || 'N/A'}`,
                      `hint: ${writeDiag.rawError.hint || 'N/A'}`,
                    ].join('\n')}
                  </pre>
                )}
              </div>
            )}
          </div>

          {statusMsg && (
            <div
              className={`p-3.5 rounded-lg border text-xs space-y-2 ${
                statusMsg.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  {statusMsg.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
                {!writeDiag && (
                  <button
                    type="button"
                    onClick={handleCopyDiagnostic}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 rounded inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    {copiedDiag ? (
                      <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedDiag ? 'Diagnóstico copiado' : 'Copiar diagnóstico'}</span>
                  </button>
                )}
              </div>
              {statusMsg.tableResults && statusMsg.tableResults.length > 0 && (
                <div className="space-y-1.5 pt-1 pl-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {statusMsg.tableResults.map((t) => (
                      <div
                        key={t.table}
                        className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/80 border border-slate-200 font-mono text-[11px]"
                      >
                        <span className="truncate">{t.table}</span>
                        <span className={t.ok ? 'text-emerald-700 font-bold' : 'text-red-700 font-bold'}>
                          {t.ok ? 'OK' : t.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                  {statusMsg.realtimeDetail && (
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-white/80 border border-slate-200 font-mono text-[11px]">
                      <span>Supabase Realtime (WebSocket)</span>
                      <span
                        className={
                          statusMsg.realtimeOk ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'
                        }
                      >
                        {statusMsg.realtimeOk ? 'OK (SUBSCRIBED)' : statusMsg.realtimeDetail}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                URL del Proyecto Supabase (VITE_SUPABASE_URL)
              </label>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://su-proyecto.supabase.co"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Clave Pública Publishable / Anon Key (VITE_SUPABASE_ANON_KEY)
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="sb_publishable_... o eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none font-mono"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                {hasEnvSupabaseConfig()
                  ? 'Variables de entorno VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY detectadas en la aplicación.'
                  : 'Use únicamente la clave pública (Publishable Key o Anon Key); nunca utilice service_role ni sb_secret_.'}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nombre del Bucket de Fotografías (Storage)
              </label>
              <input
                type="text"
                value={bucket}
                onChange={(e) => setBucket(e.target.value)}
                placeholder="demac-fotos"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none font-mono"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleTestAndSave}
                disabled={testing}
                className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {testing ? 'Verificando...' : 'Guardar y probar conexión'}
              </button>
              <button
                type="button"
                onClick={handleSyncToCloud}
                disabled={syncing || !url || !anonKey}
                className="px-4 py-2 bg-[#14532D] hover:bg-[#0F3D22] text-white text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                <span>Subir registros locales a la nube</span>
              </button>
              {storageMode === 'supabase' && (
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="px-3 py-2 bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
                >
                  Desconectar
                </button>
              )}
            </div>
          </div>

          <div
            ref={rlsSectionRef}
            className={`pt-4 border-t border-slate-200 space-y-2.5 rounded-lg ${
              focusRls ? 'p-4 bg-amber-50/70 border border-amber-300' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                <p className="text-xs font-bold text-[#14532D]">
                  Políticas RLS para guardar tarjetas en demac_tarjetas (SQL Editor)
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyRlsSql}
                className="px-2.5 py-1 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedRlsSql ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRlsSql ? 'SQL RLS copiado' : 'Copiar SQL de políticas RLS'}</span>
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Si aparece <strong>Permiso denegado (RLS)</strong> al guardar, editar o eliminar tarjetas de prueba, ejecute este script en{' '}
              <strong>Supabase → SQL Editor</strong>. Agrega la columna <code>es_prueba</code> si no existe, habilita lectura/inserción/edición y restringe <code>DELETE</code> en <code>demac_tarjetas</code> únicamente a registros con <code>es_prueba = true</code>, sin modificar sus tarjetas reales.
            </p>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 text-[11px] font-mono overflow-x-auto max-h-44">
              {SUPABASE_RLS_FIX_SQL}
            </pre>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#14532D]">
                Script SQL completo de tablas y políticas (instalación nueva)
              </p>
              <button
                type="button"
                onClick={handleCopySql}
                className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedSql ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSql ? 'Copiado' : 'Copiar SQL'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 text-[11px] font-mono overflow-x-auto max-h-40">
              {SUPABASE_SQL_SCHEMA}
            </pre>
          </div>

          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-slate-800">Vaciar almacenamiento local</p>
              <p className="text-xs text-slate-500">
                Elimina los registros guardados localmente en este navegador para iniciar desde cero.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onResetLocalSeed();
                setStatusMsg({
                  ok: true,
                  text: 'Almacenamiento local limpiado correctamente.',
                });
              }}
              className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar datos locales</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
