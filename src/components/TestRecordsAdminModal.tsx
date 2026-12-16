import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { DemacDatabase, StorageMode, TarjetaDemac } from '../types/demac';
import { isTestRecordId, isTestTarjeta } from '../utils/codeGenerator';
import { TestRecordsBatchDeletePayload } from '../services/storageService';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface TestRecordsAdminModalProps {
  open: boolean;
  db: DemacDatabase;
  storageMode: StorageMode;
  testMode: boolean;
  onToggleTestMode: (enabled: boolean) => void;
  onClose: () => void;
  onDeleteTestRecords: (
    payload: TestRecordsBatchDeletePayload
  ) => Promise<{ ok: boolean; deletedCount?: number; error?: string }>;
  onDeleteSingleTarjeta?: (
    id: string,
    options?: { legacyConfirmed?: boolean }
  ) => Promise<{ ok: boolean; error?: string; isRlsError?: boolean }>;
  onOpenRlsHelp?: () => void;
}

type TestItemCategory = 'LDA' | 'FDC' | 'MEJORA' | 'LILA_ESTANDAR' | 'LILA_EJECUCION';

interface UnifiedTestItem {
  key: string;
  id: string;
  category: TestItemCategory;
  categoryLabel: string;
  code: string;
  title: string;
  subtitle: string;
  date: string;
}

export const TestRecordsAdminModal: React.FC<TestRecordsAdminModalProps> = ({
  open,
  db,
  storageMode,
  testMode,
  onToggleTestMode,
  onClose,
  onDeleteTestRecords,
  onDeleteSingleTarjeta,
  onOpenRlsHelp,
}) => {
  const [adminTab, setAdminTab] = useState<'marked' | 'by-id'>('marked');
  const [filterCat, setFilterCat] = useState<'ALL' | TestItemCategory>('ALL');
  const [search, setSearch] = useState('');
  const [legacyQuery, setLegacyQuery] = useState('');
  const [selectedLegacyId, setSelectedLegacyId] = useState('');
  const [singleDeleteCard, setSingleDeleteCard] = useState<TarjetaDemac | null>(null);
  const [singleDeleting, setSingleDeleting] = useState(false);
  const [singleDeleteError, setSingleDeleteError] = useState('');
  const [singleDeleteIsRls, setSingleDeleteIsRls] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [confirmPayload, setConfirmPayload] = useState<TestRecordsBatchDeletePayload | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const realStats = useMemo(() => {
    const tarjetasReales = db.tarjetas.filter((t) => !isTestTarjeta(t)).length;
    const mejorasReales = db.mejoras.filter((m) => !isTestRecordId(m.id)).length;
    const estandaresReales = db.estandaresLila.filter((e) => !isTestRecordId(e.id)).length;
    const ejecucionesReales = db.ejecucionesLila.filter((ej) => !isTestRecordId(ej.id)).length;
    return {
      tarjetasReales,
      mejorasReales,
      estandaresReales,
      ejecucionesReales,
      total: tarjetasReales + mejorasReales + estandaresReales + ejecucionesReales,
    };
  }, [db]);

  const testItems = useMemo<UnifiedTestItem[]>(() => {
    const list: UnifiedTestItem[] = [];
    const estandarMap = new Map(db.estandaresLila.map((e) => [e.id, e]));

    for (const t of db.tarjetas) {
      if (!isTestTarjeta(t)) continue;
      list.push({
        key: `tarjeta:${t.id}`,
        id: t.id,
        category: t.tipo === 'FDC' ? 'FDC' : 'LDA',
        categoryLabel: t.tipo === 'FDC' ? 'Tarjeta FDC' : 'Tarjeta LDA',
        code: t.codigo,
        title: t.descripcion || 'Sin descripción',
        subtitle: [t.area, t.equipo, t.responsable].filter(Boolean).join(' · ') || 'Sin detalles',
        date: t.fecha,
      });
    }

    for (const m of db.mejoras) {
      if (!isTestRecordId(m.id)) continue;
      list.push({
        key: `mejora:${m.id}`,
        id: m.id,
        category: 'MEJORA',
        categoryLabel: 'Mejora',
        code: m.codigo,
        title: m.titulo || 'Mejora sin título',
        subtitle: [m.area, m.equipo, m.responsable].filter(Boolean).join(' · ') || 'Sin detalles',
        date: m.fechaInicio,
      });
    }

    for (const e of db.estandaresLila) {
      if (!isTestRecordId(e.id)) continue;
      list.push({
        key: `estandar:${e.id}`,
        id: e.id,
        category: 'LILA_ESTANDAR',
        categoryLabel: 'Estándar LILA',
        code: e.codigo,
        title: e.actividad || 'Estándar sin título',
        subtitle: [e.categoria, e.area, e.equipo].filter(Boolean).join(' · ') || 'Sin detalles',
        date: e.creadoEn ? e.creadoEn.slice(0, 10) : '',
      });
    }

    for (const ej of db.ejecucionesLila) {
      if (!isTestRecordId(ej.id)) continue;
      const est = estandarMap.get(ej.estandarId);
      list.push({
        key: `ejecucion:${ej.id}`,
        id: ej.id,
        category: 'LILA_EJECUCION',
        categoryLabel: 'Ejecución LILA',
        code: est?.codigo || 'LILA',
        title: `${ej.cumplido ? 'Cumplido' : 'Desviación'} · ${est?.actividad || ej.estandarId}`,
        subtitle: [ej.turno, ej.ejecutadoPor].filter(Boolean).join(' · '),
        date: ej.fecha,
      });
    }

    return list;
  }, [db]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return testItems.filter((item) => {
      if (filterCat !== 'ALL' && item.category !== filterCat) return false;
      if (!q) return true;
      return (
        item.id.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [testItems, filterCat, search]);

  const filteredLegacyCards = useMemo(() => {
    const q = legacyQuery.trim().toLowerCase();
    return [...db.tarjetas]
      .filter((t) => {
        if (!q) return true;
        return (
          t.id.toLowerCase().includes(q) ||
          t.codigo.toLowerCase().includes(q) ||
          t.descripcion.toLowerCase().includes(q) ||
          (t.area || '').toLowerCase().includes(q) ||
          (t.equipo || '').toLowerCase().includes(q) ||
          (t.responsable || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo));
  }, [db.tarjetas, legacyQuery]);

  const selectedLegacyCard = useMemo(
    () => db.tarjetas.find((t) => t.id === selectedLegacyId) || null,
    [db.tarjetas, selectedLegacyId]
  );

  if (!open) return null;

  const toggleItem = (key: string) => {
    setFeedback(null);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const selectAllVisible = () => {
    setFeedback(null);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      filteredItems.forEach((item) => next.add(item.key));
      return next;
    });
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
  };

  const buildPayloadFromKeys = (keys: Iterable<string>): TestRecordsBatchDeletePayload => {
    const payload: TestRecordsBatchDeletePayload = {
      tarjetas: [],
      tarjetaFlags: {},
      mejoras: [],
      estandaresLila: [],
      ejecucionesLila: [],
    };
    const validIds = new Set(testItems.map((i) => i.key));
    const tarjetaById = new Map(db.tarjetas.map((t) => [t.id, t]));
    for (const key of keys) {
      if (!validIds.has(key)) continue;
      const [kind, ...rest] = key.split(':');
      const id = rest.join(':');
      if (kind === 'tarjeta') {
        if (!isTestTarjeta(tarjetaById.get(id))) continue;
        payload.tarjetas.push(id);
        if (payload.tarjetaFlags) payload.tarjetaFlags[id] = true;
      } else if (kind === 'mejora') {
        if (!isTestRecordId(id)) continue;
        payload.mejoras.push(id);
      } else if (kind === 'estandar') {
        if (!isTestRecordId(id)) continue;
        payload.estandaresLila.push(id);
      } else if (kind === 'ejecucion') {
        if (!isTestRecordId(id)) continue;
        payload.ejecucionesLila.push(id);
      }
    }
    return payload;
  };

  const selectedCount = Array.from(selectedKeys).filter((k) =>
    testItems.some((item) => item.key === k)
  ).length;

  const confirmTotalCount = confirmPayload
    ? confirmPayload.tarjetas.length +
      confirmPayload.mejoras.length +
      confirmPayload.estandaresLila.length +
      confirmPayload.ejecucionesLila.length
    : 0;

  const handleRequestBatchDelete = () => {
    setFeedback(null);
    const payload = buildPayloadFromKeys(selectedKeys);
    const total =
      payload.tarjetas.length +
      payload.mejoras.length +
      payload.estandaresLila.length +
      payload.ejecucionesLila.length;
    if (total === 0) return;
    setConfirmPayload(payload);
  };

  const handleRequestSingleDelete = (item: UnifiedTestItem) => {
    setFeedback(null);
    setConfirmPayload(buildPayloadFromKeys([item.key]));
  };

  const handleExecuteConfirmedDelete = async () => {
    if (!confirmPayload || deleting) return;
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await onDeleteTestRecords(confirmPayload);
      if (!res.ok) {
        setFeedback({
          type: 'error',
          text: res.error || 'No se pudieron eliminar los registros de prueba.',
        });
        setConfirmPayload(null);
        return;
      }
      setSelectedKeys(new Set());
      setConfirmPayload(null);
      setFeedback({
        type: 'success',
        text: `Se eliminaron ${res.deletedCount || confirmTotalCount} registro(s) de prueba. Todos los registros reales permanecen intactos.`,
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 no-print"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-white/10 shrink-0">
              <FlaskConical className="w-5 h-5 text-[#4ADE80]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Administrar registros de prueba</h2>
              <p className="text-xs text-emerald-100/90 mt-0.5">
                Panel exclusivo de administrador · Identificación y limpieza segura sin afectar datos reales
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            aria-label="Cerrar panel de pruebas"
            className="p-1.5 rounded-md text-emerald-100 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cuerpo */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* Control Modo de Pruebas */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#14532D]">Modo de pruebas</span>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded ${
                    testMode
                      ? 'bg-amber-100 text-amber-800 border border-amber-200'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {testMode ? 'Activado' : 'Desactivado'}
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Cuando está activado, cada nueva tarjeta LDA, tarjeta FDC, mejora, estándar LILA o ejecución que crees se marcará internamente como registro de prueba para poder eliminarla fácilmente después.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-1 shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => onToggleTestMode(false)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  !testMode ? 'bg-[#14532D] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Producción (Real)
              </button>
              <button
                type="button"
                onClick={() => onToggleTestMode(true)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  testMode ? 'bg-amber-600 text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Modo Pruebas
              </button>
            </div>
          </div>

          {/* Protección de registros reales */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#14532D]">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
              <span>
                Registros reales protegidos ({realStats.total}): se mantienen intactos y no pueden eliminarse desde esta herramienta.
              </span>
            </div>
            <div className="text-[11px] text-emerald-900 font-mono tabular-nums">
              Tarjetas: {realStats.tarjetasReales} · Mejoras: {realStats.mejorasReales} · LILA:{' '}
              {realStats.estandaresReales + realStats.ejecucionesReales}
            </div>
          </div>

          {/* Pestañas: Registros marcados vs Selección por ID único (incluye registros antiguos) */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => {
                setAdminTab('marked');
                setConfirmPayload(null);
              }}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                adminTab === 'marked'
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Registros marcados como prueba ({testItems.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminTab('by-id');
                setConfirmPayload(null);
              }}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg border cursor-pointer ${
                adminTab === 'by-id'
                  ? 'bg-[#14532D] text-white border-[#14532D]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Seleccionar por ID / registros antiguos ({db.tarjetas.length})
            </button>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-[#14532D]'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#15803D]" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {adminTab === 'by-id' ? (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed">
                <strong>Eliminación individual por ID único:</strong> Si creaste una tarjeta de prueba antes de activar la marca automática, búscala o selecciónala por su <strong>ID único</strong> o <strong>código</strong>. Cada registro sin marca de prueba requiere confirmación individual para evitar borrar tarjetas reales accidentalmente.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Buscar por ID único, código o descripción
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={legacyQuery}
                      onChange={(e) => setLegacyQuery(e.target.value)}
                      placeholder="Ej.: lda_..., fdc_..., LDA-001..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Seleccionar registro por identificador único (ID)
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedLegacyId}
                      onChange={(e) => setSelectedLegacyId(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    >
                      <option value="">-- Seleccione ID de tarjeta --</option>
                      {filteredLegacyCards.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.codigo} · ID: {c.id} · {c.fecha}
                        </option>
                      ))}
                    </select>
                    {selectedLegacyCard && onDeleteSingleTarjeta && (
                      <button
                        type="button"
                        onClick={() => {
                          setSingleDeleteError('');
                          setSingleDeleteIsRls(false);
                          setSingleDeleteCard(selectedLegacyCard);
                        }}
                        className="px-3 py-2 rounded-lg border border-red-200 bg-red-50 text-xs font-bold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                {filteredLegacyCards.length > 0 ? (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {filteredLegacyCards.map((card) => {
                      const marked = isTestTarjeta(card);
                      return (
                        <div
                          key={card.id}
                          className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            selectedLegacyId === card.id ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-[#14532D]">
                                {card.codigo}
                              </span>
                              <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-700">
                                {card.tipo}
                              </span>
                              {marked ? (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800 border border-amber-200">
                                  Prueba
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-slate-100 text-slate-600 border border-slate-200">
                                  Sin marca previa
                                </span>
                              )}
                              <span className="font-mono text-[11px] text-slate-500">
                                {card.fecha}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-slate-500 break-all mt-0.5">
                              ID: {card.id}
                            </p>
                            <p className="text-xs font-semibold text-slate-900 mt-1 line-clamp-1">
                              {card.descripcion || 'Sin descripción'}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {[card.area, card.equipo, card.responsable].filter(Boolean).join(' · ') ||
                                'Sin detalles adicionales'}
                            </p>
                          </div>

                          {onDeleteSingleTarjeta && (
                            <button
                              type="button"
                              onClick={() => {
                                setSingleDeleteError('');
                                setSingleDeleteIsRls(false);
                                setSingleDeleteCard(card);
                              }}
                              className="px-3 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 self-start sm:self-center shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 px-4 text-center text-xs text-slate-500">
                    No se encontraron tarjetas con ese identificador o criterio.
                  </div>
                )}
              </div>
            </div>
          ) : (
            <>

          {/* Vista de Confirmación Antes de Eliminar */}
          {confirmPayload ? (
            <div className="border-2 border-red-200 bg-red-50/70 rounded-xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-red-900">
                    Resumen previo a la eliminación de registros de prueba
                  </h3>
                  <p className="text-xs text-red-800 leading-relaxed">
                    ¿Estás seguro de que deseas eliminar <strong>{confirmTotalCount}</strong>{' '}
                    registro(s) de prueba? Esta acción no se puede deshacer. Los registros reales
                    permanecerán intactos.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="bg-white border border-red-200 rounded-lg p-3">
                  <p className="text-slate-500">Tarjetas LDA / FDC</p>
                  <p className="text-base font-bold text-red-800 tabular-nums mt-0.5">
                    {confirmPayload.tarjetas.length}
                  </p>
                </div>
                <div className="bg-white border border-red-200 rounded-lg p-3">
                  <p className="text-slate-500">Mejoras</p>
                  <p className="text-base font-bold text-red-800 tabular-nums mt-0.5">
                    {confirmPayload.mejoras.length}
                  </p>
                </div>
                <div className="bg-white border border-red-200 rounded-lg p-3">
                  <p className="text-slate-500">Estándares LILA</p>
                  <p className="text-base font-bold text-red-800 tabular-nums mt-0.5">
                    {confirmPayload.estandaresLila.length}
                  </p>
                </div>
                <div className="bg-white border border-red-200 rounded-lg p-3">
                  <p className="text-slate-500">Ejecuciones LILA</p>
                  <p className="text-base font-bold text-red-800 tabular-nums mt-0.5">
                    {confirmPayload.ejecucionesLila.length}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmPayload(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void handleExecuteConfirmedDelete()}
                  className="px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deleting
                      ? storageMode === 'supabase'
                        ? 'Eliminando en Supabase...'
                        : 'Eliminando...'
                      : `Confirmar eliminación (${confirmTotalCount})`}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Filtros y acciones masivas */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar registro de prueba por código o detalle..."
                      className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={filteredItems.length === 0}
                      onClick={selectAllVisible}
                      className="px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                    >
                      Seleccionar todos ({filteredItems.length})
                    </button>
                    {selectedCount > 0 && (
                      <button
                        type="button"
                        onClick={clearSelection}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        Limpiar selección
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['ALL', 'Todos'],
                      ['LDA', 'Tarjetas LDA'],
                      ['FDC', 'Tarjetas FDC'],
                      ['MEJORA', 'Mejoras'],
                      ['LILA_ESTANDAR', 'Estándares LILA'],
                      ['LILA_EJECUCION', 'Ejecuciones LILA'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilterCat(key)}
                      className={`px-3 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                        filterCat === key
                          ? 'bg-[#14532D] text-white border-[#14532D]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lista de registros de prueba */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                {filteredItems.length > 0 ? (
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {filteredItems.map((item) => {
                      const checked = selectedKeys.has(item.key);
                      return (
                        <div
                          key={item.key}
                          className={`px-4 py-3 flex items-start sm:items-center justify-between gap-3 transition-colors ${
                            checked ? 'bg-amber-50/60' : 'hover:bg-slate-50'
                          }`}
                        >
                          <label className="flex items-start gap-3 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleItem(item.key)}
                              className="mt-1 accent-[#14532D] w-4 h-4 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-mono font-bold text-[#14532D]">
                                  {item.code}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-slate-100 text-slate-700">
                                  {item.categoryLabel}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800 border border-amber-200">
                                  Prueba
                                </span>
                                {item.date && (
                                  <span className="font-mono text-[11px] text-slate-500">
                                    {item.date}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-semibold text-slate-900 mt-1 line-clamp-1">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">{item.subtitle}</p>
                            </div>
                          </label>

                          <button
                            type="button"
                            onClick={() => handleRequestSingleDelete(item)}
                            className="px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 px-4 text-center text-xs text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">
                      {testItems.length === 0
                        ? 'No hay registros marcados automáticamente como prueba.'
                        : 'Ningún registro de prueba coincide con el filtro actual.'}
                    </p>
                    <p>
                      Si deseas eliminar un registro antiguo sin marca de prueba, cambia a la pestaña{' '}
                      <strong>Seleccionar por ID / registros antiguos</strong>.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
            </>
          )}
        </div>

        {/* Pie */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-600 tabular-nums">
            {adminTab === 'by-id' ? (
              <>
                Tarjetas disponibles: <strong>{db.tarjetas.length}</strong> · Eliminación individual
                protegida por ID
              </>
            ) : (
              <>
                Registros de prueba detectados: <strong>{testItems.length}</strong> · Seleccionados:{' '}
                <strong>{selectedCount}</strong>
              </>
            )}
          </p>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
            >
              Cerrar
            </button>
            {adminTab === 'marked' && !confirmPayload && (
              <button
                type="button"
                disabled={selectedCount === 0}
                onClick={handleRequestBatchDelete}
                className="px-4 py-2 text-xs font-bold text-white bg-red-700 hover:bg-red-800 rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar seleccionados ({selectedCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <ConfirmDeleteModal
        open={Boolean(singleDeleteCard)}
        title={
          singleDeleteCard && isTestTarjeta(singleDeleteCard)
            ? 'Confirmar eliminación de registro de prueba'
            : 'Confirmar eliminación de registro por ID'
        }
        itemLabel={
          singleDeleteCard
            ? `${singleDeleteCard.codigo} (${singleDeleteCard.tipo})${
                isTestTarjeta(singleDeleteCard) ? ' · Registro de prueba' : ''
              }${singleDeleteCard.area ? ` · ${singleDeleteCard.area}` : ''} · ${
                singleDeleteCard.fecha
              }`
            : undefined
        }
        recordId={singleDeleteCard?.id}
        recordDescription={singleDeleteCard?.descripcion}
        message="¿Está seguro de que desea eliminar este registro de Supabase? Esta acción no se puede deshacer."
        deleting={singleDeleting}
        error={singleDeleteError}
        isRlsError={singleDeleteIsRls}
        onOpenRlsHelp={onOpenRlsHelp}
        confirmLabel="Eliminar"
        requireAdminAck={Boolean(singleDeleteCard && !isTestTarjeta(singleDeleteCard))}
        requireTypedConfirmation={
          singleDeleteCard && !isTestTarjeta(singleDeleteCard) ? singleDeleteCard.codigo : undefined
        }
        onCancel={() => {
          setSingleDeleteError('');
          setSingleDeleteIsRls(false);
          setSingleDeleteCard(null);
        }}
        onConfirm={async () => {
          if (!singleDeleteCard || !onDeleteSingleTarjeta) return;
          setSingleDeleting(true);
          setSingleDeleteError('');
          setSingleDeleteIsRls(false);
          try {
            const legacyConfirmed = !isTestTarjeta(singleDeleteCard);
            const res = await onDeleteSingleTarjeta(singleDeleteCard.id, { legacyConfirmed });
            if (!res.ok) {
              setSingleDeleteError(res.error || 'No se pudo eliminar el registro en Supabase.');
              setSingleDeleteIsRls(
                Boolean(
                  res.isRlsError ||
                    (res.error || '').toLowerCase().includes('rls') ||
                    (res.error || '').includes('42501')
                )
              );
              return;
            }
            setFeedback({
              type: 'success',
              text: `Se eliminó correctamente la tarjeta ${singleDeleteCard.codigo} (ID: ${singleDeleteCard.id}).`,
            });
            setSelectedLegacyId('');
            setSingleDeleteCard(null);
          } finally {
            setSingleDeleting(false);
          }
        }}
      />
    </div>
  );
};
