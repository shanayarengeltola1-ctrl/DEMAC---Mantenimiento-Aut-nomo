import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  X,
  ClipboardCheck,
  AlertCircle,
} from 'lucide-react';
import {
  CategoriaLila,
  DemacDatabase,
  EstandarLila,
  FrecuenciaLila,
  RegistroEjecucionLila,
  TurnoPlanta,
} from '../types/demac';
import { generateId, generateSequentialCode, isTestRecordId } from '../utils/codeGenerator';
import { getFdcCardLilaDisplayList } from '../utils/fuentesContaminacion';
import { normalizeTarjetaLila } from './TarjetaLilaSection';
import { normalizeEpp } from './TarjetaEppHerramientasSection';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';

interface LilaModuleProps {
  db: DemacDatabase;
  testMode?: boolean;
  onSaveEstandar: (estandar: EstandarLila) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteEstandar: (id: string) => Promise<{ ok: boolean; error?: string }> | void;
  onSaveEjecucion: (ejecucion: RegistroEjecucionLila) => Promise<{ ok: boolean; error?: string }> | void;
  onDeleteEjecucion: (id: string) => Promise<{ ok: boolean; error?: string }> | void;
}

const CATEGORIAS: CategoriaLila[] = ['Limpieza', 'Inspección', 'Lubricación', 'Ajuste'];
const FRECUENCIAS: FrecuenciaLila[] = ['Diaria', 'Semanal', 'Quincenal', 'Mensual'];
const TURNOS: TurnoPlanta[] = ['Turno A (Mañana)', 'Turno B (Tarde)', 'Turno C (Noche)'];

type LilaDeleteTarget =
  | { kind: 'estandar'; item: EstandarLila }
  | { kind: 'ejecucion'; item: RegistroEjecucionLila };

export const LilaModule: React.FC<LilaModuleProps> = ({
  db,
  testMode = false,
  onSaveEstandar,
  onDeleteEstandar,
  onSaveEjecucion,
  onDeleteEjecucion,
}) => {
  const [subTab, setSubTab] = useState<'tarjetas' | 'estandares' | 'checklist'>('tarjetas');
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<'ALL' | CategoriaLila>('ALL');
  const [filterArea, setFilterArea] = useState<string>('ALL');

  // Checklist execution state
  const [checkFecha, setCheckFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkTurno, setCheckTurno] = useState<TurnoPlanta>('Turno A (Mañana)');
  const [ejecutor, setEjecutor] = useState('');
  const [checklistError, setChecklistError] = useState('');

  // Form modal state (Estándar LILA)
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [area, setArea] = useState('');
  const [equipo, setEquipo] = useState('');
  const [categoria, setCategoria] = useState<CategoriaLila>('Limpieza');
  const [actividad, setActividad] = useState('');
  const [criterioEstandar, setCriterioEstandar] = useState('');
  const [metodoHerramienta, setMetodoHerramienta] = useState('');
  const [frecuencia, setFrecuencia] = useState<FrecuenciaLila>('Diaria');
  const [tiempoMinutos, setTiempoMinutos] = useState(5);
  const [seguridadEpp, setSeguridadEpp] = useState('Bloqueo LOTO y guantes de seguridad');
  const [activo, setActivo] = useState(true);

  // Edit modal state (Ejecución LILA)
  const [editingEj, setEditingEj] = useState<RegistroEjecucionLila | null>(null);
  const [ejFecha, setEjFecha] = useState('');
  const [ejTurno, setEjTurno] = useState<TurnoPlanta>('Turno A (Mañana)');
  const [ejEjecutadoPor, setEjEjecutadoPor] = useState('');
  const [ejCumplido, setEjCumplido] = useState(true);
  const [ejObservacion, setEjObservacion] = useState('');
  const [ejSaving, setEjSaving] = useState(false);
  const [ejError, setEjError] = useState('');

  // Delete confirmation state
  const [deleteTarget, setDeleteTarget] = useState<LilaDeleteTarget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const areaMap = useMemo(() => new Map(db.areas.map((a) => [a.id, a.nombre])), [db.areas]);
  const equipoMap = useMemo(() => new Map(db.equipos.map((e) => [e.id, e])), [db.equipos]);
  const estandarMap = useMemo(
    () => new Map(db.estandaresLila.map((e) => [e.id, e])),
    [db.estandaresLila]
  );

  const openNewForm = () => {
    const nextCode = generateSequentialCode('LILA', db.estandaresLila.map((l) => l.codigo));
    setEditingId(null);
    setFormError('');
    setCodigo(nextCode);
    setArea('');
    setEquipo('');
    setCategoria('Limpieza');
    setActividad('');
    setCriterioEstandar('');
    setMetodoHerramienta('');
    setFrecuencia('Diaria');
    setTiempoMinutos(5);
    setSeguridadEpp('Bloqueo LOTO, guantes y lentes de seguridad');
    setActivo(true);
    setFormOpen(true);
  };

  const openEditForm = (item: EstandarLila) => {
    setEditingId(item.id);
    setFormError('');
    setCodigo(item.codigo);
    setArea(item.area || (item.areaId ? areaMap.get(item.areaId) || '' : ''));
    setEquipo(item.equipo || (item.equipoId ? equipoMap.get(item.equipoId)?.nombre || '' : ''));
    setCategoria(item.categoria);
    setActividad(item.actividad);
    setCriterioEstandar(item.criterioEstandar);
    setMetodoHerramienta(item.metodoHerramienta);
    setFrecuencia(item.frecuencia);
    setTiempoMinutos(item.tiempoMinutos);
    setSeguridadEpp(item.seguridadEpp);
    setActivo(item.activo);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');

    const duplicate = db.estandaresLila.some(
      (est) => est.id !== editingId && est.codigo.trim().toLowerCase() === codigo.trim().toLowerCase()
    );
    if (duplicate) {
      setFormError(`Ya existe un estándar LILA registrado con el código ${codigo}.`);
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
      const existing = editingId ? estandarMap.get(editingId) : undefined;
      const res = await onSaveEstandar({
        id: editingId || generateId('lila', testMode),
        codigo,
        areaId: matchedArea?.id,
        equipoId: matchedEq?.id,
        area: area.trim(),
        equipo: equipo.trim(),
        categoria,
        actividad: actividad.trim(),
        criterioEstandar: criterioEstandar.trim(),
        metodoHerramienta: metodoHerramienta.trim(),
        frecuencia,
        tiempoMinutos: Number(tiempoMinutos) || 5,
        seguridadEpp: seguridadEpp.trim(),
        activo,
        creadoEn: existing?.creadoEn || new Date().toISOString(),
      });
      if (res && !res.ok) {
        setFormError(res.error || 'No se pudo guardar el estándar LILA en Supabase.');
        return;
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filteredStandards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.estandaresLila.filter((item) => {
      if (filterCat !== 'ALL' && item.categoria !== filterCat) return false;
      if (filterArea !== 'ALL' && item.areaId !== filterArea) return false;
      if (!q) return true;
      const eqName = (
        item.equipo ||
        (item.equipoId ? equipoMap.get(item.equipoId)?.nombre || '' : '')
      ).toLowerCase();
      return (
        item.codigo.toLowerCase().includes(q) ||
        item.actividad.toLowerCase().includes(q) ||
        eqName.includes(q)
      );
    });
  }, [db.estandaresLila, filterCat, filterArea, search, equipoMap]);

  const executionLookup = useMemo(() => {
    const map = new Map<string, RegistroEjecucionLila>();
    for (const ej of db.ejecucionesLila) {
      if (ej.fecha === checkFecha && ej.turno === checkTurno) {
        map.set(ej.estandarId, ej);
      }
    }
    return map;
  }, [db.ejecucionesLila, checkFecha, checkTurno]);

  const sortedEjecuciones = useMemo(
    () =>
      [...db.ejecucionesLila].sort((a, b) => {
        if (a.fecha !== b.fecha) return b.fecha.localeCompare(a.fecha);
        return a.turno.localeCompare(b.turno);
      }),
    [db.ejecucionesLila]
  );

  const handleLogCheck = async (estandarId: string, cumplido: boolean) => {
    setChecklistError('');
    const existing = executionLookup.get(estandarId);
    const res = await onSaveEjecucion({
      id: existing?.id || generateId('ej', testMode),
      estandarId,
      fecha: checkFecha,
      turno: checkTurno,
      ejecutadoPor: ejecutor.trim() || 'Administrador',
      cumplido,
      observacion: cumplido ? 'Ejecutado conforme estándar' : 'Requiere revisión / pendiente',
    });
    if (res && !res.ok) {
      setChecklistError(res.error || 'No se pudo registrar la ejecución LILA en Supabase.');
    }
  };

  const openEditEjecucion = (ej: RegistroEjecucionLila) => {
    setEditingEj(ej);
    setEjFecha(ej.fecha);
    setEjTurno(ej.turno);
    setEjEjecutadoPor(ej.ejecutadoPor);
    setEjCumplido(ej.cumplido);
    setEjObservacion(ej.observacion || '');
    setEjError('');
  };

  const handleSaveEjecucionEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEj || ejSaving) return;
    setEjError('');
    setEjSaving(true);
    try {
      const res = await onSaveEjecucion({
        ...editingEj,
        fecha: ejFecha,
        turno: ejTurno,
        ejecutadoPor: ejEjecutadoPor.trim() || 'Administrador',
        cumplido: ejCumplido,
        observacion: ejObservacion.trim(),
      });
      if (res && !res.ok) {
        setEjError(res.error || 'No se pudo actualizar la ejecución LILA en Supabase.');
        return;
      }
      setEditingEj(null);
    } finally {
      setEjSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError('');
    try {
      const res =
        deleteTarget.kind === 'estandar'
          ? await onDeleteEstandar(deleteTarget.item.id)
          : await onDeleteEjecucion(deleteTarget.item.id);
      if (res && !res.ok) {
        setDeleteError(res.error || 'No se pudo eliminar el registro en Supabase.');
        return;
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const checklistStats = useMemo(() => {
    const active = db.estandaresLila.filter((e) => e.activo);
    const done = active.filter((e) => executionLookup.get(e.id)?.cumplido).length;
    const totalMin = active.reduce((acc, e) => acc + e.tiempoMinutos, 0);
    return { total: active.length, done, totalMin };
  }, [db.estandaresLila, executionLookup]);

  const lilaFromCards = useMemo(() => {
    const rows: {
      key: string;
      codigoTarjeta: string;
      tipoTarjeta: 'LDA' | 'FDC';
      area: string;
      equipo: string;
      pilar: string;
      actividad: string;
      punto: string;
      detalle: string;
      frecuencia: string;
      epp: string;
    }[] = [];

    db.tarjetas.forEach((t) => {
      const nl = normalizeTarjetaLila(t.lila);
      const eppObj = normalizeEpp(t.epp);
      const eppText = [
        ...eppObj.seleccionados,
        eppObj.otrosEpp ? `Otros: ${eppObj.otrosEpp}` : '',
      ]
        .filter(Boolean)
        .join(', ');

      if (t.tipo === 'FDC') {
        getFdcCardLilaDisplayList(t).forEach((act, i) =>
          rows.push({
            key: `${t.id}_fdc_lila_${i}`,
            codigoTarjeta: t.codigo,
            tipoTarjeta: t.tipo,
            area: t.area || '-',
            equipo: t.equipo || '-',
            pilar: 'LILA FDC',
            actividad: act,
            punto: t.ubicacion || t.ubicacionFuente || '-',
            detalle: t.descripcion || '-',
            frecuencia: '-',
            epp: eppText || '-',
          })
        );
      }

      nl.limpieza.forEach((l, i) =>
        rows.push({
          key: `${t.id}_l_${l.id || i}`,
          codigoTarjeta: t.codigo,
          tipoTarjeta: t.tipo,
          area: t.area || '-',
          equipo: t.equipo || '-',
          pilar: 'Limpieza',
          actividad: l.actividadLimpieza || 'Limpieza sin título',
          punto: l.lugarPunto || '-',
          detalle: [l.procedimiento, l.herramientasNecesarias, l.productosMateriales]
            .filter(Boolean)
            .join(' · '),
          frecuencia: [l.frecuencia, l.tiempoEstimado].filter(Boolean).join(' · ') || '-',
          epp: eppText || '-',
        })
      );

      nl.inspeccion.forEach((ins, i) =>
        rows.push({
          key: `${t.id}_i_${ins.id || i}`,
          codigoTarjeta: t.codigo,
          tipoTarjeta: t.tipo,
          area: t.area || '-',
          equipo: t.equipo || '-',
          pilar: 'Inspección',
          actividad: ins.elementoInspeccionar || 'Inspección sin título',
          punto: ins.puntoInspeccion || '-',
          detalle: [ins.condicionVerificar, ins.metodoInspeccion].filter(Boolean).join(' · '),
          frecuencia: [ins.frecuencia, ins.tiempoEstimado].filter(Boolean).join(' · ') || '-',
          epp: eppText || '-',
        })
      );

      nl.lubricacion.forEach((lub, i) =>
        rows.push({
          key: `${t.id}_lub_${lub.id || i}`,
          codigoTarjeta: t.codigo,
          tipoTarjeta: t.tipo,
          area: t.area || '-',
          equipo: t.equipo || '-',
          pilar: 'Lubricación',
          actividad: lub.equipoComponente || 'Lubricación sin título',
          punto: lub.puntoLubricacion || '-',
          detalle: [lub.tipoLubricante, lub.cantidadRequerida, lub.herramientasNecesarias]
            .filter(Boolean)
            .join(' · '),
          frecuencia: lub.frecuencia || '-',
          epp: eppText || '-',
        })
      );

      nl.ajuste.forEach((aj, i) =>
        rows.push({
          key: `${t.id}_aj_${aj.id || i}`,
          codigoTarjeta: t.codigo,
          tipoTarjeta: t.tipo,
          area: t.area || '-',
          equipo: t.equipo || '-',
          pilar: 'Ajuste',
          actividad: aj.elementoAjuste || 'Ajuste sin título',
          punto: aj.tipoAjuste || '-',
          detalle: [aj.procedimiento, aj.herramientasNecesarias].filter(Boolean).join(' · '),
          frecuencia: aj.frecuenciaRevision || '-',
          epp: eppText || '-',
        })
      );
    });

    return rows;
  }, [db.tarjetas]);

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <div className="bg-slate-50 border border-slate-200 border-t-4 border-t-[#14532D] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14532D] tracking-tight">
            Estándares LILA: Limpieza, Inspección, Lubricación y Ajuste
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Hojas de estándar autónomo por equipo y registro diario de cumplimiento por turno.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="px-4 py-2 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Nuevo Estándar LILA</span>
        </button>
      </div>

      {/* Selector de sub-vista */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('tarjetas')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              subTab === 'tarjetas'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            LILA desde Tarjetas LDA/FDC ({lilaFromCards.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('estandares')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              subTab === 'estandares'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Catálogo de Estándares ({db.estandaresLila.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('checklist')}
            className={`px-4 py-1.5 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'checklist'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5 text-[#14532D]" />
            <span>Ejecución Diaria / Checklist</span>
          </button>
        </div>

        <p className="text-xs text-slate-600 tabular-nums">
          Actividades LILA en tarjetas: <strong>{lilaFromCards.length}</strong> · Estándares:{' '}
          <strong>{checklistStats.totalMin} min</strong>
        </p>
      </div>

      {subTab === 'tarjetas' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-[#14532D]">
              Actividades LILA Integradas en Tarjetas LDA y FDC
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Vista automática sincronizada desde las tarjetas LDA y FDC sin duplicar registros. Para
              editar, abra la tarjeta correspondiente.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tarjeta / Pilar</th>
                  <th className="py-3 px-4">Área y Equipo</th>
                  <th className="py-3 px-4">Actividad y Punto</th>
                  <th className="py-3 px-4">Detalle / Herramientas / EPP</th>
                  <th className="py-3 px-4">Frecuencia / Tiempo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {lilaFromCards.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50">
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <p className="font-mono font-bold text-[#14532D]">{row.codigoTarjeta}</p>
                      <p className="text-xs font-semibold text-[#15803D] mt-0.5">{row.pilar}</p>
                    </td>
                    <td className="py-3 px-4 align-top">
                      <p className="text-xs font-semibold text-slate-800">{row.area}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{row.equipo}</p>
                    </td>
                    <td className="py-3 px-4 align-top max-w-xs">
                      <p className="text-xs font-semibold text-slate-900">{row.actividad}</p>
                      <p className="text-xs text-slate-500 mt-0.5">Punto: {row.punto}</p>
                    </td>
                    <td className="py-3 px-4 align-top max-w-sm text-xs text-slate-700">
                      <p>{row.detalle || '-'}</p>
                      <p className="text-slate-500 mt-0.5">EPP: {row.epp}</p>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap text-xs text-slate-700">
                      {row.frecuencia}
                    </td>
                  </tr>
                ))}
                {lilaFromCards.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                      Aún no hay actividades LILA registradas dentro de tarjetas LDA o FDC.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : subTab === 'estandares' ? (
        <>
          {/* Filtros de estándares */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row gap-3 flex-1">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por código, actividad o equipo..."
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <select
                aria-label="Filtrar por área"
                value={filterArea}
                onChange={(e) => setFilterArea(e.target.value)}
                className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="ALL">Todas las áreas</option>
                {db.areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', ...CATEGORIAS] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                    filterCat === cat
                      ? 'bg-white text-[#14532D] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'ALL' ? 'Todos' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Código / Pilar</th>
                    <th className="py-3 px-4">Área y Equipo</th>
                    <th className="py-3 px-4">Actividad y Criterio</th>
                    <th className="py-3 px-4">Método y EPP</th>
                    <th className="py-3 px-4">Frecuencia</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredStandards.map((item) => {
                    const eq = item.equipoId ? equipoMap.get(item.equipoId) : undefined;
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <p className="font-mono tabular-nums font-bold text-[#14532D]">
                              {item.codigo}
                            </p>
                            {isTestRecordId(item.id) && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-amber-100 text-amber-800 border border-amber-200">
                                Prueba
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-semibold text-[#15803D] mt-0.5">
                            {item.categoria}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <p className="text-xs font-semibold text-slate-800">
                            {item.area || (item.areaId ? areaMap.get(item.areaId) : '') || 'Sin área'}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.equipo || (eq ? `${eq.codigo} - ${eq.nombre}` : 'Sin equipo')}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top max-w-sm">
                          <p className="text-xs font-semibold text-slate-900">{item.actividad}</p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Criterio: {item.criterioEstandar}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top max-w-xs">
                          <p className="text-xs text-slate-700">{item.metodoHerramienta}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">EPP: {item.seguridadEpp}</p>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <p className="text-xs font-semibold text-slate-800">{item.frecuencia}</p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                            {item.tiempoMinutos} min · {item.activo ? 'Activo' : 'Inactivo'}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditForm(item)}
                              aria-label={`Editar ${item.codigo}`}
                              className="px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#14532D] hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTarget({ kind: 'estandar', item });
                              }}
                              aria-label={`Eliminar ${item.codigo}`}
                              className="px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* Sub-vista Checklist de Ejecución Diaria LILA */
        <div className="space-y-5">
          {checklistError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{checklistError}</span>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Fecha de ejecución
              </label>
              <input
                type="date"
                value={checkFecha}
                onChange={(e) => setCheckFecha(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Turno</label>
              <select
                value={checkTurno}
                onChange={(e) => setCheckTurno(e.target.value as TurnoPlanta)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {TURNOS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Ejecutado / Validado por
              </label>
              <input
                type="text"
                value={ejecutor}
                onChange={(e) => setEjecutor(e.target.value)}
                placeholder="Nombre quien ejecuta..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <p className="text-slate-500">Cumplimiento del turno</p>
              <p className="font-bold text-base text-[#15803D] tabular-nums">
                {checklistStats.done} / {checklistStats.total} completados
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {db.estandaresLila
              .filter((e) => e.activo)
              .map((est) => {
                const exec = executionLookup.get(est.id);
                const eq = est.equipoId ? equipoMap.get(est.equipoId) : undefined;
                return (
                  <div
                    key={est.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[#14532D]">{est.codigo}</span>
                        <span className="text-slate-400">·</span>
                        <span className="font-semibold text-[#15803D]">{est.categoria}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">
                          {est.area || (est.areaId ? areaMap.get(est.areaId) : '') || 'Sin área'} /{' '}
                          {est.equipo || eq?.nombre || 'Sin equipo'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono tabular-nums text-slate-500">
                          {est.tiempoMinutos} min
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{est.actividad}</p>
                      <p className="text-xs text-slate-600">
                        Estándar: {est.criterioEstandar} · EPP: {est.seguridadEpp}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleLogCheck(est.id, true)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          exec?.cumplido === true
                            ? 'bg-[#15803D] text-white border-[#15803D]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-emerald-50'
                        }`}
                      >
                        Cumplido
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleLogCheck(est.id, false)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          exec && exec.cumplido === false
                            ? 'bg-red-700 text-white border-red-700'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-red-50'
                        }`}
                      >
                        Desviación
                      </button>
                    </div>
                  </div>
                );
              })}
            {db.estandaresLila.filter((e) => e.activo).length === 0 && (
              <div className="p-8 text-center text-sm text-slate-500">
                No hay estándares LILA activos registrados para evaluar en el checklist.
              </div>
            )}
          </div>

          {/* Historial de Ejecuciones LILA Registradas con Editar y Eliminar */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#14532D]">
                  Historial de Ejecuciones LILA Registradas ({sortedEjecuciones.length})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Administre, edite o elimine ejecuciones registradas por fecha y turno.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Fecha / Turno</th>
                    <th className="py-3 px-4">Estándar LILA</th>
                    <th className="py-3 px-4">Ejecutado por</th>
                    <th className="py-3 px-4">Resultado / Observación</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {sortedEjecuciones.map((ej) => {
                    const est = estandarMap.get(ej.estandarId);
                    return (
                      <tr key={ej.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono tabular-nums text-xs font-bold text-[#14532D]">
                              {ej.fecha}
                            </span>
                            {isTestRecordId(ej.id) && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-amber-100 text-amber-800 border border-amber-200">
                                Prueba
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5">{ej.turno}</p>
                        </td>
                        <td className="py-3 px-4 align-top max-w-xs">
                          <p className="font-mono text-xs font-bold text-[#15803D]">
                            {est?.codigo || ej.estandarId}
                          </p>
                          <p className="text-xs text-slate-800 mt-0.5">
                            {est?.actividad || 'Estándar no disponible'}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top text-xs font-medium text-slate-700 whitespace-nowrap">
                          {ej.ejecutadoPor}
                        </td>
                        <td className="py-3 px-4 align-top max-w-sm">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                              ej.cumplido
                                ? 'bg-emerald-100 text-[#14532D]'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {ej.cumplido ? 'Cumplido' : 'Desviación'}
                          </span>
                          {ej.observacion && (
                            <p className="text-xs text-slate-600 mt-1">{ej.observacion}</p>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditEjecucion(ej)}
                              aria-label={`Editar ejecución ${ej.fecha}`}
                              className="px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#14532D] hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError('');
                                setDeleteTarget({ kind: 'ejecucion', item: ej });
                              }}
                              aria-label={`Eliminar ejecución ${ej.fecha}`}
                              className="px-2.5 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {sortedEjecuciones.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                        Aún no hay ejecuciones LILA registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Formulario Estándar LILA */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">
                  {editingId ? `Editar Estándar ${codigo}` : `Nuevo Estándar ${codigo}`}
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Definición técnica de actividad LILA en equipo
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
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pilar LILA
                  </label>
                  <select
                    value={categoria}
                    onChange={(e) => setCategoria(e.target.value as CategoriaLila)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {CATEGORIAS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Frecuencia
                  </label>
                  <select
                    value={frecuencia}
                    onChange={(e) => setFrecuencia(e.target.value as FrecuenciaLila)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {FRECUENCIAS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Área</label>
                  <input
                    type="text"
                    list="lila-areas-list"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="Escriba o seleccione el área..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <datalist id="lila-areas-list">
                    {db.areas.map((a) => (
                      <option key={a.id} value={a.nombre} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Equipo</label>
                  <input
                    type="text"
                    list="lila-equipos-list"
                    value={equipo}
                    onChange={(e) => setEquipo(e.target.value)}
                    placeholder="Escriba o seleccione el equipo..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  <datalist id="lila-equipos-list">
                    {db.equipos.map((eq) => (
                      <option key={eq.id} value={eq.nombre} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Actividad LILA a realizar
                </label>
                <input
                  type="text"
                  required
                  value={actividad}
                  onChange={(e) => setActividad(e.target.value)}
                  placeholder="Ej.: Limpieza sanitaria de bastidor motriz..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Criterio / Condición estándar esperada
                </label>
                <textarea
                  required
                  rows={2}
                  value={criterioEstandar}
                  onChange={(e) => setCriterioEstandar(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Método y herramienta
                  </label>
                  <input
                    type="text"
                    required
                    value={metodoHerramienta}
                    onChange={(e) => setMetodoHerramienta(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tiempo estimado (min)
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={tiempoMinutos}
                    onChange={(e) => setTiempoMinutos(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Seguridad y EPP obligatorio
                </label>
                <input
                  type="text"
                  value={seguridadEpp}
                  onChange={(e) => setSeguridadEpp(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activo}
                  onChange={(e) => setActivo(e.target.checked)}
                  className="accent-[#14532D] w-4 h-4"
                />
                <span>Estándar activo en checklist diario</span>
              </label>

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
                  <span>{saving ? 'Guardando...' : 'Guardar estándar'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Edición de Ejecución LILA */}
      {editingEj && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => {
            if (!ejSaving) setEditingEj(null);
          }}
        >
          <div
            className="bg-white rounded-xl border border-slate-200 w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-[#14532D] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Editar Ejecución LILA</h3>
                <p className="text-xs text-slate-200 mt-0.5">
                  {estandarMap.get(editingEj.estandarId)?.codigo || editingEj.estandarId} ·{' '}
                  {estandarMap.get(editingEj.estandarId)?.actividad || 'Registro de cumplimiento'}
                </p>
              </div>
              <button
                type="button"
                disabled={ejSaving}
                onClick={() => setEditingEj(null)}
                className="p-1.5 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveEjecucionEdit(e)} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    required
                    value={ejFecha}
                    onChange={(e) => setEjFecha(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Turno</label>
                  <select
                    value={ejTurno}
                    onChange={(e) => setEjTurno(e.target.value as TurnoPlanta)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {TURNOS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ejecutado / Validado por
                </label>
                <input
                  type="text"
                  required
                  value={ejEjecutadoPor}
                  onChange={(e) => setEjEjecutadoPor(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Resultado del chequeo
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEjCumplido(true)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      ejCumplido
                        ? 'bg-[#15803D] text-white border-[#15803D]'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Cumplido
                  </button>
                  <button
                    type="button"
                    onClick={() => setEjCumplido(false)}
                    className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                      !ejCumplido
                        ? 'bg-red-700 text-white border-red-700'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Desviación
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observación
                </label>
                <textarea
                  rows={2}
                  value={ejObservacion}
                  onChange={(e) => setEjObservacion(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              {ejError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ejError}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={ejSaving}
                  onClick={() => setEditingEj(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={ejSaving}
                  className="px-5 py-2 text-xs font-semibold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{ejSaving ? 'Guardando...' : 'Guardar cambios'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.kind === 'estandar'
            ? `Eliminar estándar ${deleteTarget.item.codigo}`
            : 'Eliminar ejecución LILA'
        }
        itemLabel={
          deleteTarget
            ? deleteTarget.kind === 'estandar'
              ? `${deleteTarget.item.codigo} · ${deleteTarget.item.actividad}`
              : `${estandarMap.get(deleteTarget.item.estandarId)?.codigo || 'LILA'} · ${
                  deleteTarget.item.fecha
                } (${deleteTarget.item.turno})`
            : undefined
        }
        message="¿Estás seguro de que deseas eliminar este registro? Esta acción no se puede deshacer."
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
