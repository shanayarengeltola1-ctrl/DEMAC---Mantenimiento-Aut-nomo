import React, { useMemo, useState } from 'react';
import { Plus, Search, Pencil, Trash2, X, CheckCircle2, Eye, AlertCircle } from 'lucide-react';
import { DemacDatabase, MejoraDemac, MejoraEstado } from '../types/demac';
import { generateId, generateSequentialCode, isTestRecordId } from '../utils/codeGenerator';
import { PhotoField } from './PhotoField';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface MejorasModuleProps {
  db: DemacDatabase;
  testMode?: boolean;
  onSaveMejora: (mejora: MejoraDemac) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteMejora: (id: string) => Promise<{ ok: boolean; error?: string }> | void;
}

const ESTADOS_MEJORA: MejoraEstado[] = ['Planificada', 'En Ejecución', 'Validada', 'Estandarizada'];

export const MejorasModule: React.FC<MejorasModuleProps> = ({
  db,
  testMode = false,
  onSaveMejora,
  onDeleteMejora,
}) => {
  const [search, setSearch] = useState('');
  const [filterEstado, setFilterEstado] = useState<'ALL' | MejoraEstado>('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [detailItem, setDetailItem] = useState<MejoraDemac | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MejoraDemac | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Form state
  const [codigo, setCodigo] = useState('');
  const [titulo, setTitulo] = useState('');
  const [tarjetaRelacionadaId, setTarjetaRelacionadaId] = useState('');
  const [area, setArea] = useState('');
  const [equipo, setEquipo] = useState('');
  const [descripcionProblema, setDescripcionProblema] = useState('');
  const [solucionImplementada, setSolucionImplementada] = useState('');
  const [ahorroTiempoMin, setAhorroTiempoMin] = useState(10);
  const [ahorroCostoMensual, setAhorroCostoMensual] = useState(50000);
  const [responsable, setResponsable] = useState('');
  const [estado, setEstado] = useState<MejoraEstado>('Planificada');
  const [progreso, setProgreso] = useState(20);
  const [fechaInicio, setFechaInicio] = useState(() => new Date().toISOString().slice(0, 10));
  const [fechaObjetivo, setFechaObjetivo] = useState(() => new Date().toISOString().slice(0, 10));
  const [fotoAntes, setFotoAntes] = useState<string | undefined>(undefined);
  const [fotoDespues, setFotoDespues] = useState<string | undefined>(undefined);

  const areaMap = useMemo(() => new Map(db.areas.map((a) => [a.id, a.nombre])), [db.areas]);
  const equipoMap = useMemo(() => new Map(db.equipos.map((e) => [e.id, e.nombre])), [db.equipos]);

  const openNewForm = () => {
    const nextCode = generateSequentialCode('MEJ', db.mejoras.map((m) => m.codigo));
    const today = new Date().toISOString().slice(0, 10);

    setEditingId(null);
    setFormError('');
    setCodigo(nextCode);
    setTitulo('');
    setTarjetaRelacionadaId('');
    setArea('');
    setEquipo('');
    setDescripcionProblema('');
    setSolucionImplementada('');
    setAhorroTiempoMin(10);
    setAhorroCostoMensual(50000);
    setResponsable('');
    setEstado('Planificada');
    setProgreso(20);
    setFechaInicio(today);
    setFechaObjetivo(today);
    setFotoAntes(undefined);
    setFotoDespues(undefined);
    setFormOpen(true);
  };

  const openEditForm = (m: MejoraDemac) => {
    setEditingId(m.id);
    setFormError('');
    setCodigo(m.codigo);
    setTitulo(m.titulo);
    setTarjetaRelacionadaId(m.tarjetaRelacionadaId || '');
    setArea(m.area || (m.areaId ? areaMap.get(m.areaId) || '' : ''));
    setEquipo(m.equipo || (m.equipoId ? equipoMap.get(m.equipoId) || '' : ''));
    setDescripcionProblema(m.descripcionProblema);
    setSolucionImplementada(m.solucionImplementada);
    setAhorroTiempoMin(m.ahorroTiempoMin);
    setAhorroCostoMensual(m.ahorroCostoMensual);
    setResponsable(m.responsable);
    setEstado(m.estado);
    setProgreso(m.progreso);
    setFechaInicio(m.fechaInicio);
    setFechaObjetivo(m.fechaObjetivo);
    setFotoAntes(m.fotoAntes);
    setFotoDespues(m.fotoDespues);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    const duplicate = db.mejoras.some(
      (m) => m.id !== editingId && m.codigo.trim().toLowerCase() === codigo.trim().toLowerCase()
    );
    if (duplicate) {
      setFormError(`Ya existe una mejora registrada con el código ${codigo}.`);
      return;
    }

    const matchedArea = db.areas.find(
      (a) => a.nombre.trim().toLowerCase() === area.trim().toLowerCase()
    );
    const matchedEq = db.equipos.find(
      (eq) => eq.nombre.trim().toLowerCase() === equipo.trim().toLowerCase()
    );

    setSaving(true);
    try {
      const res = await onSaveMejora({
        id: editingId || generateId('mej', testMode),
        codigo,
        titulo: titulo.trim(),
        tarjetaRelacionadaId: tarjetaRelacionadaId || undefined,
        areaId: matchedArea?.id,
        equipoId: matchedEq?.id,
        area: area.trim(),
        equipo: equipo.trim(),
        descripcionProblema: descripcionProblema.trim(),
        solucionImplementada: solucionImplementada.trim(),
        ahorroTiempoMin: Number(ahorroTiempoMin) || 0,
        ahorroCostoMensual: Number(ahorroCostoMensual) || 0,
        responsable: responsable.trim(),
        estado,
        progreso: Number(progreso) || 0,
        fechaInicio,
        fechaObjetivo,
        fotoAntes,
        fotoDespues,
        actualizadoEn: new Date().toISOString(),
      });
      if (res && !res.ok) {
        setFormError(res.error || 'No se pudo guardar la mejora en Supabase.');
        return;
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.mejoras.filter((m) => {
      if (filterEstado !== 'ALL' && m.estado !== filterEstado) return false;
      if (!q) return true;
      return (
        m.codigo.toLowerCase().includes(q) ||
        m.titulo.toLowerCase().includes(q) ||
        m.responsable.toLowerCase().includes(q)
      );
    });
  }, [db.mejoras, filterEstado, search]);

  const summary = useMemo(() => {
    const totalMin = db.mejoras.reduce((acc, m) => acc + m.ahorroTiempoMin, 0);
    const totalClp = db.mejoras.reduce((acc, m) => acc + m.ahorroCostoMensual, 0);
    const estandarizadas = db.mejoras.filter((m) => m.estado === 'Estandarizada').length;
    return { totalMin, totalClp, estandarizadas };
  }, [db.mejoras]);

  return (
    <div className="space-y-5">
      <div className="bg-slate-50 border border-slate-200 border-t-4 border-t-[#14532D] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14532D] tracking-tight">
            Seguimiento de Mejoras DEMAC
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Control de iniciativas Kaizen, reducción de tiempos LILA y estandarización de soluciones.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Registrar Mejora</span>
        </button>
      </div>

      {/* KPIs de mejoras */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Mejoras Estandarizadas</p>
          <p className="mt-1 text-2xl font-bold text-[#15803D] tabular-nums">
            {summary.estandarizadas} / {db.mejoras.length}
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Ahorro de Tiempo LILA</p>
          <p className="mt-1 text-2xl font-bold text-[#14532D] tabular-nums">
            {summary.totalMin} min / ciclo
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500">Ahorro Mensual Estimado</p>
          <p className="mt-1 text-2xl font-bold text-[#14532D] tabular-nums">
            ${summary.totalClp.toLocaleString('es-CL')} CLP
          </p>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar mejora por código, título o responsable..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
          />
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['ALL', ...ESTADOS_MEJORA] as const).map((est) => (
            <button
              key={est}
              type="button"
              onClick={() => setFilterEstado(est)}
              className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                filterEstado === est
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {est === 'ALL' ? 'Todas' : est}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Título y Equipo</th>
                <th className="py-3 px-4">Ahorro</th>
                <th className="py-3 px-4">Avance</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((m) => (
                <tr key={m.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono tabular-nums font-bold text-[#14532D] whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <span>{m.codigo}</span>
                      {isTestRecordId(m.id) && (
                        <span className="px-1.5 py-0.5 text-[10px] font-sans font-bold uppercase tracking-wide rounded bg-amber-100 text-amber-800 border border-amber-200">
                          Prueba
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-xs font-bold text-slate-900">{m.titulo}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {m.area || (m.areaId ? areaMap.get(m.areaId) : '') || 'Sin área'} ·{' '}
                      {m.equipo || (m.equipoId ? equipoMap.get(m.equipoId) : '') || 'Sin equipo'} · Resp.:{' '}
                      {m.responsable || 'Sin asignar'}
                    </p>
                  </td>
                  <td className="py-3 px-4 text-xs tabular-nums whitespace-nowrap">
                    <p className="font-semibold text-[#15803D]">{m.ahorroTiempoMin} min</p>
                    <p className="text-slate-500">${m.ahorroCostoMensual.toLocaleString('es-CL')}/mes</p>
                  </td>
                  <td className="py-3 px-4 min-w-[140px]">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-2 bg-slate-100 rounded overflow-hidden">
                        <div
                          className={`h-full ${
                            m.progreso >= 100 || m.estado === 'Estandarizada' || m.estado === 'Validada'
                              ? 'bg-[#15803D]'
                              : 'bg-[#14532D]'
                          }`}
                          style={{ width: `${m.progreso}%` }}
                        />
                      </div>
                      <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                        {m.progreso}%
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded border ${
                        m.estado === 'Estandarizada' || m.estado === 'Validada'
                          ? 'bg-emerald-50 text-[#15803D] border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {m.estado}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailItem(m)}
                        aria-label={`Ver ${m.codigo}`}
                        className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-[#14532D] hover:border-[#14532D]/40 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Ver</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(m)}
                        aria-label={`Editar ${m.codigo}`}
                        className="px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#14532D] hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError('');
                          setDeleteTarget(m);
                        }}
                        aria-label={`Eliminar ${m.codigo}`}
                        className="px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No existen mejoras registradas con este criterio.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Formulario Mejora */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {editingId ? `Editar Mejora ${codigo}` : `Registrar Mejora ${codigo}`}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Seguimiento de solución aplicada e impacto en planta
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Código</label>
                  <input
                    type="text"
                    readOnly
                    value={codigo}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-100 font-mono font-semibold"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Título de la mejora
                  </label>
                  <input
                    type="text"
                    required
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ej.: Instalación de puerta abisagrada en equipo..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Área</label>
                  <input
                    type="text"
                    list="mejoras-areas-list"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Escriba o seleccione el área..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <datalist id="mejoras-areas-list">
                    {db.areas.map((a) => (
                      <option key={a.id} value={a.nombre} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Equipo</label>
                  <input
                    type="text"
                    list="mejoras-equipos-list"
                    value={equipo}
                    onChange={(e) => setEquipo(e.target.value)}
                    placeholder="Escriba o seleccione el equipo..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <datalist id="mejoras-equipos-list">
                    {db.equipos.map((eq) => (
                      <option key={eq.id} value={eq.nombre} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tarjeta asociada (opcional)
                  </label>
                  <select
                    value={tarjetaRelacionadaId}
                    onChange={(e) => setTarjetaRelacionadaId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Sin tarjeta vinculada</option>
                    {db.tarjetas.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.codigo} ({t.tipo})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Situación inicial / Problema
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={descripcionProblema}
                    onChange={(e) => setDescripcionProblema(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Solución implementada
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={solucionImplementada}
                    onChange={(e) => setSolucionImplementada(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ahorro tiempo (min)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={ahorroTiempoMin}
                    onChange={(e) => setAhorroTiempoMin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ahorro CLP/mes
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={ahorroCostoMensual}
                    onChange={(e) => setAhorroCostoMensual(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Estado</label>
                  <select
                    value={estado}
                    onChange={(e) => {
                      const next = e.target.value as MejoraEstado;
                      setEstado(next);
                      if (next === 'Estandarizada') setProgreso(100);
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {ESTADOS_MEJORA.map((e) => (
                      <option key={e} value={e}>
                        {e}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Avance ({progreso}%)
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={progreso}
                    onChange={(e) => setProgreso(Number(e.target.value))}
                    className="w-full mt-2 accent-[#14532D]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Responsable
                  </label>
                  <input
                    type="text"
                    required
                    value={responsable}
                    onChange={(e) => setResponsable(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha inicio
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaInicio}
                    onChange={(e) => setFechaInicio(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fecha objetivo
                  </label>
                  <input
                    type="date"
                    required
                    value={fechaObjetivo}
                    onChange={(e) => setFechaObjetivo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <PhotoField
                  label="Fotografía ANTES"
                  value={fotoAntes}
                  folder="mejoras-antes"
                  fileNamePrefix={`${codigo}_antes`}
                  onChange={setFotoAntes}
                />
                <PhotoField
                  label="Fotografía DESPUÉS"
                  value={fotoDespues}
                  folder="mejoras-despues"
                  fileNamePrefix={`${codigo}_despues`}
                  onChange={setFotoDespues}
                />
              </div>

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Guardando...' : 'Guardar mejora'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detalle Mejora */}
      {detailItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <div>
                <p className="text-base font-bold">
                  {detailItem.codigo} · {detailItem.titulo}
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  {detailItem.area || (detailItem.areaId ? areaMap.get(detailItem.areaId) : '') || 'Sin área'} ·{' '}
                  {detailItem.equipo || (detailItem.equipoId ? equipoMap.get(detailItem.equipoId) : '') || 'Sin equipo'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div>
                  <p className="text-slate-500">Estado</p>
                  <p className="font-bold text-[#14532D]">{detailItem.estado}</p>
                </div>
                <div>
                  <p className="text-slate-500">Avance</p>
                  <p className="font-bold tabular-nums">{detailItem.progreso}%</p>
                </div>
                <div>
                  <p className="text-slate-500">Ahorro Tiempo</p>
                  <p className="font-bold text-[#15803D] tabular-nums">
                    {detailItem.ahorroTiempoMin} min/ciclo
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Ahorro Mensual</p>
                  <p className="font-bold tabular-nums">
                    ${detailItem.ahorroCostoMensual.toLocaleString('es-CL')}
                  </p>
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Problema original</p>
                <p className="mt-1 text-slate-800">{detailItem.descripcionProblema}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500">Solución implementada</p>
                <p className="mt-1 text-slate-800">{detailItem.solucionImplementada}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs font-semibold">
                    Antes
                  </div>
                  {detailItem.fotoAntes ? (
                    <img
                      src={detailItem.fotoAntes}
                      alt="Antes"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/3] flex items-center justify-center text-xs text-slate-400">
                      Sin fotografía
                    </div>
                  )}
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                  <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 text-xs font-semibold text-[#15803D]">
                    Después
                  </div>
                  {detailItem.fotoDespues ? (
                    <img
                      src={detailItem.fotoDespues}
                      alt="Después"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-[4/3] object-cover"
                    />
                  ) : (
                    <div className="aspect-[4/3] flex items-center justify-center text-xs text-slate-400">
                      Sin fotografía
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const item = detailItem;
                    setDetailItem(null);
                    openEditForm(item);
                  }}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#14532D] hover:bg-[#0F3D22] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const item = detailItem;
                    setDetailItem(null);
                    setDeleteError('');
                    setDeleteTarget(item);
                  }}
                  className="px-4 py-2 text-xs font-bold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Eliminar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Confirmar eliminación de mejora"
        itemLabel={deleteTarget ? `${deleteTarget.codigo} · ${deleteTarget.titulo}` : undefined}
        message="¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer."
        deleting={deleting}
        error={deleteError}
        confirmLabel="Eliminar mejora"
        onCancel={() => {
          setDeleteError('');
          setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          setDeleteError('');
          try {
            const res = await onDeleteMejora(deleteTarget.id);
            if (res && !res.ok) {
              setDeleteError(res.error || 'No se pudo eliminar la mejora en Supabase.');
              return;
            }
            setDeleteTarget(null);
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
};
