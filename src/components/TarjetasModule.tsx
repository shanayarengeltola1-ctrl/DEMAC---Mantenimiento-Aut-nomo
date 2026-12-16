import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Printer,
  FileSpreadsheet,
  ShieldAlert,
  Lock,
  Check,
  ClipboardCheck,
} from 'lucide-react';
import {
  DemacDatabase,
  EcrsAnalysis,
  FdcLilaActividadOpcion,
  HerramientaMaterialItem,
  TarjetaDemac,
  TarjetaEppData,
  TarjetaEstado,
  TarjetaLilaData,
  TarjetaSeguridadData,
  TarjetaTipo,
} from '../types/demac';
import { generateId, generateSequentialCode, isTestTarjeta } from '../utils/codeGenerator';
import {
  formatFdcLilaSummaryText,
  getFdcCardLilaDisplayList,
  getFdcCardLilaState,
  getFdcCardLilaSummaryText,
} from '../utils/fuentesContaminacion';
import { exportSingleTarjetaToExcel } from '../utils/exportUtils';
import { PhotoField } from './PhotoField';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import {
  createEmptyEcrs,
  EcrsDetailSection,
  EcrsFormSection,
  getEcrsCardSummary,
  normalizeEcrsAnalysis,
} from './EcrsSection';
import {
  createEmptyTarjetaLila,
  FdcLilaFormSection,
  getLilaShortBadges,
  hasLilaContent,
  normalizeTarjetaLila,
  TarjetaLilaDetailSection,
  TarjetaLilaFormSection,
} from './TarjetaLilaSection';
import {
  createEmptyEpp,
  hasEppContent,
  normalizeEpp,
  TarjetaEppDetailSection,
  TarjetaEppFormSection,
  TarjetaHerramientasDetailSection,
  TarjetaHerramientasFormSection,
} from './TarjetaEppHerramientasSection';

interface TarjetasModuleProps {
  mode: 'LDA' | 'FDC' | 'ALL';
  db: DemacDatabase;
  testMode?: boolean;
  preOpenCreateTipo?: TarjetaTipo | null;
  onClearPreOpen: () => void;
  onSaveTarjeta: (
    tarjeta: TarjetaDemac
  ) => Promise<{ ok: boolean; error?: string; isRlsError?: boolean }> | void;
  onDeleteTarjeta: (
    id: string,
    options?: { legacyConfirmed?: boolean }
  ) => Promise<{ ok: boolean; error?: string; isRlsError?: boolean }> | void;
  onOpenRlsHelp?: () => void;
}

const ESTADOS: TarjetaEstado[] = ['Pendiente', 'En proceso', 'Solucionado'];

const FORM_SECTIONS = [
  { id: 'sec-identificacion', label: '01. Identificación' },
  { id: 'sec-lila', label: '02. LILA' },
  { id: 'sec-epp', label: '03. EPP' },
  { id: 'sec-herramientas', label: '04. Herramientas' },
  { id: 'sec-ecrs', label: '05. ECRS' },
  { id: 'sec-seguridad', label: '06. Seguridad' },
  { id: 'sec-seguimiento', label: '07. Seguimiento' },
];

function createEmptySeguridad(): TarjetaSeguridadData {
  return {
    bloqueoLoto: false,
    equipoDetenido: false,
    medidasSeguridad: '',
  };
}

export const TarjetasModule: React.FC<TarjetasModuleProps> = ({
  mode,
  db,
  testMode = false,
  preOpenCreateTipo,
  onClearPreOpen,
  onSaveTarjeta,
  onDeleteTarjeta,
  onOpenRlsHelp,
}) => {
  const [search, setSearch] = useState('');
  const [filterTipo, setFilterTipo] = useState<'ALL' | TarjetaTipo>('ALL');
  const [filterEstado, setFilterEstado] = useState<'ALL' | TarjetaEstado>('ALL');
  const [filterArea, setFilterArea] = useState<string>('ALL');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [formErrorIsRls, setFormErrorIsRls] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detailCard, setDetailCard] = useState<TarjetaDemac | null>(null);
  const [deleteConfirmCard, setDeleteConfirmCard] = useState<TarjetaDemac | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleteErrorIsRls, setDeleteErrorIsRls] = useState(false);
  const [markAsTest, setMarkAsTest] = useState(testMode);

  // 01. Identificación de la tarjeta
  const [tipo, setTipo] = useState<TarjetaTipo>(mode === 'FDC' ? 'FDC' : 'LDA');
  const [codigo, setCodigo] = useState('');
  const [fecha, setFecha] = useState(() => new Date().toISOString().slice(0, 10));
  const [area, setArea] = useState('');
  const [linea, setLinea] = useState('');
  const [equipo, setEquipo] = useState('');
  const [ubicacion, setUbicacion] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [fotoAntes, setFotoAntes] = useState<string | undefined>(undefined);

  // 02. Actividades LILA (LDA y FDC)
  const [lila, setLila] = useState<TarjetaLilaData>(() => createEmptyTarjetaLila());
  const [fdcLilaActividades, setFdcLilaActividades] = useState<FdcLilaActividadOpcion[]>([]);
  const [fdcLilaOtra, setFdcLilaOtra] = useState('');

  // 03. EPP requerido
  const [epp, setEpp] = useState<TarjetaEppData>(() => createEmptyEpp());

  // 04. Herramientas y materiales
  const [herramientasMateriales, setHerramientasMateriales] = useState<HerramientaMaterialItem[]>(
    []
  );

  // 05. Análisis ECRS
  const [ecrs, setEcrs] = useState<EcrsAnalysis>(() => createEmptyEcrs());

  // 06. Seguridad operativa
  const [seguridad, setSeguridad] = useState<TarjetaSeguridadData>(() => createEmptySeguridad());

  // 07. Seguimiento de la tarjeta
  const [responsable, setResponsable] = useState('');
  const [fechaCompromiso, setFechaCompromiso] = useState('');
  const [estado, setEstado] = useState<TarjetaEstado>('Pendiente');
  const [fechaCierre, setFechaCierre] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [fotoDespues, setFotoDespues] = useState<string | undefined>(undefined);

  const areaSuggestions = useMemo(() => {
    const set = new Set<string>();
    db.areas.forEach((a) => {
      if (a.nombre.trim()) set.add(a.nombre.trim());
    });
    db.tarjetas.forEach((t) => {
      if (t.area?.trim()) set.add(t.area.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.areas, db.tarjetas]);

  const lineaSuggestions = useMemo(() => {
    const set = new Set<string>();
    db.equipos.forEach((e) => {
      if (e.linea?.trim()) set.add(e.linea.trim());
    });
    db.tarjetas.forEach((t) => {
      if (t.linea?.trim()) set.add(t.linea.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.equipos, db.tarjetas]);

  const equipoSuggestions = useMemo(() => {
    const set = new Set<string>();
    db.equipos.forEach((e) => {
      if (e.nombre.trim()) set.add(e.nombre.trim());
    });
    db.tarjetas.forEach((t) => {
      if (t.equipo?.trim()) set.add(t.equipo.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [db.equipos, db.tarjetas]);

  const openNewForm = React.useCallback(
    (forcedTipo: TarjetaTipo) => {
      const nextCode = generateSequentialCode(
        forcedTipo,
        db.tarjetas.filter((t) => t.tipo === forcedTipo).map((t) => t.codigo)
      );
      const today = new Date().toISOString().slice(0, 10);

      setEditingId(null);
      setFormError('');
      setFormErrorIsRls(false);
      setTipo(forcedTipo);
      setCodigo(nextCode);
      setFecha(today);
      setArea('');
      setLinea('');
      setEquipo('');
      setUbicacion('');
      setDescripcion('');
      setFotoAntes(undefined);
      setLila(createEmptyTarjetaLila());
      setFdcLilaActividades([]);
      setFdcLilaOtra('');
      setEpp(createEmptyEpp());
      setHerramientasMateriales([]);
      setEcrs(createEmptyEcrs());
      setSeguridad(createEmptySeguridad());
      setResponsable('');
      setFechaCompromiso('');
      setEstado('Pendiente');
      setFechaCierre('');
      setObservaciones('');
      setFotoDespues(undefined);
      setMarkAsTest(testMode);
      setFormOpen(true);
    },
    [db.tarjetas, testMode]
  );

  React.useEffect(() => {
    if (preOpenCreateTipo) {
      openNewForm(preOpenCreateTipo);
      onClearPreOpen();
    }
  }, [preOpenCreateTipo, openNewForm, onClearPreOpen]);

  const openEditForm = (card: TarjetaDemac) => {
    setEditingId(card.id);
    setFormError('');
    setFormErrorIsRls(false);
    setTipo(card.tipo);
    setCodigo(card.codigo);
    setFecha(card.fecha);
    setArea(card.area || '');
    setLinea(card.linea || '');
    setEquipo(card.equipo || '');
    setUbicacion(
      card.ubicacion ||
        (card.tipo === 'FDC' ? card.ubicacionFuente || '' : card.lugarDificilAcceso || '')
    );
    setDescripcion(card.descripcion || '');
    setFotoAntes(card.fotoAntes);
    setLila(normalizeTarjetaLila(card.lila));
    const parsedFdcLila = getFdcCardLilaState(card);
    setFdcLilaActividades(parsedFdcLila.actividades);
    setFdcLilaOtra(parsedFdcLila.otraActividad);
    setEpp(normalizeEpp(card.epp));
    setHerramientasMateriales(
      Array.isArray(card.herramientasMateriales) ? card.herramientasMateriales : []
    );
    setEcrs(normalizeEcrsAnalysis(card.ecrs));
    setSeguridad({
      bloqueoLoto: Boolean(card.seguridad?.bloqueoLoto),
      equipoDetenido: Boolean(card.seguridad?.equipoDetenido),
      medidasSeguridad: card.seguridad?.medidasSeguridad || '',
    });
    setResponsable(card.responsable || '');
    setFechaCompromiso(card.fechaCompromiso || '');
    setEstado(card.estado);
    setFechaCierre(card.fechaCierre || '');
    setObservaciones(card.observaciones || '');
    setFotoDespues(card.fotoDespues);
    setMarkAsTest(isTestTarjeta(card));
    setFormOpen(true);
  };

  const handleTipoSwitchInNewForm = (nextTipo: TarjetaTipo) => {
    setTipo(nextTipo);
    if (!editingId) {
      setCodigo(
        generateSequentialCode(
          nextTipo,
          db.tarjetas.filter((t) => t.tipo === nextTipo).map((t) => t.codigo)
        )
      );
    }
  };

  const scrollToFormSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError('');
    setFormErrorIsRls(false);

    const cleanCodigo = codigo.trim();
    const cleanFecha = fecha.trim();
    const cleanDescripcion = descripcion.trim();

    if (!cleanCodigo) {
      setFormError('El código de tarjeta es obligatorio.');
      return;
    }
    if (!cleanFecha) {
      setFormError('La fecha de registro es obligatoria.');
      return;
    }
    if (!cleanDescripcion) {
      setFormError('La descripción del problema es obligatoria.');
      return;
    }
    if (tipo === 'FDC' && fdcLilaActividades.includes('Otro') && !fdcLilaOtra.trim()) {
      setFormError('Debe especificar la actividad LILA realizada al seleccionar «Otro».');
      return;
    }

    const duplicate = db.tarjetas.some(
      (t) => t.id !== editingId && t.codigo.trim().toLowerCase() === cleanCodigo.toLowerCase()
    );
    if (duplicate) {
      setFormError(`Ya existe una tarjeta registrada con el código ${cleanCodigo}.`);
      return;
    }

    const matchedArea = db.areas.find(
      (a) => a.nombre.trim().toLowerCase() === area.trim().toLowerCase()
    );
    const matchedEquipo = db.equipos.find(
      (eq) => eq.nombre.trim().toLowerCase() === equipo.trim().toLowerCase()
    );

    const cleanUbicacion = ubicacion.trim();
    const cleanTools = herramientasMateriales.filter(
      (hm) =>
        hm.nombre.trim() || hm.tipo.trim() || hm.cantidad.trim() || hm.observaciones.trim()
    );
    const ecrsSummary = getEcrsCardSummary(ecrs);
    const hasSeguridad =
      seguridad.bloqueoLoto ||
      seguridad.equipoDetenido ||
      Boolean(seguridad.medidasSeguridad.trim());

    const resolvedFechaCierre =
      fechaCierre.trim() ||
      (estado === 'Solucionado' ? new Date().toISOString().slice(0, 10) : '');

    const nextLila: TarjetaLilaData =
      tipo === 'FDC'
        ? {
            ...lila,
            fdcActividades: fdcLilaActividades.length > 0 ? fdcLilaActividades : undefined,
            fdcOtraActividad:
              fdcLilaActividades.includes('Otro') && fdcLilaOtra.trim()
                ? fdcLilaOtra.trim()
                : undefined,
          }
        : {
            ...lila,
            fdcActividades: undefined,
            fdcOtraActividad: undefined,
          };

    const existingCard = editingId ? db.tarjetas.find((t) => t.id === editingId) : undefined;
    const resolvedEsPrueba = existingCard ? isTestTarjeta(existingCard) : markAsTest;

    const record: TarjetaDemac = {
      id: editingId || generateId(tipo.toLowerCase(), resolvedEsPrueba),
      codigo: cleanCodigo,
      tipo,
      fecha: cleanFecha,
      area: area.trim(),
      linea: linea.trim(),
      equipo: equipo.trim(),
      ubicacion: cleanUbicacion,
      areaId: matchedArea?.id,
      equipoId: matchedEquipo?.id,
      lugarDificilAcceso: tipo === 'LDA' ? cleanUbicacion : undefined,
      ubicacionFuente: tipo === 'FDC' ? cleanUbicacion : undefined,
      tipoContaminacion:
        tipo === 'FDC'
          ? formatFdcLilaSummaryText(fdcLilaActividades, fdcLilaOtra) || undefined
          : undefined,
      descripcion: cleanDescripcion,
      fotoAntes,
      fotoDespues,
      lila: hasLilaContent(nextLila) ? nextLila : undefined,
      epp: hasEppContent(epp) ? epp : undefined,
      herramientasMateriales: cleanTools.length > 0 ? cleanTools : undefined,
      ecrs: ecrsSummary.hasEcrs ? ecrs : undefined,
      seguridad: hasSeguridad
        ? {
            bloqueoLoto: seguridad.bloqueoLoto,
            equipoDetenido: seguridad.equipoDetenido,
            medidasSeguridad: seguridad.medidasSeguridad.trim(),
          }
        : undefined,
      responsable: responsable.trim(),
      fechaCompromiso: fechaCompromiso.trim() || undefined,
      estado,
      fechaCierre: resolvedFechaCierre || undefined,
      observaciones: observaciones.trim(),
      esPrueba: resolvedEsPrueba,
      actualizadoEn: new Date().toISOString(),
    };

    setSaving(true);
    try {
      const result = await onSaveTarjeta(record);
      if (result && !result.ok) {
        setFormError(result.error || 'No se pudo guardar la tarjeta en Supabase.');
        setFormErrorIsRls(
          Boolean(result.isRlsError || (result.error || '').toLowerCase().includes('rls'))
        );
        return;
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceStatus = async (card: TarjetaDemac) => {
    const nextEstado: TarjetaEstado =
      card.estado === 'Pendiente'
        ? 'En proceso'
        : card.estado === 'En proceso'
          ? 'Solucionado'
          : 'Pendiente';
    await onSaveTarjeta({
      ...card,
      estado: nextEstado,
      fechaCierre:
        nextEstado === 'Solucionado'
          ? card.fechaCierre || new Date().toISOString().slice(0, 10)
          : undefined,
      actualizadoEn: new Date().toISOString(),
    });
  };

  const handlePrintFicha = () => {
    document.body.classList.add('printing-tarjeta');
    const cleanup = () => {
      document.body.classList.remove('printing-tarjeta');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  };

  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.tarjetas
      .filter((t) => {
        if (mode === 'LDA' && t.tipo !== 'LDA') return false;
        if (mode === 'FDC' && t.tipo !== 'FDC') return false;
        if (mode === 'ALL' && filterTipo !== 'ALL' && t.tipo !== filterTipo) return false;
        if (filterEstado !== 'ALL' && t.estado !== filterEstado) return false;
        if (filterArea !== 'ALL' && (t.area || '').trim() !== filterArea) return false;
        if (!q) return true;
        return (
          t.id.toLowerCase().includes(q) ||
          t.codigo.toLowerCase().includes(q) ||
          t.descripcion.toLowerCase().includes(q) ||
          (t.area || '').toLowerCase().includes(q) ||
          (t.linea || '').toLowerCase().includes(q) ||
          (t.equipo || '').toLowerCase().includes(q) ||
          (t.ubicacion || '').toLowerCase().includes(q) ||
          getFdcCardLilaSummaryText(t).toLowerCase().includes(q) ||
          (t.responsable || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo));
  }, [db.tarjetas, mode, filterTipo, filterEstado, filterArea, search]);

  const titleInfo = useMemo(() => {
    if (mode === 'LDA') {
      return {
        title: 'Tarjetas LDA (Lugares de Difícil Acceso)',
        subtitle:
          'Ficha técnica industrial por tarjeta: identificación, LILA, EPP, herramientas, análisis ECRS, seguridad y seguimiento.',
      };
    }
    if (mode === 'FDC') {
      return {
        title: 'Tarjetas FDC (Fuentes de Contaminación)',
        subtitle:
          'Ficha técnica industrial por tarjeta: identificación, LILA, EPP, herramientas, análisis ECRS, seguridad y seguimiento.',
      };
    }
    return {
      title: 'Registro General de Tarjetas',
      subtitle:
        'Listado consolidado de todas las tarjetas LDA y FDC con su LILA, EPP, herramientas, ECRS, seguridad y estado de seguimiento.',
    };
  }, [mode]);

  return (
    <div className="space-y-5">
      {/* Encabezado corporativo del módulo */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden no-print">
        <div
          className={`h-1 w-full ${
            mode === 'LDA' ? 'bg-[#15803D]' : 'bg-[#14532D]'
          }`}
        />
        <div className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-[#14532D] tracking-tight">{titleInfo.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{titleInfo.subtitle}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            {mode === 'ALL' ? (
              <>
                <button
                  type="button"
                  onClick={() => openNewForm('LDA')}
                  className="px-4 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar tarjeta LDA</span>
                </button>
                <button
                  type="button"
                  onClick={() => openNewForm('FDC')}
                  className="px-4 py-2.5 bg-[#14532D] hover:bg-[#0F3D22] text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Agregar tarjeta FDC</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => openNewForm(mode)}
                className={`px-4 py-2.5 text-white text-xs font-bold rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  mode === 'LDA'
                    ? 'bg-[#15803D] hover:bg-[#166534]'
                    : 'bg-[#14532D] hover:bg-[#0F3D22]'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Agregar tarjeta {mode}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Buscador y filtros */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3 no-print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className={mode === 'ALL' ? 'md:col-span-6 relative' : 'md:col-span-8 relative'}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, descripción, área, línea o equipo..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              aria-label="Filtrar por área"
              value={filterArea}
              onChange={(e) => setFilterArea(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
            >
              <option value="ALL">Todas las áreas</option>
              {areaSuggestions.map((areaName) => (
                <option key={areaName} value={areaName}>
                  {areaName}
                </option>
              ))}
            </select>
          </div>

          {mode === 'ALL' && (
            <div className="md:col-span-2">
              <select
                aria-label="Filtrar por tipo de tarjeta"
                value={filterTipo}
                onChange={(e) => setFilterTipo(e.target.value as 'ALL' | TarjetaTipo)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
              >
                <option value="ALL">LDA y FDC</option>
                <option value="LDA">Solo LDA</option>
                <option value="FDC">Solo FDC</option>
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(['ALL', ...ESTADOS] as const).map((est) => (
              <button
                key={est}
                type="button"
                onClick={() => setFilterEstado(est)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  filterEstado === est
                    ? 'bg-[#14532D] text-white'
                    : 'text-slate-700 hover:text-[#14532D]'
                }`}
              >
                {est === 'ALL' ? 'Todos los estados' : est}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-600 tabular-nums">
            Mostrando <strong className="text-[#14532D]">{filteredCards.length}</strong> tarjetas
          </p>
        </div>
      </div>

      {/* Listado de tarjetas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden no-print">
        {/* Vista móvil en tarjetas (sin scroll horizontal ocultando botones) */}
        <div className="md:hidden divide-y divide-slate-200">
          {filteredCards.map((card) => {
            const lilaBadges = getLilaShortBadges(card.lila);
            const fdcLilaItems = getFdcCardLilaDisplayList(card);
            const resolvedUb =
              card.ubicacion ||
              (card.tipo === 'FDC' ? card.ubicacionFuente : card.lugarDificilAcceso);
            const esTarjetaPrueba = isTestTarjeta(card);

            return (
              <div key={card.id} className="p-4 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div>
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
                      {esTarjetaPrueba && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-amber-100 text-amber-800 border border-amber-200">
                          Prueba
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{card.fecha}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAdvanceStatus(card)}
                    className={`text-xs font-bold underline decoration-dotted underline-offset-4 cursor-pointer shrink-0 ${
                      card.estado === 'Solucionado'
                        ? 'text-[#15803D]'
                        : card.estado === 'En proceso'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {card.estado}
                  </button>
                </div>

                <div className="text-xs text-slate-700">
                  <p className="font-semibold text-slate-800">
                    {card.area || 'Área pendiente'}
                    {card.linea ? ` · ${card.linea}` : ''} · {card.equipo || 'Equipo pendiente'}
                  </p>
                  <p className="text-slate-900 mt-1 line-clamp-2">{card.descripcion}</p>
                  {card.tipo === 'FDC' && fdcLilaItems.length > 0 && (
                    <p className="text-[11px] font-semibold text-[#14532D] mt-1">
                      Actividades LILA: {fdcLilaItems.join(' · ')}
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">
                    {resolvedUb ? `Ubic.: ${resolvedUb} · ` : ''}
                    Resp.: {card.responsable || 'Sin asignar'}
                    {card.tipo !== 'FDC' && lilaBadges.length > 0
                      ? ` · LILA: ${lilaBadges.join('·')}`
                      : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDetailCard(card)}
                    className="px-3 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(card)}
                    className="px-3 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#14532D] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError('');
                      setDeleteErrorIsRls(false);
                      setDeleteConfirmCard(card);
                    }}
                    title={esTarjetaPrueba ? 'Eliminar tarjeta de prueba' : 'Eliminar tarjeta'}
                    aria-label={`Eliminar tarjeta ${card.codigo}`}
                    className="px-3 py-1.5 rounded-md border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </div>
            );
          })}

          {filteredCards.length === 0 && (
            <div className="py-12 px-4 text-center">
              <p className="text-sm font-medium text-slate-700">
                {db.tarjetas.some((t) => mode === 'ALL' || t.tipo === mode)
                  ? 'No se encontraron tarjetas con los filtros aplicados.'
                  : `Aún no hay tarjetas ${mode === 'ALL' ? '' : mode} registradas.`}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Presione{' '}
                <strong>
                  {mode === 'FDC' ? '"Agregar tarjeta FDC"' : '"Agregar tarjeta LDA"'}
                </strong>{' '}
                para abrir la ficha técnica industrial.
              </p>
            </div>
          )}
        </div>

        {/* Vista escritorio en tabla */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b border-slate-200 text-xs font-bold text-[#14532D]">
                <th className="py-3 px-4">Código</th>
                <th className="py-3 px-4">Fecha</th>
                <th className="py-3 px-4">Área / Línea / Equipo</th>
                <th className="py-3 px-4">Problema y Ubicación</th>
                <th className="py-3 px-4">LILA · EPP · ECRS</th>
                <th className="py-3 px-4">Estado Tarjeta</th>
                <th className="py-3 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredCards.map((card) => {
                const lilaBadges = getLilaShortBadges(card.lila);
                const fdcLilaItems = getFdcCardLilaDisplayList(card);
                const eppCount = card.epp?.seleccionados?.length || 0;
                const ecrsSum = getEcrsCardSummary(card.ecrs);
                const resolvedUb =
                  card.ubicacion ||
                  (card.tipo === 'FDC' ? card.ubicacionFuente : card.lugarDificilAcceso);

                return (
                  <tr key={card.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <p className="font-mono tabular-nums font-bold text-[#14532D] flex items-center gap-1.5">
                        <span
                          className={`inline-block w-2 h-2 rounded-full ${
                            card.tipo === 'LDA' ? 'bg-[#14532D]' : 'bg-[#22C55E]'
                          }`}
                        />
                        {card.codigo}
                      </p>
                      <div className="flex items-center gap-1.5 mt-0.5 pl-3.5">
                        <span className="text-[11px] font-semibold text-slate-500">
                          {card.tipo}
                        </span>
                        {isTestTarjeta(card) && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide rounded bg-amber-100 text-amber-800 border border-amber-200">
                            Prueba
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap font-mono tabular-nums text-xs text-slate-700">
                      {card.fecha}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <p className="text-xs font-semibold text-slate-800">
                        {card.area || (
                          <span className="text-slate-400 font-normal">Área pendiente</span>
                        )}
                        {card.linea ? ` · ${card.linea}` : ''}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {card.equipo || <span className="text-slate-400">Equipo pendiente</span>}
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top max-w-md">
                      <p className="text-xs text-slate-900 line-clamp-2">{card.descripcion}</p>
                      {card.tipo === 'FDC' && fdcLilaItems.length > 0 && (
                        <p className="text-[11px] font-semibold text-[#14532D] mt-1">
                          Actividades LILA: {fdcLilaItems.join(' · ')}
                        </p>
                      )}
                      <p className="text-[11px] text-slate-500 mt-1">
                        {resolvedUb ? `Ubic.: ${resolvedUb} · ` : ''}
                        Resp.: {card.responsable || 'Sin asignar'}
                        {card.fotoAntes ? ' · Con foto' : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap text-xs">
                      <div className="space-y-0.5">
                        <p className="text-slate-700">
                          <span className="text-slate-500">LILA:</span>{' '}
                          <strong className="text-[#14532D]">
                            {card.tipo === 'FDC'
                              ? fdcLilaItems.length > 0
                                ? `${fdcLilaItems.length} sel.`
                                : lilaBadges.length > 0
                                  ? lilaBadges.join('·')
                                  : '-'
                              : lilaBadges.length > 0
                                ? lilaBadges.join('·')
                                : '-'}
                          </strong>
                          <span className="text-slate-400 mx-1.5">|</span>
                          <span className="text-slate-500">EPP:</span>{' '}
                          <strong>{eppCount > 0 ? eppCount : '-'}</strong>
                        </p>
                        <p className="text-slate-700">
                          <span className="text-slate-500">ECRS:</span>{' '}
                          {ecrsSum.hasEcrs ? (
                            <>
                              <strong className="font-mono text-[#14532D]">
                                {ecrsSum.seleccionadas.join('·') || 'Sí'}
                              </strong>
                              {ecrsSum.primaryEstado && (
                                <span
                                  className={`ml-1 font-semibold ${
                                    ecrsSum.primaryEstado === 'Implementada'
                                      ? 'text-[#15803D]'
                                      : 'text-amber-700'
                                  }`}
                                >
                                  ({ecrsSum.primaryEstado})
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">Sin ECRS</span>
                          )}
                        </p>
                      </div>
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleAdvanceStatus(card)}
                        title="Clic para cambiar estado de tarjeta"
                        className={`text-xs font-bold underline decoration-dotted underline-offset-4 cursor-pointer ${
                          card.estado === 'Solucionado'
                            ? 'text-[#15803D]'
                            : card.estado === 'En proceso'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }`}
                      >
                        {card.estado}
                      </button>
                    </td>
                    <td className="py-3 px-4 align-top text-right whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailCard(card)}
                          title="Ver ficha técnica completa"
                          aria-label={`Ver ficha ${card.codigo}`}
                          className="px-2.5 py-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:text-[#14532D] hover:border-[#14532D]/40 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(card)}
                          title="Editar tarjeta"
                          aria-label={`Editar tarjeta ${card.codigo}`}
                          className="px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 text-xs font-semibold text-[#14532D] hover:bg-emerald-100 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError('');
                            setDeleteErrorIsRls(false);
                            setDeleteConfirmCard(card);
                          }}
                          title={
                            isTestTarjeta(card)
                              ? 'Eliminar tarjeta de prueba'
                              : 'Eliminar tarjeta (requiere confirmación)'
                          }
                          aria-label={`Eliminar tarjeta ${card.codigo}`}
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

              {filteredCards.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      {db.tarjetas.some((t) => mode === 'ALL' || t.tipo === mode)
                        ? 'No se encontraron tarjetas con los filtros aplicados.'
                        : `Aún no hay tarjetas ${mode === 'ALL' ? '' : mode} registradas.`}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Presione{' '}
                      <strong>
                        {mode === 'FDC' ? '"Agregar tarjeta FDC"' : '"Agregar tarjeta LDA"'}
                      </strong>{' '}
                      para abrir la ficha técnica industrial.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Datalists compartidos */}
      <datalist id="demac-areas-list">
        {areaSuggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="demac-lineas-list">
        {lineaSuggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="demac-equipos-list">
        {equipoSuggestions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="demac-tipos-fdc">
        <option value="Grasa / Aceite" />
        <option value="Polvo / Harina" />
        <option value="Producto / Residuo" />
        <option value="Agua / Humedad" />
        <option value="Vapor / Condensación" />
        <option value="Otro" />
      </datalist>

      {/* Modal Ficha Técnica Industrial (Crear / Editar) */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4 no-print"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="bg-white rounded-xl border border-slate-300 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Franja roja corporativa */}
            <div className="h-1.5 w-full bg-[#22C55E] shrink-0" />

            {/* Cabecera fija del modal */}
            <div className="px-5 sm:px-6 py-4 bg-[#14532D] text-white flex items-center justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="hidden sm:flex bg-white rounded-md px-2.5 py-1.5 border border-slate-200 shrink-0">
                  <img
                    src="/assets/aistudio/image_fe48648e.png"
                    alt="Ariztía"
                    className="h-6 w-auto object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-200">
                    FICHA TÉCNICA INDUSTRIAL · MANTENIMIENTO AUTÓNOMO
                  </p>
                  <h3 className="text-base font-bold truncate">
                    {editingId
                      ? `Editar ficha técnica ${codigo}`
                      : `Nueva tarjeta ${tipo} – Expediente Técnico`}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Cerrar formulario"
                className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navegación rápida entre las 7 secciones */}
            <div className="px-5 sm:px-6 py-2.5 bg-slate-100 border-b border-slate-300 flex flex-wrap items-center gap-1.5 shrink-0">
              {FORM_SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => scrollToFormSection(sec.id)}
                  className="px-2.5 py-1.5 text-xs font-bold text-[#14532D] bg-white border border-slate-300 hover:border-[#15803D] hover:text-[#15803D] rounded-md cursor-pointer"
                >
                  {sec.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} noValidate className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-300 text-xs text-red-700 font-semibold flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="flex items-start sm:items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                    <span>{formError}</span>
                  </div>
                  {(formErrorIsRls || formError.toLowerCase().includes('rls')) && onOpenRlsHelp && (
                    <button
                      type="button"
                      onClick={onOpenRlsHelp}
                      className="px-2.5 py-1 rounded bg-red-100 hover:bg-red-200 border border-red-300 text-red-900 font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                    >
                      Ver solución SQL (RLS)
                    </button>
                  )}
                </div>
              )}

              {/* 01. IDENTIFICACIÓN */}
              <section
                id="sec-identificacion"
                className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-white shrink-0" />
                  <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
                    01 · IDENTIFICACIÓN DE LA TARJETA
                  </h4>
                </div>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Código automático *
                      </label>
                      <input
                        type="text"
                        required
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                        placeholder={tipo === 'LDA' ? 'LDA-001' : 'FDC-001'}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-mono font-bold text-[#14532D] focus:border-[#14532D] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Tipo de tarjeta
                      </label>
                      {editingId ? (
                        <input
                          type="text"
                          readOnly
                          value={
                            tipo === 'LDA'
                              ? 'LDA (Lugar de Difícil Acceso)'
                              : 'FDC (Fuente de Contaminación)'
                          }
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-100 text-slate-700 font-semibold"
                        />
                      ) : (
                        <select
                          value={tipo}
                          onChange={(e) => handleTipoSwitchInNewForm(e.target.value as TarjetaTipo)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                        >
                          <option value="LDA">LDA (Lugar de Difícil Acceso)</option>
                          <option value="FDC">FDC (Fuente de Contaminación)</option>
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Fecha *
                      </label>
                      <input
                        type="date"
                        required
                        value={fecha}
                        onChange={(e) => setFecha(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                  </div>

                  {!editingId ? (
                    <div className="px-3.5 py-2.5 rounded-lg border border-amber-200 bg-amber-50/70 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={markAsTest}
                          onChange={(e) => setMarkAsTest(e.target.checked)}
                          className="accent-amber-600 w-4 h-4 rounded shrink-0"
                        />
                        <span className="font-semibold text-amber-950">
                          Marcar como registro de prueba
                        </span>
                      </label>
                      <span className="text-[11px] text-amber-900">
                        Identifica este registro como prueba para distinguirlo de las tarjetas reales de planta.
                      </span>
                    </div>
                  ) : (
                    markAsTest && (
                      <div className="px-3.5 py-2 rounded-lg border border-amber-200 bg-amber-50/70 text-xs font-semibold text-amber-950">
                        Registro identificado como prueba (es_prueba = true).
                      </div>
                    )
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Área
                      </label>
                      <input
                        type="text"
                        list="demac-areas-list"
                        value={area}
                        onChange={(e) => setArea(e.target.value)}
                        placeholder="Escriba o seleccione..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Línea
                      </label>
                      <input
                        type="text"
                        list="demac-lineas-list"
                        value={linea}
                        onChange={(e) => setLinea(e.target.value)}
                        placeholder="Ej.: Línea 1..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Equipo
                      </label>
                      <input
                        type="text"
                        list="demac-equipos-list"
                        value={equipo}
                        onChange={(e) => setEquipo(e.target.value)}
                        placeholder="Escriba o seleccione..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Ubicación
                      </label>
                      <input
                        type="text"
                        value={ubicacion}
                        onChange={(e) => setUbicacion(e.target.value)}
                        placeholder={
                          tipo === 'LDA'
                            ? 'Lugar de difícil acceso...'
                            : 'Ubicación de la fuente...'
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Descripción del problema *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={descripcion}
                      onChange={(e) => setDescripcion(e.target.value)}
                      placeholder={
                        tipo === 'LDA'
                          ? 'Describa el lugar de difícil acceso o dificultad identificada...'
                          : 'Describa la fuente de contaminación detectada...'
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>

                  <div className="max-w-md">
                    <PhotoField
                      label="Fotografía de la tarjeta o del hallazgo (opcional)"
                      value={fotoAntes}
                      folder="tarjetas-antes"
                      fileNamePrefix={`${codigo}_inicial`}
                      onChange={setFotoAntes}
                    />
                  </div>
                </div>
              </section>

              {/* 02. ACTIVIDADES LILA */}
              {tipo === 'FDC' ? (
                <FdcLilaFormSection
                  actividades={fdcLilaActividades}
                  otraActividad={fdcLilaOtra}
                  onChange={(nextAct, nextOtra) => {
                    setFdcLilaActividades(nextAct);
                    setFdcLilaOtra(nextOtra);
                  }}
                />
              ) : (
                <TarjetaLilaFormSection value={lila} onChange={setLila} />
              )}

              {/* 03. EPP REQUERIDO */}
              <TarjetaEppFormSection value={epp} onChange={setEpp} />

              {/* 04. HERRAMIENTAS Y MATERIALES */}
              <TarjetaHerramientasFormSection
                items={herramientasMateriales}
                onChange={setHerramientasMateriales}
              />

              {/* 05. ANÁLISIS ECRS */}
              <EcrsFormSection codigoTarjeta={codigo} value={ecrs} onChange={setEcrs} />

              {/* 06. SEGURIDAD OPERATIVA */}
              <section id="sec-seguridad" className="pt-4 border-t border-slate-300 space-y-4">
                <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
                    <Lock className="w-4 h-4 text-white shrink-0" />
                    <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
                      06 · SEGURIDAD OPERATIVA
                    </h4>
                  </div>
                  <div className="p-4 space-y-3.5">
                    <p className="text-xs text-slate-600">
                      Condiciones de control y bloqueo de seguridad requeridas antes de intervenir el
                      equipo (opcional).
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSeguridad((prev) => ({
                            ...prev,
                            bloqueoLoto: !prev.bloqueoLoto,
                          }))
                        }
                        className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 text-left cursor-pointer ${
                          seguridad.bloqueoLoto
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-slate-800 border-slate-300 hover:border-[#14532D]'
                        }`}
                      >
                        <span>Requiere Bloqueo y Etiquetado (LOTO)</span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            seguridad.bloqueoLoto
                              ? 'bg-[#22C55E] border-[#22C55E] text-[#0F3D22]'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {seguridad.bloqueoLoto && <Check className="w-3 h-3" />}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setSeguridad((prev) => ({
                            ...prev,
                            equipoDetenido: !prev.equipoDetenido,
                          }))
                        }
                        className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 text-left cursor-pointer ${
                          seguridad.equipoDetenido
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-slate-800 border-slate-300 hover:border-[#14532D]'
                        }`}
                      >
                        <span>Requiere Equipo Totalmente Detenido</span>
                        <span
                          className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                            seguridad.equipoDetenido
                              ? 'bg-[#22C55E] border-[#22C55E] text-[#0F3D22]'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {seguridad.equipoDetenido && <Check className="w-3 h-3" />}
                        </span>
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Medidas y precauciones de seguridad adicionales
                      </label>
                      <textarea
                        rows={2}
                        value={seguridad.medidasSeguridad}
                        onChange={(e) =>
                          setSeguridad((prev) => ({
                            ...prev,
                            medidasSeguridad: e.target.value,
                          }))
                        }
                        placeholder="Ej.: Verificar energía cero, uso de arnés sobre 1,8 m, señalizar área..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* 07. SEGUIMIENTO DE LA TARJETA */}
              <section id="sec-seguimiento" className="pt-4 border-t border-slate-300 space-y-4">
                <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4 text-white shrink-0" />
                    <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
                      07 · SEGUIMIENTO DE LA TARJETA
                    </h4>
                  </div>
                  <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Responsable
                        </label>
                        <input
                          type="text"
                          value={responsable}
                          onChange={(e) => setResponsable(e.target.value)}
                          placeholder="Nombre si está asignado..."
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Fecha de compromiso
                        </label>
                        <input
                          type="date"
                          value={fechaCompromiso}
                          onChange={(e) => setFechaCompromiso(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Estado
                        </label>
                        <select
                          value={estado}
                          onChange={(e) => setEstado(e.target.value as TarjetaEstado)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                        >
                          {ESTADOS.map((es) => (
                            <option key={es} value={es}>
                              {es}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Fecha de término
                        </label>
                        <input
                          type="date"
                          value={fechaCierre}
                          onChange={(e) => setFechaCierre(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Observaciones
                      </label>
                      <textarea
                        rows={2}
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                        placeholder="Notas de seguimiento, restricciones operativas o comentarios..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                      />
                    </div>

                    <div className="max-w-md">
                      <PhotoField
                        label="Fotografía de cierre / tarjeta solucionada (opcional)"
                        value={fotoDespues}
                        folder="tarjetas-despues"
                        fileNamePrefix={`${codigo}_cierre`}
                        onChange={setFotoDespues}
                      />
                    </div>
                  </div>
                </div>
              </section>

              {formError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  className="px-5 py-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{saving ? 'Guardando tarjeta...' : 'Guardar tarjeta completa'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Detalle / Ficha Técnica Industrial Completa */}
      {detailCard && (
        <div
          id="demac-printable-overlay"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-2 sm:p-4"
          onClick={() => setDetailCard(null)}
        >
          <div
            id="demac-printable-card"
            className="bg-white rounded-xl border border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-1.5 w-full bg-[#22C55E] shrink-0" />
            <div className="px-5 sm:px-6 py-4 bg-[#14532D] text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="bg-white rounded-md px-2.5 py-1.5 border border-slate-200 shrink-0">
                  <img
                    src="/assets/aistudio/image_fe48648e.png"
                    alt="Ariztía"
                    className="h-7 w-auto object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-200">
                    MANTENIMIENTO AUTÓNOMO · ARIZTÍA
                  </p>
                  <p className="text-base font-bold font-mono mt-0.5 truncate">
                    {detailCard.codigo} · Tarjeta {detailCard.tipo}
                  </p>
                  <p className="text-xs text-emerald-100 mt-0.5 truncate">
                    {detailCard.area || 'Área sin definir'}
                    {detailCard.linea ? ` · ${detailCard.linea}` : ''} ·{' '}
                    {detailCard.equipo || 'Equipo sin definir'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 no-print shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={handlePrintFicha}
                  className="px-3 py-2 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSingleTarjetaToExcel(detailCard)}
                  className="px-3 py-2 text-xs font-bold bg-[#15803D] hover:bg-[#166534] border border-white/20 text-white rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Exportar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailCard(null)}
                  aria-label="Cerrar detalle"
                  className="p-2 rounded-md text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="demac-printable-body" className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm">
              {/* 01. Identificación */}
              <div className="space-y-3">
                <p className="text-xs font-bold text-[#14532D] uppercase tracking-wide">
                  01 · IDENTIFICACIÓN DE LA TARJETA
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <div>
                    <p className="text-slate-500">Código / Tipo</p>
                    <p className="font-mono font-bold text-[#14532D] mt-0.5">
                      {detailCard.codigo} · {detailCard.tipo}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400 break-all mt-0.5">
                      ID: {detailCard.id}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Fecha de registro</p>
                    <p className="font-mono tabular-nums font-bold text-slate-800 mt-0.5">
                      {detailCard.fecha}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Estado de la tarjeta</p>
                    <p
                      className={`font-bold mt-0.5 ${
                        detailCard.estado === 'Solucionado'
                          ? 'text-[#15803D]'
                          : detailCard.estado === 'En proceso'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {detailCard.estado}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Área</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {detailCard.area || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Línea</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {detailCard.linea || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Equipo</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {detailCard.equipo || '-'}
                    </p>
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <p className="text-slate-500">Ubicación</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {detailCard.ubicacion ||
                        (detailCard.tipo === 'FDC'
                          ? detailCard.ubicacionFuente
                          : detailCard.lugarDificilAcceso) ||
                        '-'}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-500">Descripción del problema</p>
                  <p className="mt-1 text-slate-900">{detailCard.descripcion}</p>
                </div>

                {(detailCard.fotoAntes || detailCard.fotoDespues) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    {detailCard.fotoAntes && (
                      <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                        <div className="px-3 py-1.5 bg-slate-100 border-b border-slate-200 text-xs font-semibold text-slate-700">
                          Fotografía inicial del hallazgo
                        </div>
                        <img
                          src={detailCard.fotoAntes}
                          alt={`Foto ${detailCard.codigo}`}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </div>
                    )}
                    {detailCard.fotoDespues && (
                      <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
                        <div className="px-3 py-1.5 bg-green-50 border-b border-green-200 text-xs font-semibold text-[#15803D]">
                          Fotografía de cierre
                        </div>
                        <img
                          src={detailCard.fotoDespues}
                          alt={`Cierre ${detailCard.codigo}`}
                          referrerPolicy="no-referrer"
                          className="w-full aspect-[4/3] object-cover"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 02. LILA INTEGRADO */}
              <TarjetaLilaDetailSection
                lila={detailCard.lila}
                tipo={detailCard.tipo}
                legacyTipoContaminacion={detailCard.tipoContaminacion}
              />

              {/* 03. EPP REQUERIDO */}
              <TarjetaEppDetailSection epp={detailCard.epp} />

              {/* 04. HERRAMIENTAS Y MATERIALES */}
              <TarjetaHerramientasDetailSection items={detailCard.herramientasMateriales} />

              {/* 05. ANÁLISIS ECRS */}
              <EcrsDetailSection
                ecrs={detailCard.ecrs}
                fallbackProblema={detailCard.descripcion}
              />

              {/* 06. SEGURIDAD OPERATIVA */}
              <div className="pt-4 border-t border-slate-200 space-y-2">
                <p className="text-xs font-bold text-[#14532D] uppercase tracking-wide">
                  06 · SEGURIDAD OPERATIVA
                </p>
                {detailCard.seguridad &&
                (detailCard.seguridad.bloqueoLoto ||
                  detailCard.seguridad.equipoDetenido ||
                  detailCard.seguridad.medidasSeguridad) ? (
                  <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1.5">
                    <p className="text-slate-800">
                      <span className="text-slate-500">Bloqueo LOTO requerido:</span>{' '}
                      <strong className={detailCard.seguridad.bloqueoLoto ? 'text-red-700' : ''}>
                        {detailCard.seguridad.bloqueoLoto ? 'Sí' : 'No especificado'}
                      </strong>
                      <span className="mx-2 text-slate-300">|</span>
                      <span className="text-slate-500">Equipo detenido:</span>{' '}
                      <strong
                        className={detailCard.seguridad.equipoDetenido ? 'text-red-700' : ''}
                      >
                        {detailCard.seguridad.equipoDetenido ? 'Sí' : 'No especificado'}
                      </strong>
                    </p>
                    {detailCard.seguridad.medidasSeguridad && (
                      <p className="text-slate-800">
                        <span className="text-slate-500">Medidas / precauciones:</span>{' '}
                        {detailCard.seguridad.medidasSeguridad}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    Sin condiciones de seguridad adicionales registradas.
                  </p>
                )}
              </div>

              {/* 07. SEGUIMIENTO DE LA TARJETA */}
              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <p className="text-xs font-bold text-[#14532D] uppercase tracking-wide">
                  07 · SEGUIMIENTO DE LA TARJETA
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <div>
                    <p className="text-slate-500">Responsable</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {detailCard.responsable || 'Sin asignar'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Fecha de compromiso</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-800 mt-0.5">
                      {detailCard.fechaCompromiso || '-'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Estado</p>
                    <p
                      className={`font-bold mt-0.5 ${
                        detailCard.estado === 'Solucionado'
                          ? 'text-[#15803D]'
                          : detailCard.estado === 'En proceso'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {detailCard.estado}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Fecha de término</p>
                    <p className="font-mono tabular-nums font-semibold text-slate-800 mt-0.5">
                      {detailCard.fechaCierre || '-'}
                    </p>
                  </div>
                  {detailCard.observaciones && (
                    <div className="col-span-2 sm:col-span-4 pt-1 border-t border-slate-200">
                      <p className="text-slate-500">Observaciones</p>
                      <p className="text-slate-800 mt-0.5">{detailCard.observaciones}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-end gap-2 no-print">
                <button
                  type="button"
                  onClick={handlePrintFicha}
                  className="px-4 py-2.5 text-xs font-bold text-[#14532D] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Imprimir ficha</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportSingleTarjetaToExcel(detailCard)}
                  className="px-4 py-2.5 text-xs font-bold text-[#14532D] bg-white border border-slate-300 hover:bg-slate-50 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Exportar ficha</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const card = detailCard;
                    setDetailCard(null);
                    openEditForm(card);
                  }}
                  className="px-4 py-2.5 text-xs font-bold text-white bg-[#14532D] hover:bg-[#0F3D22] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar tarjeta</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const card = detailCard;
                    setDetailCard(null);
                    setDeleteError('');
                    setDeleteErrorIsRls(false);
                    setDeleteConfirmCard(card);
                  }}
                  title={
                    isTestTarjeta(detailCard)
                      ? 'Eliminar registro de prueba'
                      : 'Eliminar tarjeta (requiere confirmación)'
                  }
                  aria-label={`Eliminar tarjeta ${detailCard.codigo}`}
                  className="px-4 py-2.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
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
          if (!deleteConfirmCard) return;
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
