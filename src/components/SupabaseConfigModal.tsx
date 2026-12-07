import React, { useEffect, useState } from 'react';
import {
  X,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  clearSupabaseConfig,
  getSavedSupabaseConfig,
  saveSupabaseConfig,
  SUPABASE_SQL_SCHEMA,
  testSupabaseConnection,
} from '../services/supabaseClient';
import { syncFullDatabaseToSupabase } from '../services/storageService';
import { DemacDatabase, StorageMode } from '../types/demac';

interface SupabaseConfigModalProps {
  open: boolean;
  storageMode: StorageMode;
  db: DemacDatabase;
  onClose: () => void;
  onConfigUpdated: () => Promise<void>;
  onResetLocalSeed: () => void;
}

export const SupabaseConfigModal: React.FC<SupabaseConfigModalProps> = ({
  open,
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
  const [syncing, setSyncing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);

  useEffect(() => {
    if (open) {
      const current = getSavedSupabaseConfig();
      setUrl(current.url);
      setAnonKey(current.anonKey);
      setBucket(current.bucket || 'demac-fotos');
      setStatusMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const handleTestAndSave = async () => {
    setTesting(true);
    setStatusMsg(null);
    const cfg = { url: url.trim(), anonKey: anonKey.trim(), bucket: bucket.trim() || 'demac-fotos' };
    saveSupabaseConfig(cfg);
    const res = await testSupabaseConnection(cfg);
    setStatusMsg({ ok: res.ok, text: res.message });
    setTesting(false);
    if (res.ok) {
      await onConfigUpdated();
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

          {statusMsg && (
            <div
              className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                statusMsg.ok
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {statusMsg.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <span>{statusMsg.text}</span>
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
                Clave Pública Anon Key (VITE_SUPABASE_ANON_KEY)
              </label>
              <input
                type="password"
                value={anonKey}
                onChange={(e) => setAnonKey(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none font-mono"
              />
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

          <div className="pt-4 border-t border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#14532D]">
                Script SQL de tablas compartidas (sin autenticación requerida)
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
