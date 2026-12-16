import React, { useMemo, useState } from 'react';
import {
  Plus,
  ArrowUpRight,
  FileSpreadsheet,
  CheckSquare,
  ShieldAlert,
  Droplets,
  CheckCircle2,
  Clock,
  Layers,
  Wrench,
  Trash2,
} from 'lucide-react';
import { DemacDatabase, ModuleKey, TarjetaDemac } from '../types/demac';
import { isTestTarjeta } from '../utils/codeGenerator';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { getEcrsCardSummary } from './EcrsSection';
import { getLilaShortBadges, normalizeTarjetaLila } from './TarjetaLilaSection';
import {
  FDC_LILA_OPCIONES,
  getFdcCardLilaCategorias,
} from '../utils/fuentesContaminacion';

interface DashboardViewProps {
  db: DemacDatabase;
  onNavigate: (mod: ModuleKey) => void;
  onQuickCreateCard: (tipo: 'LDA' | 'FDC') => void;
  onExportExcel: () => void;
  onDeleteTarjeta?: (
    id: string,
    options?: { legacyConfirmed?: boolean }
  ) => Promise<{ ok: boolean; error?: string; isRlsError?: boolean }> | void;
  onOpenRlsHelp?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  onNavigate,
  onQuickCreateCard,
  onExportExcel,
  onDeleteTarjeta,
  onOpenRlsHelp,
}) => {
  const [hoveredAreaName, setHoveredAreaName] = useState<string | null>(null);
  const [deleteConfirmCard, setDeleteConfirmCard] = useState<TarjetaDemac | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteErrorIsRls, setDeleteErrorIsRls] = useState(false);

  const stats = useMemo(() => {
    const total = db.tarjetas.length;
    const lda = db.tarjetas.filter((t) => t.tipo === 'LDA').length;
    const fdc = db.tarjetas.filter((t) => t.tipo === 'FDC').length;
    const pendientes = db.tarjetas.filter((t) => t.estado === 'Pendiente').length;
    const enProceso = db.tarjetas.filter((t) => t.estado === 'En proceso').length;
    const solucionadas = db.tarjetas.filter((t) => t.estado === 'Solucionado').length;
    const tasaSolucion = total > 0 ? Math.round((solucionadas / total) * 100) : 0;

    const totalMejoras = db.mejoras.length;
    const mejorasCerradas = db.mejoras.filter(
      (m) => m.estado === 'Validada' || m.estado === 'Estandarizada'
    ).length;
    const ahorroMin = db.mejoras.reduce((acc, m) => acc + (m.ahorroTiempoMin || 0), 0);

    const totalEj = db.ejecucionesLila.length;
    const cumplidasEj = db.ejecucionesLila.filter((e) => e.cumplido).length;
    const cumplimientoLila = totalEj > 0 ? Math.round((cumplidasEj / totalEj) * 100) : 0;

    let lilaEnTarjetas = 0;
    db.tarjetas.forEach((t) => {
      const nl = normalizeTarjetaLila(t.lila);
      lilaEnTarjetas +=
        nl.limpieza.length +
        nl.inspeccion.length +
        nl.lubricacion.length +
        nl.ajuste.length +
        (nl.fdcActividades?.length || 0);
    });
    const lilaTotalRegistradas = lilaEnTarjetas + db.estandaresLila.length;

    const ecrsSummaries = db.tarjetas.map((t) => getEcrsCardSummary(t.ecrs));
    const ecrsEliminar = ecrsSummaries.filter((s) => s.seleccionadas.includes('E')).length;
    const ecrsContener = ecrsSummaries.filter((s) => s.seleccionadas.includes('C')).length;
    const ecrsReemplazar = ecrsSummaries.filter((s) => s.seleccionadas.includes('R')).length;
    const ecrsSimplificar = ecrsSummaries.filter((s) => s.seleccionadas.includes('S')).length;
    const ecrsConAnalisis = ecrsSummaries.filter((s) => s.hasEcrs).length;
    const ecrsPropuestas = ecrsSummaries.filter(
      (s) => s.hasEcrs && s.primaryEstado === 'Propuesta'
    ).length;
    const ecrsPendienteAprobacion = ecrsSummaries.filter(
      (s) => s.primaryEstado === 'Pendiente de aprobación'
    ).length;
    const ecrsEnEjecucion = ecrsSummaries.filter(
      (s) => s.primaryEstado === 'En ejecución'
    ).length;
    const ecrsImplementadas = ecrsSummaries.filter(
      (s) => s.primaryEstado === 'Implementada'
    ).length;

    return {
      total,
      lda,
      fdc,
      pendientes,
      enProceso,
      solucionadas,
      tasaSolucion,
      totalMejoras,
      mejorasCerradas,
      ahorroMin,
      cumplimientoLila,
      totalEj,
      cumplidasEj,
      lilaEnTarjetas,
      lilaTotalRegistradas,
      ecrsEliminar,
      ecrsContener,
      ecrsReemplazar,
      ecrsSimplificar,
      ecrsConAnalisis,
      ecrsPropuestas,
      ecrsPendienteAprobacion,
      ecrsEnEjecucion,
      ecrsImplementadas,
    };
  }, [db]);

  const areaChartData = useMemo(() => {
    const map = new Map<
      string,
      { nombre: string; lda: number; fdc: number; solucionadas: number }
    >();

    db.areas.forEach((a) => {
      if (a.nombre.trim()) {
        map.set(a.nombre.trim(), { nombre: a.nombre.trim(), lda: 0, fdc: 0, solucionadas: 0 });
      }
    });

    db.tarjetas.forEach((t) => {
      const areaLabel = t.area?.trim() || 'Área pendiente';
      const current = map.get(areaLabel) || {
        nombre: areaLabel,
        lda: 0,
        fdc: 0,
        solucionadas: 0,
      };
      if (t.tipo === 'LDA') current.lda += 1;
      else current.fdc += 1;
      if (t.estado === 'Solucionado') current.solucionadas += 1;
      map.set(areaLabel, current);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        total: item.lda + item.fdc,
      }))
      .sort((a, b) => b.total - a.total || a.nombre.localeCompare(b.nombre));
  }, [db.areas, db.tarjetas]);

  const maxAreaCount = Math.max(1, ...areaChartData.map((a) => Math.max(a.lda, a.fdc, a.total)));

  const lilaByCategory = useMemo(() => {
    const categories = ['Limpieza', 'Inspección', 'Lubricación', 'Ajuste'] as const;
    return categories.map((cat) => {
      const items = db.estandaresLila.filter((e) => e.categoria === cat && e.activo);
      const itemIds = new Set(items.map((i) => i.id));
      const execs = db.ejecucionesLila.filter((ej) => itemIds.has(ej.estandarId));
      const ok = execs.filter((ej) => ej.cumplido).length;
      const pct = execs.length > 0 ? Math.round((ok / execs.length) * 100) : 0;

      const enTarjetas = db.tarjetas.reduce((acc, t) => {
        const nl = normalizeTarjetaLila(t.lila);
        if (cat === 'Limpieza') return acc + nl.limpieza.length;
        if (cat === 'Inspección') return acc + nl.inspeccion.length;
        if (cat === 'Lubricación') return acc + nl.lubricacion.length;
        return acc + nl.ajuste.length;
      }, 0);

      return {
        categoria: cat,
        estandares: items.length,
        enTarjetas,
        ejecuciones: execs.length,
        cumplimiento: pct,
      };
    });
  }, [db.estandaresLila, db.ejecucionesLila, db.tarjetas]);

  const fdcByLilaActividad = useMemo(() => {
    const fdcCards = db.tarjetas.filter((t) => t.tipo === 'FDC');
    const totalFdc = fdcCards.length;
    return FDC_LILA_OPCIONES.map((nombre) => {
      const count = fdcCards.filter((t) =>
        getFdcCardLilaCategorias(t).includes(nombre)
      ).length;
      const pct = totalFdc > 0 ? Math.round((count / totalFdc) * 100) : 0;
      return { nombre, count, pct };
    });
  }, [db.tarjetas]);

  const recentCards = useMemo<TarjetaDemac[]>(() => {
    return [...db.tarjetas]
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo))
      .slice(0, 6);
  }, [db.tarjetas]);

  return (
    <div className="space-y-6">
      {/* Portada corporativa verde – Mantenimiento Autónomo Ariztía */}
      <section className="relative bg-[#14532D] text-white rounded-xl overflow-hidden border border-[#0F3D22]">
        <div className="h-1.5 w-full bg-[#22C55E]" />
        <div className="px-5 pt-4 pb-4 sm:px-8 sm:pt-5 sm:pb-5">
          <div className="flex justify-end mb-2 sm:mb-1">
            <p className="text-[11px] sm:text-xs font-medium tracking-wide text-emerald-100/90 text-right">
              Pequeñas acciones, grandes mejoras
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <p className="text-[11px] sm:text-xs font-bold tracking-[0.22em] text-emerald-200 uppercase">
              FÁBRICA DE ALIMENTOS
            </p>

            <img
              src="/assets/aistudio/ariztia_logo_transparent.png"
              alt="Ariztía"
              className="mt-3 h-14 sm:h-16 w-auto object-contain"
            />

            <h1 className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-white">
              MANTENIMIENTO AUTÓNOMO
            </h1>

            <div className="w-12 h-0.5 bg-[#22C55E]/80 my-2.5 rounded-full" />

            <p className="max-w-2xl text-xs sm:text-sm font-medium text-emerald-100 leading-relaxed">
              Producción cuida la máquina en el día a día y mantención la potencia para el futuro:
              juntos evitan que se detenga.
            </p>
          </div>

          <div className="mt-4 flex justify-end">
            <p className="text-[11px] font-normal text-emerald-200/75">
              Elaborado por Shanaya Rengel
            </p>
          </div>
        </div>
      </section>

      {/* Barra de accesos rápidos operativa (fuera de la portada) */}
      <section className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#14532D]">
          Accesos rápidos
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onQuickCreateCard('LDA')}
            className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar tarjeta LDA</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickCreateCard('FDC')}
            className="px-4 py-2 bg-[#14532D] hover:bg-[#0F3D22] text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Agregar tarjeta FDC</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lila')}
            className="px-4 py-2 bg-white hover:bg-emerald-50 border border-slate-300 text-[#14532D] text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <CheckSquare className="w-4 h-4 text-[#15803D]" />
            <span>Estándares LILA</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="px-4 py-2 bg-white hover:bg-emerald-50 border border-slate-300 text-[#14532D] text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#15803D]" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </section>

      {/* Indicadores principales */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-[#15803D]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">Total Tarjetas LDA</span>
              <ShieldAlert className="w-4 h-4 text-[#15803D] shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[#14532D] tabular-nums">{stats.lda}</p>
            <p className="mt-1.5 text-[11px] text-slate-600">Lugares de difícil acceso</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-[#14532D]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">Total Tarjetas FDC</span>
              <Droplets className="w-4 h-4 text-[#14532D] shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[#14532D] tabular-nums">{stats.fdc}</p>
            <p className="mt-1.5 text-[11px] text-slate-600">Fuentes de contaminación</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-[#16A34A]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">Actividades LILA</span>
              <Wrench className="w-4 h-4 text-[#15803D] shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[#14532D] tabular-nums">
              {stats.lilaTotalRegistradas}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
              {stats.lilaEnTarjetas} en tarjetas · {db.estandaresLila.length} est.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-[#15803D]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">ECRS Implementadas</span>
              <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[#15803D] tabular-nums">
              {stats.ecrsImplementadas}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
              De {stats.ecrsConAnalisis} con análisis ECRS
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-amber-500" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">Tarjetas Pendientes</span>
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-amber-700 tabular-nums">
              {stats.pendientes + stats.enProceso}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
              Pend.: {stats.pendientes} · En proceso: {stats.enProceso}
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
          <div className="h-1 w-full bg-[#15803D]" />
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#14532D]">Tarjetas Solucionadas</span>
              <CheckSquare className="w-4 h-4 text-[#15803D] shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold text-[#15803D] tabular-nums">
              {stats.solucionadas}
            </p>
            <p className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
              Tasa de cierre: {stats.tasaSolucion}% ({stats.total} total)
            </p>
          </div>
        </div>
      </section>

      {/* Indicadores Metodología ECRS */}
      <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[#15803D] shrink-0" />
            <div>
              <h2 className="text-base font-bold text-[#14532D]">
                Indicadores de Metodología ECRS (LDA y FDC)
              </h2>
              <p className="text-xs text-slate-600">
                Estrategia de mejora aplicada independiente del estado propio de la tarjeta
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-700 tabular-nums shrink-0">
            Con análisis ECRS: <strong className="text-[#14532D]">{stats.ecrsConAnalisis}</strong> ·
            Propuesta: <strong>{stats.ecrsPropuestas}</strong> · Pend. aprobación:{' '}
            <strong className="text-amber-700">{stats.ecrsPendienteAprobacion}</strong> · En
            ejecución: <strong className="text-amber-700">{stats.ecrsEnEjecucion}</strong>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#14532D]">E · Mejoras por Eliminar</span>
              <span className="text-xs font-mono font-bold text-[#15803D]">E</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#14532D] tabular-nums">
              {stats.ecrsEliminar}
            </p>
            <p className="mt-1 text-xs text-slate-500">Eliminación de causa o problema</p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#14532D]">C · Mejoras por Contener</span>
              <span className="text-xs font-mono font-bold text-amber-700">C</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#14532D] tabular-nums">
              {stats.ecrsContener}
            </p>
            <p className="mt-1 text-xs text-slate-500">Medidas de contención</p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#14532D]">R · Mejoras por Reemplazar</span>
              <span className="text-xs font-mono font-bold text-[#15803D]">R</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#14532D] tabular-nums">
              {stats.ecrsReemplazar}
            </p>
            <p className="mt-1 text-xs text-slate-500">Cambio de material o método</p>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#14532D]">S · Mejoras por Simplificar</span>
              <span className="text-xs font-mono font-bold text-[#15803D]">S</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#14532D] tabular-nums">
              {stats.ecrsSimplificar}
            </p>
            <p className="mt-1 text-xs text-slate-500">Facilitar actividades LILA</p>
          </div>

          <div className="p-4 rounded-xl border border-[#15803D]/35 bg-white">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#15803D]">
                Total de mejoras implementadas
              </span>
            </div>
            <p className="mt-2 text-2xl font-bold text-[#15803D] tabular-nums">
              {stats.ecrsImplementadas}
            </p>
            <p className="mt-1 text-xs text-slate-600">Estado ECRS: Implementada</p>
          </div>
        </div>
      </section>

      {/* Gráficos operativos */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
            <div>
              <h2 className="text-base font-bold text-[#14532D]">Tarjetas por Área de Planta</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Distribución automática entre tarjetas LDA y FDC según áreas registradas
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-700 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#14532D] inline-block" />
                LDA
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-sm bg-[#22C55E] inline-block" />
                FDC
              </span>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {areaChartData.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 bg-white rounded-lg border border-slate-200">
                Aún no hay tarjetas ni áreas registradas. Registre una tarjeta LDA o FDC para ver los
                indicadores por área.
              </div>
            ) : (
              areaChartData.map((item) => {
                const ldaWidth = Math.round((item.lda / maxAreaCount) * 100);
                const fdcWidth = Math.round((item.fdc / maxAreaCount) * 100);
                const isHovered = hoveredAreaName === item.nombre;
                return (
                  <div
                    key={item.nombre}
                    onMouseEnter={() => setHoveredAreaName(item.nombre)}
                    onMouseLeave={() => setHoveredAreaName(null)}
                    className={`p-3 rounded-lg border transition-colors ${
                      isHovered
                        ? 'bg-white border-emerald-300'
                        : 'bg-white/80 border-slate-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-bold text-[#14532D] truncate pr-3">{item.nombre}</span>
                      <span className="text-slate-600 font-mono tabular-nums shrink-0">
                        LDA {item.lda} · FDC {item.fdc} · Solucionadas {item.solucionadas}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      <div className="w-full h-2.5 bg-slate-100 rounded overflow-hidden">
                        <div
                          className="h-full bg-[#14532D] transition-all duration-300"
                          style={{ width: `${ldaWidth}%` }}
                        />
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded overflow-hidden">
                        <div
                          className="h-full bg-[#22C55E] transition-all duration-300"
                          style={{ width: `${fdcWidth}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="xl:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold text-[#14532D]">Estado General de Tarjetas</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Seguimiento porcentual del estado actual de tarjetas
            </p>

            <div className="mt-4 w-full h-4 bg-slate-200 rounded-md overflow-hidden flex">
              {stats.total > 0 && (
                <>
                  <div
                    className="bg-red-600 h-full transition-all"
                    style={{ width: `${(stats.pendientes / stats.total) * 100}%` }}
                    title={`Pendiente: ${stats.pendientes}`}
                  />
                  <div
                    className="bg-amber-500 h-full transition-all"
                    style={{ width: `${(stats.enProceso / stats.total) * 100}%` }}
                    title={`En proceso: ${stats.enProceso}`}
                  />
                  <div
                    className="bg-[#15803D] h-full transition-all"
                    style={{ width: `${(stats.solucionadas / stats.total) * 100}%` }}
                    title={`Solucionado: ${stats.solucionadas}`}
                  />
                </>
              )}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <p className="text-slate-600">Pendiente</p>
                <p className="mt-0.5 font-bold text-red-700 text-base tabular-nums">
                  {stats.pendientes}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <p className="text-slate-600">En proceso</p>
                <p className="mt-0.5 font-bold text-amber-700 text-base tabular-nums">
                  {stats.enProceso}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                <p className="text-slate-600">Solucionado</p>
                <p className="mt-0.5 font-bold text-[#15803D] text-base tabular-nums">
                  {stats.solucionadas}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-[#14532D]">Actividades LILA por Pilar</h3>
              <button
                type="button"
                onClick={() => onNavigate('lila')}
                className="text-xs font-semibold text-[#15803D] hover:text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Ver LILA</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {lilaByCategory.map((cat) => (
                <div key={cat.categoria} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      {cat.categoria} ({cat.enTarjetas} en tarjetas · {cat.estandares} est.)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[#15803D]">
                      {cat.cumplimiento}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-200 rounded overflow-hidden">
                    <div
                      className="h-full bg-[#15803D] transition-all duration-300"
                      style={{ width: `${cat.cumplimiento}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Estadísticas FDC por Actividades LILA */}
      <section className="bg-slate-50 border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <Droplets className="w-5 h-5 text-[#15803D] shrink-0" />
            <div>
              <h2 className="text-base font-bold text-[#14532D]">
                Actividades LILA en Tarjetas FDC
              </h2>
              <p className="text-xs text-slate-600">
                Frecuencia de actividades LILA registradas en tarjetas FDC de planta
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('fdc')}
            className="text-xs font-semibold text-[#15803D] hover:text-[#14532D] inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Ver tarjetas FDC</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {fdcByLilaActividad.map((item) => (
            <div key={item.nombre} className="p-4 rounded-xl border border-slate-200 bg-white">
              <p className="text-xs font-bold text-[#14532D]">{item.nombre}</p>
              <div className="mt-2 flex items-baseline justify-between">
                <p className="text-2xl font-bold text-[#15803D] tabular-nums">{item.count}</p>
                <span className="text-xs font-mono text-slate-500 tabular-nums">{item.pct}%</span>
              </div>
              <div className="mt-2 w-full h-1.5 bg-slate-200 rounded overflow-hidden">
                <div
                  className="h-full bg-[#15803D] transition-all duration-300"
                  style={{ width: `${item.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Últimas tarjetas registradas */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#14532D]">Últimas Tarjetas Registradas</h2>
            <p className="text-xs text-slate-600">
              Registros reales ingresados en los módulos LDA y FDC
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('registro-general')}
            className="text-xs font-bold text-[#15803D] hover:text-[#14532D] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ir al registro general</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {/* Vista móvil de Últimas Tarjetas */}
        <div className="md:hidden divide-y divide-slate-100">
          {recentCards.map((card) => {
            const esPrueba = isTestTarjeta(card);
            return (
              <div key={card.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-block w-2 h-2 rounded-full ${
                        card.tipo === 'LDA' ? 'bg-[#14532D]' : 'bg-[#22C55E]'
                      }`}
                    />
                    <span className="font-mono font-bold text-sm text-[#14532D]">
                      {card.codigo}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      · {card.tipo}
                    </span>
                    {esPrueba && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-amber-100 text-amber-800 border border-amber-200">
                        Prueba
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-xs font-bold shrink-0 ${
                      card.estado === 'Solucionado'
                        ? 'text-[#15803D]'
                        : card.estado === 'En proceso'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {card.estado}
                  </span>
                </div>
                <p className="text-xs font-semibold text-slate-800">
                  {card.area || 'Área pendiente'} · {card.equipo || 'Equipo pendiente'}
                </p>
                <p className="text-xs text-slate-700 line-clamp-2">{card.descripcion}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-mono text-slate-500">{card.fecha}</span>
                  {onDeleteTarjeta && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError('');
                        setDeleteErrorIsRls(false);
                        setDeleteConfirmCard(card);
                      }}
                      aria-label={`Eliminar tarjeta ${card.codigo}`}
                      className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Eliminar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {recentCards.length === 0 && (
            <div className="py-10 px-4 text-center text-sm text-slate-500">
              No existen tarjetas registradas aún. Utilice los accesos rápidos superiores para agregar
              la primera tarjeta LDA o FDC.
            </div>
          )}
        </div>

        {/* Vista escritorio de Últimas Tarjetas */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold text-[#14532D]">
                <th className="py-2.5 px-4">Código</th>
                <th className="py-2.5 px-4">Fecha</th>
                <th className="py-2.5 px-4">Área y Equipo</th>
                <th className="py-2.5 px-4">Descripción</th>
                <th className="py-2.5 px-4">Responsable</th>
                <th className="py-2.5 px-4">LILA / ECRS</th>
                <th className="py-2.5 px-4">Estado Tarjeta</th>
                {onDeleteTarjeta && <th className="py-2.5 px-4 text-right">Acciones</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {recentCards.map((card) => {
                const ecrsSum = getEcrsCardSummary(card.ecrs);
                const lilaBadges = getLilaShortBadges(card.lila);
                const esPrueba = isTestTarjeta(card);
                return (
                  <tr key={card.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[#14532D] whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-block w-2 h-2 rounded-full ${
                            card.tipo === 'LDA' ? 'bg-[#14532D]' : 'bg-[#22C55E]'
                          }`}
                        />
                        <span>{card.codigo}</span>
                        {esPrueba && (
                          <span className="px-1.5 py-0.5 text-[10px] font-sans font-bold uppercase rounded bg-amber-100 text-amber-800 border border-amber-200">
                            Prueba
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {card.fecha}
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="text-xs font-semibold text-slate-800">
                        {card.area || 'Área pendiente'}
                        {card.linea ? ` · ${card.linea}` : ''}
                      </p>
                      <p className="text-xs text-slate-500 truncate max-w-[220px]">
                        {card.equipo || 'Equipo pendiente'}
                      </p>
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 max-w-xs truncate">
                      {card.descripcion}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {card.responsable || 'Sin asignar'}
                    </td>
                    <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                      <span className="text-slate-700">
                        {lilaBadges.length > 0 ? lilaBadges.join('·') : '-'}
                      </span>
                      <span className="text-slate-300 mx-1">/</span>
                      {ecrsSum.hasEcrs ? (
                        <span className="font-mono font-bold text-[#14532D]">
                          {ecrsSum.seleccionadas.join('·') || 'ECRS'}
                          {ecrsSum.primaryEstado ? ` (${ecrsSum.primaryEstado})` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-400">Sin ECRS</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-bold whitespace-nowrap">
                      <span
                        className={
                          card.estado === 'Solucionado'
                            ? 'text-[#15803D]'
                            : card.estado === 'En proceso'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }
                      >
                        {card.estado}
                      </span>
                    </td>
                    {onDeleteTarjeta && (
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteErrorIsRls(false);
                            setDeleteConfirmCard(card);
                          }}
                          title={
                            esPrueba
                              ? 'Eliminar tarjeta de prueba'
                              : 'Eliminar tarjeta (requiere confirmación)'
                          }
                          aria-label={`Eliminar tarjeta ${card.codigo}`}
                          className="px-2.5 py-1 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Eliminar</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {recentCards.length === 0 && (
                <tr>
                  <td
                    colSpan={onDeleteTarjeta ? 8 : 7}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    No existen tarjetas registradas aún. Utilice los accesos rápidos superiores para
                    agregar la primera tarjeta LDA o FDC.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDeleteModal
        open={Boolean(deleteConfirmCard)}
        title={
          deleteConfirmCard && isTestTarjeta(deleteConfirmCard)
            ? 'Confirmar eliminación de registro de prueba'
            : 'Confirmar eliminación de registro'
        }
        itemLabel={
          deleteConfirmCard
            ? `${deleteConfirmCard.codigo} (${deleteConfirmCard.tipo})${
                isTestTarjeta(deleteConfirmCard) ? ' · Registro de prueba' : ''
              }${deleteConfirmCard.area ? ` · ${deleteConfirmCard.area}` : ''} · ${
                deleteConfirmCard.fecha
              }`
            : undefined
        }
        recordId={deleteConfirmCard?.id}
        recordDescription={deleteConfirmCard?.descripcion}
        message="¿Está seguro de que desea eliminar este registro de Supabase? Esta acción no se puede deshacer."
        deleting={deleting}
        error={deleteError}
        isRlsError={deleteErrorIsRls}
        onOpenRlsHelp={
          onOpenRlsHelp
            ? () => {
                setDeleteConfirmCard(null);
                onOpenRlsHelp();
              }
            : undefined
        }
        confirmLabel="Eliminar"
        requireAdminAck={Boolean(deleteConfirmCard && !isTestTarjeta(deleteConfirmCard))}
        requireTypedConfirmation={
          deleteConfirmCard && !isTestTarjeta(deleteConfirmCard)
            ? deleteConfirmCard.codigo
            : undefined
        }
        onCancel={() => {
          setDeleteError('');
          setDeleteErrorIsRls(false);
          setDeleteConfirmCard(null);
        }}
        onConfirm={async () => {
          if (!deleteConfirmCard || !onDeleteTarjeta) return;
          setDeleting(true);
          setDeleteError('');
          setDeleteErrorIsRls(false);
          try {
            const legacyConfirmed = !isTestTarjeta(deleteConfirmCard);
            const res = await onDeleteTarjeta(deleteConfirmCard.id, { legacyConfirmed });
            if (res && !res.ok) {
              setDeleteError(res.error || 'No se pudo eliminar el registro en Supabase.');
              setDeleteErrorIsRls(
                Boolean(
                  res.isRlsError ||
                    (res.error || '').toLowerCase().includes('rls') ||
                    (res.error || '').includes('42501')
                )
              );
              return;
            }
            setDeleteConfirmCard(null);
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
};
