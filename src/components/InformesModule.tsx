import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Download, Printer, CheckCircle2 } from 'lucide-react';
import { DemacDatabase, TarjetaEstado, TarjetaTipo } from '../types/demac';
import { exportDatabaseToExcel, exportTarjetasToCsv } from '../utils/exportUtils';
import {
  FDC_LILA_OPCIONES,
  getFdcCardLilaCategorias,
  getFdcCardLilaSummaryText,
} from '../utils/fuentesContaminacion';

interface InformesModuleProps {
  db: DemacDatabase;
}

export const InformesModule: React.FC<InformesModuleProps> = ({ db }) => {
  const [filterArea, setFilterArea] = useState('ALL');
  const [filterTipo, setFilterTipo] = useState<'ALL' | TarjetaTipo>('ALL');
  const [filterEstado, setFilterEstado] = useState<'ALL' | TarjetaEstado>('ALL');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [exportSuccess, setExportSuccess] = useState('');

  const areaOptions = useMemo(() => {
    const set = new Set<string>();
    db.areas.forEach((a) => {
      if (a.nombre.trim()) set.add(a.nombre.trim());
    });
    db.tarjetas.forEach((t) => {
      if (t.area?.trim()) set.add(t.area.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.areas, db.tarjetas]);

  const filteredDb = useMemo<DemacDatabase>(() => {
    const tarjetas = db.tarjetas.filter((t) => {
      if (filterArea !== 'ALL' && (t.area || '').trim() !== filterArea) return false;
      if (filterTipo !== 'ALL' && t.tipo !== filterTipo) return false;
      if (filterEstado !== 'ALL' && t.estado !== filterEstado) return false;
      if (fechaDesde && t.fecha < fechaDesde) return false;
      if (fechaHasta && t.fecha > fechaHasta) return false;
      return true;
    });

    const areaMap = new Map(db.areas.map((a) => [a.id, a.nombre]));
    const mejoras =
      filterArea === 'ALL'
        ? db.mejoras
        : db.mejoras.filter(
            (m) => (m.area || (m.areaId ? areaMap.get(m.areaId) : '') || '').trim() === filterArea
          );
    const estandaresLila =
      filterArea === 'ALL'
        ? db.estandaresLila
        : db.estandaresLila.filter(
            (l) => (l.area || (l.areaId ? areaMap.get(l.areaId) : '') || '').trim() === filterArea
          );

    return {
      ...db,
      tarjetas,
      mejoras,
      estandaresLila,
    };
  }, [db, filterArea, filterTipo, filterEstado, fechaDesde, fechaHasta]);

  const fdcByLilaActividad = useMemo(() => {
    const fdcCards = filteredDb.tarjetas.filter((t) => t.tipo === 'FDC');
    return FDC_LILA_OPCIONES.map((nombre) => ({
      nombre,
      count: fdcCards.filter((t) => getFdcCardLilaCategorias(t).includes(nombre)).length,
    }));
  }, [filteredDb.tarjetas]);

  const handleExportExcel = () => {
    exportDatabaseToExcel(filteredDb, 'DEMAC_Ariztia_Reporte');
    setExportSuccess('Libro Excel (.xlsx) descargado correctamente con todas las hojas.');
    setTimeout(() => setExportSuccess(''), 4000);
  };

  const handleExportCsv = () => {
    exportTarjetasToCsv(filteredDb, 'DEMAC_Tarjetas_Ariztia');
    setExportSuccess('Archivo CSV (UTF-8 compatible con Excel en Windows) descargado.');
    setTimeout(() => setExportSuccess(''), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Membrete corporativo solo para impresión */}
      <div className="hidden print:flex items-center justify-between border-b-2 border-[#15803D] pb-3 mb-2">
        <div className="flex items-center gap-3">
          <img
            src="/assets/aistudio/image_fe48648e.png"
            alt="Ariztía"
            className="h-10 w-auto object-contain"
          />
          <div>
            <p className="text-sm font-extrabold text-[#14532D] tracking-tight">
              MANTENIMIENTO AUTÓNOMO · ARIZTÍA
            </p>
            <p className="text-xs text-slate-600">
              Pequeñas acciones, grandes mejoras
            </p>
          </div>
        </div>
        <p className="text-xs font-mono text-slate-600">
          Fecha emisión: {new Date().toISOString().slice(0, 10)}
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-200 border-t-4 border-t-[#14532D] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14532D] tracking-tight">
            Informes y Exportación a Excel y CSV
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Genere reportes filtrados en formato Microsoft Excel (.xlsx), CSV o vista de impresión.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
          <button
            type="button"
            onClick={handleExportExcel}
            className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Exportar Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-4 py-2 bg-[#14532D] hover:bg-[#0F3D22] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {exportSuccess && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 no-print">
          <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" />
          <span>{exportSuccess}</span>
        </div>
      )}

      {/* Parámetros del informe */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 no-print">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Área</label>
          <select
            value={filterArea}
            onChange={(e) => setFilterArea(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Todas las áreas</option>
            {areaOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo tarjeta</label>
          <select
            value={filterTipo}
            onChange={(e) => setFilterTipo(e.target.value as 'ALL' | TarjetaTipo)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">LDA y FDC</option>
            <option value="LDA">Solo LDA</option>
            <option value="FDC">Solo FDC</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
          <select
            value={filterEstado}
            onChange={(e) => setFilterEstado(e.target.value as 'ALL' | TarjetaEstado)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="ALL">Todos</option>
            <option value="Pendiente">Pendiente</option>
            <option value="En proceso">En proceso</option>
            <option value="Solucionado">Solucionado</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Desde fecha</label>
          <input
            type="date"
            value={fechaDesde}
            onChange={(e) => setFechaDesde(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Hasta fecha</label>
          <input
            type="date"
            value={fechaHasta}
            onChange={(e) => setFechaHasta(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Resumen del reporte filtrado */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Tarjetas incluidas</p>
          <p className="mt-1 text-2xl font-bold text-[#14532D] tabular-nums">
            {filteredDb.tarjetas.length}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Solucionadas en selección</p>
          <p className="mt-1 text-2xl font-bold text-[#15803D] tabular-nums">
            {filteredDb.tarjetas.filter((t) => t.estado === 'Solucionado').length}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Mejoras incluidas</p>
          <p className="mt-1 text-2xl font-bold text-[#14532D] tabular-nums">
            {filteredDb.mejoras.length}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Estándares LILA</p>
          <p className="mt-1 text-2xl font-bold text-[#14532D] tabular-nums">
            {filteredDb.estandaresLila.length}
          </p>
        </div>
      </div>

      {/* Resumen de Actividades LILA en Tarjetas FDC */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
        <p className="text-xs font-bold text-[#14532D] uppercase tracking-wide mb-3">
          Actividades LILA en Tarjetas FDC
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {fdcByLilaActividad.map((item) => (
            <div key={item.nombre} className="bg-white border border-slate-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-slate-600">{item.nombre}</p>
              <p className="mt-1 text-xl font-bold text-[#15803D] tabular-nums">{item.count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Vista previa del informe */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#14532D]">
            Vista previa de tarjetas a exportar ({filteredDb.tarjetas.length})
          </h3>
          <span className="text-xs text-slate-500">
            El libro Excel incluye 5 hojas: Resumen, Tarjetas, Mejoras, Estándares LILA y Equipos
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Código</th>
                <th className="py-2.5 px-4">Tipo</th>
                <th className="py-2.5 px-4">Fecha</th>
                <th className="py-2.5 px-4">Área</th>
                <th className="py-2.5 px-4">Equipo</th>
                <th className="py-2.5 px-4">Actividades LILA (FDC)</th>
                <th className="py-2.5 px-4">Responsable</th>
                <th className="py-2.5 px-4">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredDb.tarjetas.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 px-4 font-mono font-bold text-[#14532D]">{t.codigo}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`font-semibold ${
                        t.tipo === 'LDA' ? 'text-[#15803D]' : 'text-[#14532D]'
                      }`}
                    >
                      {t.tipo}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums">{t.fecha}</td>
                  <td className="py-2.5 px-4">{t.area || 'Pendiente'}</td>
                  <td className="py-2.5 px-4">{t.equipo || 'Pendiente'}</td>
                  <td className="py-2.5 px-4">
                    {t.tipo === 'FDC' ? getFdcCardLilaSummaryText(t) || '-' : '-'}
                  </td>
                  <td className="py-2.5 px-4">{t.responsable || 'Sin asignar'}</td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`font-semibold ${
                        t.estado === 'Solucionado' ? 'text-[#15803D]' : 'text-amber-700'
                      }`}
                    >
                      {t.estado}
                    </span>
                  </td>
                </tr>
              ))}
              {filteredDb.tarjetas.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No existen registros para los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
