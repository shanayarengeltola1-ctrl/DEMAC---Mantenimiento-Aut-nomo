import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, X, CheckCircle2, Search } from 'lucide-react';
import {
  AreaPlanta,
  DemacDatabase,
  EquipoPlanta,
  EstadoEquipo,
  NivelCriticidad,
} from '../types/demac';
import { generateId, generateSequentialCode } from '../utils/codeGenerator';

interface AreasEquiposModuleProps {
  db: DemacDatabase;
  onSaveArea: (area: AreaPlanta) => void;
  onDeleteArea: (id: string) => void;
  onSaveEquipo: (equipo: EquipoPlanta) => void;
  onDeleteEquipo: (id: string) => void;
}

const CRITICIDADES: NivelCriticidad[] = ['Baja', 'Media', 'Alta'];
const ESTADOS_EQUIPO: EstadoEquipo[] = ['Operativo', 'En Mantención', 'Detenido'];

export const AreasEquiposModule: React.FC<AreasEquiposModuleProps> = ({
  db,
  onSaveArea,
  onDeleteArea,
  onSaveEquipo,
  onDeleteEquipo,
}) => {
  const [activeTab, setActiveTab] = useState<'areas' | 'equipos'>('equipos');
  const [search, setSearch] = useState('');
  const [filterAreaId, setFilterAreaId] = useState('ALL');

  // Modal Area
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [areaCodigo, setAreaCodigo] = useState('');
  const [areaNombre, setAreaNombre] = useState('');
  const [areaResponsable, setAreaResponsable] = useState('');
  const [areaDesc, setAreaDesc] = useState('');
  const [areaActiva, setAreaActiva] = useState(true);

  // Modal Equipo
  const [eqModalOpen, setEqModalOpen] = useState(false);
  const [editingEqId, setEditingEqId] = useState<string | null>(null);
  const [eqCodigo, setEqCodigo] = useState('');
  const [eqNombre, setEqNombre] = useState('');
  const [eqAreaId, setEqAreaId] = useState('');
  const [eqLinea, setEqLinea] = useState('');
  const [eqCriticidad, setEqCriticidad] = useState<NivelCriticidad>('Media');
  const [eqEstado, setEqEstado] = useState<EstadoEquipo>('Operativo');

  const areaMap = useMemo(() => new Map(db.areas.map((a) => [a.id, a.nombre])), [db.areas]);

  const openNewArea = () => {
    setEditingAreaId(null);
    setAreaCodigo(generateSequentialCode('AR', db.areas.map((a) => a.codigo)));
    setAreaNombre('');
    setAreaResponsable('');
    setAreaDesc('');
    setAreaActiva(true);
    setAreaModalOpen(true);
  };

  const openEditArea = (a: AreaPlanta) => {
    setEditingAreaId(a.id);
    setAreaCodigo(a.codigo);
    setAreaNombre(a.nombre);
    setAreaResponsable(a.responsableArea);
    setAreaDesc(a.descripcion);
    setAreaActiva(a.activa);
    setAreaModalOpen(true);
  };

  const handleSaveAreaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveArea({
      id: editingAreaId || generateId('area'),
      codigo: areaCodigo,
      nombre: areaNombre.trim(),
      responsableArea: areaResponsable.trim(),
      descripcion: areaDesc.trim(),
      activa: areaActiva,
      creadoEn: new Date().toISOString(),
    });
    setAreaModalOpen(false);
  };

  const openNewEquipo = () => {
    setEditingEqId(null);
    setEqCodigo(generateSequentialCode('EQ', db.equipos.map((eq) => eq.codigo)));
    setEqNombre('');
    setEqAreaId(db.areas[0]?.id || '');
    setEqLinea('');
    setEqCriticidad('Media');
    setEqEstado('Operativo');
    setEqModalOpen(true);
  };

  const openEditEquipo = (eq: EquipoPlanta) => {
    setEditingEqId(eq.id);
    setEqCodigo(eq.codigo);
    setEqNombre(eq.nombre);
    setEqAreaId(eq.areaId);
    setEqLinea(eq.linea);
    setEqCriticidad(eq.criticidad);
    setEqEstado(eq.estado);
    setEqModalOpen(true);
  };

  const handleSaveEquipoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveEquipo({
      id: editingEqId || generateId('eq'),
      codigo: eqCodigo,
      nombre: eqNombre.trim(),
      areaId: eqAreaId,
      linea: eqLinea.trim(),
      criticidad: eqCriticidad,
      estado: eqEstado,
      creadoEn: new Date().toISOString(),
    });
    setEqModalOpen(false);
  };

  const filteredEquipos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.equipos.filter((eq) => {
      if (filterAreaId !== 'ALL' && eq.areaId !== filterAreaId) return false;
      if (!q) return true;
      return (
        eq.codigo.toLowerCase().includes(q) ||
        eq.nombre.toLowerCase().includes(q) ||
        eq.linea.toLowerCase().includes(q)
      );
    });
  }, [db.equipos, filterAreaId, search]);

  const filteredAreas = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return db.areas;
    return db.areas.filter(
      (a) =>
        a.codigo.toLowerCase().includes(q) ||
        a.nombre.toLowerCase().includes(q) ||
        a.responsableArea.toLowerCase().includes(q)
    );
  }, [db.areas, search]);

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 border-t-4 border-t-[#14532D] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14532D] tracking-tight">
            Gestión de Áreas y Equipos de Planta
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Estructura productiva de Ariztía para asociar tarjetas LDA, FDC, mejoras y estándares LILA.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={openNewArea}
            className="px-3.5 py-2 bg-[#14532D] hover:bg-[#0F3D22] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Área</span>
          </button>
          <button
            type="button"
            onClick={openNewEquipo}
            className="px-3.5 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nuevo Equipo</span>
          </button>
        </div>
      </div>

      {/* Pestañas y búsqueda */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('equipos')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'equipos'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Equipos ({db.equipos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('areas')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              activeTab === 'areas'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Áreas ({db.areas.length})
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 flex-1 md:max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'equipos'
                  ? 'Buscar equipo por código, nombre o línea...'
                  : 'Buscar área o responsable...'
              }
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
            />
          </div>
          {activeTab === 'equipos' && (
            <select
              aria-label="Filtrar equipos por área"
              value={filterAreaId}
              onChange={(e) => setFilterAreaId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="ALL">Todas las áreas</option>
              {db.areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nombre}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {activeTab === 'equipos' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Nombre del Equipo</th>
                  <th className="py-3 px-4">Área y Línea</th>
                  <th className="py-3 px-4">Criticidad</th>
                  <th className="py-3 px-4">Tarjetas</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredEquipos.map((eq) => {
                  const cardCount = db.tarjetas.filter(
                    (t) =>
                      t.equipoId === eq.id ||
                      t.equipo.trim().toLowerCase() === eq.nombre.trim().toLowerCase()
                  ).length;
                  return (
                    <tr key={eq.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#14532D] whitespace-nowrap">
                        {eq.codigo}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 text-xs">
                        {eq.nombre}
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p className="font-medium text-slate-800">{areaMap.get(eq.areaId)}</p>
                        <p className="text-slate-500">{eq.linea}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{eq.criticidad}</td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700">
                        {cardCount}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            eq.estado === 'Operativo'
                              ? 'text-[#15803D]'
                              : eq.estado === 'En Mantención'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }
                        >
                          {eq.estado}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditEquipo(eq)}
                            aria-label={`Editar ${eq.codigo}`}
                            className="p-1.5 rounded-md text-slate-600 hover:text-[#14532D] hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEquipo(eq.id)}
                            aria-label={`Eliminar ${eq.codigo}`}
                            className="p-1.5 rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEquipos.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                      No hay equipos registrados aún. Presione "Nuevo Equipo" para agregar uno.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Código</th>
                  <th className="py-3 px-4">Nombre del Área</th>
                  <th className="py-3 px-4">Responsable</th>
                  <th className="py-3 px-4">Equipos</th>
                  <th className="py-3 px-4">Tarjetas</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAreas.map((area) => {
                  const eqCount = db.equipos.filter((e) => e.areaId === area.id).length;
                  const cardCount = db.tarjetas.filter(
                    (t) =>
                      t.areaId === area.id ||
                      t.area.trim().toLowerCase() === area.nombre.trim().toLowerCase()
                  ).length;
                  return (
                    <tr key={area.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#14532D] whitespace-nowrap">
                        {area.codigo}
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-bold text-slate-900">{area.nombre}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{area.descripcion}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {area.responsableArea}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700">
                        {eqCount}
                      </td>
                      <td className="py-3 px-4 text-xs font-mono tabular-nums text-slate-700">
                        {cardCount}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditArea(area)}
                            aria-label={`Editar ${area.codigo}`}
                            className="p-1.5 rounded-md text-slate-600 hover:text-[#14532D] hover:bg-slate-100 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteArea(area.id)}
                            aria-label={`Eliminar ${area.codigo}`}
                            className="p-1.5 rounded-md text-slate-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredAreas.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                      No hay áreas registradas aún. Presione "Nueva Área" para agregar una.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Área */}
      {areaModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setAreaModalOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingAreaId ? `Editar Área ${areaCodigo}` : `Nueva Área ${areaCodigo}`}
              </h3>
              <button
                type="button"
                onClick={() => setAreaModalOpen(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAreaSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Código</label>
                  <input
                    type="text"
                    readOnly
                    value={areaCodigo}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre del área
                  </label>
                  <input
                    type="text"
                    required
                    value={areaNombre}
                    onChange={(e) => setAreaNombre(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Responsable de área
                </label>
                <input
                  type="text"
                  required
                  value={areaResponsable}
                  onChange={(e) => setAreaResponsable(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Descripción operativa
                </label>
                <textarea
                  rows={2}
                  value={areaDesc}
                  onChange={(e) => setAreaDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAreaModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Guardar área</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Equipo */}
      {eqModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setEqModalOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingEqId ? `Editar Equipo ${eqCodigo}` : `Nuevo Equipo ${eqCodigo}`}
              </h3>
              <button
                type="button"
                onClick={() => setEqModalOpen(false)}
                className="p-1 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEquipoSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Código</label>
                  <input
                    type="text"
                    readOnly
                    value={eqCodigo}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 font-mono"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nombre del equipo
                  </label>
                  <input
                    type="text"
                    required
                    value={eqNombre}
                    onChange={(e) => setEqNombre(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Área</label>
                  <select
                    value={eqAreaId}
                    onChange={(e) => setEqAreaId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {db.areas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Línea / Sub-zona
                  </label>
                  <input
                    type="text"
                    required
                    value={eqLinea}
                    onChange={(e) => setEqLinea(e.target.value)}
                    placeholder="Ej.: Línea Trozado 01"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Criticidad
                  </label>
                  <select
                    value={eqCriticidad}
                    onChange={(e) => setEqCriticidad(e.target.value as NivelCriticidad)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {CRITICIDADES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                  <select
                    value={eqEstado}
                    onChange={(e) => setEqEstado(e.target.value as EstadoEquipo)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ESTADOS_EQUIPO.map((es) => (
                      <option key={es} value={es}>
                        {es}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEqModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Guardar equipo</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
