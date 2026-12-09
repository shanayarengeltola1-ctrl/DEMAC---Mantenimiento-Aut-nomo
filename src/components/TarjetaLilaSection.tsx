import React from 'react';
import { Check, ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import {
  FdcLilaActividadOpcion,
  LilaAjusteActividad,
  LilaApartadoKey,
  LilaInspeccionActividad,
  LilaLimpiezaActividad,
  LilaLubricacionActividad,
  TarjetaLilaData,
  TarjetaTipo,
} from '../types/demac';
import { generateId } from '../utils/codeGenerator';
import {
  FDC_LILA_OPCIONES,
  formatFdcLilaList,
  parseLegacyFdcTexto,
} from '../utils/fuentesContaminacion';

export const LILA_APARTADOS: {
  key: LilaApartadoKey;
  badge: string;
  titulo: string;
  hint: string;
}[] = [
  {
    key: 'limpieza',
    badge: 'L',
    titulo: 'L – LIMPIEZA',
    hint: 'Actividad, punto, procedimiento, productos, frecuencia y tiempo.',
  },
  {
    key: 'inspeccion',
    badge: 'I',
    titulo: 'I – INSPECCIÓN',
    hint: 'Elemento, punto, condición, método de inspección y frecuencia.',
  },
  {
    key: 'lubricacion',
    badge: 'L',
    titulo: 'L – LUBRICACIÓN',
    hint: 'Componente, punto, tipo de lubricante, cantidad y herramientas.',
  },
  {
    key: 'ajuste',
    badge: 'A',
    titulo: 'A – AJUSTE',
    hint: 'Elemento, tipo de ajuste, procedimiento, herramientas y revisión.',
  },
];

const FRECUENCIA_SUGERENCIAS = ['Diaria', 'Por turno', 'Semanal', 'Quincenal', 'Mensual'];

export function newLimpiezaItem(): LilaLimpiezaActividad {
  return {
    id: generateId('lila_l'),
    actividadLimpieza: '',
    lugarPunto: '',
    procedimiento: '',
    herramientasNecesarias: '',
    productosMateriales: '',
    frecuencia: '',
    tiempoEstimado: '',
  };
}

export function newInspeccionItem(): LilaInspeccionActividad {
  return {
    id: generateId('lila_i'),
    elementoInspeccionar: '',
    puntoInspeccion: '',
    condicionVerificar: '',
    metodoInspeccion: '',
    frecuencia: '',
    tiempoEstimado: '',
  };
}

export function newLubricacionItem(): LilaLubricacionActividad {
  return {
    id: generateId('lila_lub'),
    equipoComponente: '',
    puntoLubricacion: '',
    tipoLubricante: '',
    cantidadRequerida: '',
    frecuencia: '',
    herramientasNecesarias: '',
  };
}

export function newAjusteItem(): LilaAjusteActividad {
  return {
    id: generateId('lila_a'),
    elementoAjuste: '',
    tipoAjuste: '',
    procedimiento: '',
    herramientasNecesarias: '',
    frecuenciaRevision: '',
  };
}

export function createEmptyTarjetaLila(): TarjetaLilaData {
  return {
    seleccionados: [],
    limpieza: [],
    inspeccion: [],
    lubricacion: [],
    ajuste: [],
  };
}

export function normalizeTarjetaLila(raw?: TarjetaLilaData): TarjetaLilaData {
  if (!raw) return createEmptyTarjetaLila();
  return {
    seleccionados: Array.isArray(raw.seleccionados) ? raw.seleccionados : [],
    limpieza: Array.isArray(raw.limpieza) ? raw.limpieza : [],
    inspeccion: Array.isArray(raw.inspeccion) ? raw.inspeccion : [],
    lubricacion: Array.isArray(raw.lubricacion) ? raw.lubricacion : [],
    ajuste: Array.isArray(raw.ajuste) ? raw.ajuste : [],
    fdcActividades: Array.isArray(raw.fdcActividades) ? raw.fdcActividades : undefined,
    fdcOtraActividad: typeof raw.fdcOtraActividad === 'string' ? raw.fdcOtraActividad : undefined,
  };
}

export function hasLilaContent(lila?: TarjetaLilaData): boolean {
  if (!lila) return false;
  return (
    lila.seleccionados.length > 0 ||
    lila.limpieza.length > 0 ||
    lila.inspeccion.length > 0 ||
    lila.lubricacion.length > 0 ||
    lila.ajuste.length > 0 ||
    Boolean(lila.fdcActividades && lila.fdcActividades.length > 0) ||
    Boolean(lila.fdcOtraActividad && lila.fdcOtraActividad.trim())
  );
}

export function getLilaShortBadges(lila?: TarjetaLilaData): string[] {
  if (!lila || lila.seleccionados.length === 0) return [];
  const map: Record<LilaApartadoKey, string> = {
    limpieza: 'L',
    inspeccion: 'I',
    lubricacion: 'Lub',
    ajuste: 'A',
  };
  return lila.seleccionados.map((k) => map[k]);
}

interface TarjetaLilaFormSectionProps {
  value: TarjetaLilaData;
  onChange: (next: TarjetaLilaData) => void;
}

export const TarjetaLilaFormSection: React.FC<TarjetaLilaFormSectionProps> = ({
  value,
  onChange,
}) => {
  const isSelected = (k: LilaApartadoKey) => value.seleccionados.includes(k);

  const toggleApartado = (k: LilaApartadoKey) => {
    const active = isSelected(k);
    const nextSel = active
      ? value.seleccionados.filter((item) => item !== k)
      : [...value.seleccionados, k];

    const next: TarjetaLilaData = {
      ...value,
      seleccionados: nextSel,
      limpieza:
        k === 'limpieza' && !active && value.limpieza.length === 0
          ? [newLimpiezaItem()]
          : value.limpieza,
      inspeccion:
        k === 'inspeccion' && !active && value.inspeccion.length === 0
          ? [newInspeccionItem()]
          : value.inspeccion,
      lubricacion:
        k === 'lubricacion' && !active && value.lubricacion.length === 0
          ? [newLubricacionItem()]
          : value.lubricacion,
      ajuste:
        k === 'ajuste' && !active && value.ajuste.length === 0
          ? [newAjusteItem()]
          : value.ajuste,
    };
    onChange(next);
  };

  return (
    <section id="sec-lila" className="pt-4 border-t border-slate-300 space-y-4">
      <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-white shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
            02 · ACTIVIDADES LILA INTEGRADAS EN LA TARJETA
          </h4>
        </div>
        <div className="p-4 space-y-3.5">
          <p className="text-xs text-slate-600">
            Seleccione uno o varios apartados LILA que correspondan a esta tarjeta (opcional; no es
            necesario completar los cuatro).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {LILA_APARTADOS.map((ap) => {
              const active = isSelected(ap.key);
              return (
                <button
                  key={ap.key}
                  type="button"
                  onClick={() => toggleApartado(ap.key)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-[#14532D]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{ap.titulo}</span>
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        active
                          ? 'bg-[#22C55E] border-[#22C55E] text-[#0F3D22]'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {active && <Check className="w-3 h-3" />}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] mt-1 leading-snug ${
                      active ? 'text-slate-200' : 'text-slate-500'
                    }`}
                  >
                    {ap.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <datalist id="demac-lila-frecuencias">
        {FRECUENCIA_SUGERENCIAS.map((f) => (
          <option key={f} value={f} />
        ))}
      </datalist>

      {/* L - LIMPIEZA */}
      {isSelected('limpieza') && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-bold text-[#14532D]">L – LIMPIEZA</h5>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, limpieza: [...value.limpieza, newLimpiezaItem()] })
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar otra limpieza</span>
            </button>
          </div>

          {value.limpieza.map((item, idx) => {
            const update = (patch: Partial<LilaLimpiezaActividad>) =>
              onChange({
                ...value,
                limpieza: value.limpieza.map((x) => (x.id === item.id ? { ...x, ...patch } : x)),
              });

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">
                    Actividad de limpieza #{idx + 1}
                  </span>
                  {value.limpieza.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...value,
                          limpieza: value.limpieza.filter((x) => x.id !== item.id),
                        })
                      }
                      className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Actividad de limpieza
                    </label>
                    <input
                      type="text"
                      value={item.actividadLimpieza}
                      onChange={(e) => update({ actividadLimpieza: e.target.value })}
                      placeholder="Ej.: Retiro de residuo acumulado..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Lugar o punto que se limpiará
                    </label>
                    <input
                      type="text"
                      value={item.lugarPunto}
                      onChange={(e) => update({ lugarPunto: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Procedimiento
                  </label>
                  <textarea
                    rows={2}
                    value={item.procedimiento}
                    onChange={(e) => update({ procedimiento: e.target.value })}
                    placeholder="Pasos para ejecutar la limpieza de forma segura..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Herramientas necesarias
                    </label>
                    <input
                      type="text"
                      value={item.herramientasNecesarias}
                      onChange={(e) => update({ herramientasNecesarias: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Productos o materiales
                    </label>
                    <input
                      type="text"
                      value={item.productosMateriales}
                      onChange={(e) => update({ productosMateriales: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Frecuencia
                    </label>
                    <input
                      type="text"
                      list="demac-lila-frecuencias"
                      value={item.frecuencia}
                      onChange={(e) => update({ frecuencia: e.target.value })}
                      placeholder="Diaria, Semanal..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tiempo estimado
                    </label>
                    <input
                      type="text"
                      value={item.tiempoEstimado}
                      onChange={(e) => update({ tiempoEstimado: e.target.value })}
                      placeholder="Ej.: 10 min"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* I - INSPECCIÓN */}
      {isSelected('inspeccion') && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-bold text-[#14532D]">I – INSPECCIÓN</h5>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, inspeccion: [...value.inspeccion, newInspeccionItem()] })
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar otra inspección</span>
            </button>
          </div>

          {value.inspeccion.map((item, idx) => {
            const update = (patch: Partial<LilaInspeccionActividad>) =>
              onChange({
                ...value,
                inspeccion: value.inspeccion.map((x) =>
                  x.id === item.id ? { ...x, ...patch } : x
                ),
              });

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">
                    Actividad de inspección #{idx + 1}
                  </span>
                  {value.inspeccion.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...value,
                          inspeccion: value.inspeccion.filter((x) => x.id !== item.id),
                        })
                      }
                      className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Elemento que se inspeccionará
                    </label>
                    <input
                      type="text"
                      value={item.elementoInspeccionar}
                      onChange={(e) => update({ elementoInspeccionar: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Punto de inspección
                    </label>
                    <input
                      type="text"
                      value={item.puntoInspeccion}
                      onChange={(e) => update({ puntoInspeccion: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Condición que se debe verificar
                    </label>
                    <input
                      type="text"
                      value={item.condicionVerificar}
                      onChange={(e) => update({ condicionVerificar: e.target.value })}
                      placeholder="Ej.: Sin fugas, sin vibración anormal..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Método de inspección
                    </label>
                    <input
                      type="text"
                      value={item.metodoInspeccion}
                      onChange={(e) => update({ metodoInspeccion: e.target.value })}
                      placeholder="Visual, táctil, auditivo, medición..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Frecuencia
                    </label>
                    <input
                      type="text"
                      list="demac-lila-frecuencias"
                      value={item.frecuencia}
                      onChange={(e) => update({ frecuencia: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tiempo estimado
                    </label>
                    <input
                      type="text"
                      value={item.tiempoEstimado}
                      onChange={(e) => update({ tiempoEstimado: e.target.value })}
                      placeholder="Ej.: 5 min"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* L - LUBRICACIÓN */}
      {isSelected('lubricacion') && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-bold text-[#14532D]">L – LUBRICACIÓN</h5>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, lubricacion: [...value.lubricacion, newLubricacionItem()] })
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar otra lubricación</span>
            </button>
          </div>

          {value.lubricacion.map((item, idx) => {
            const update = (patch: Partial<LilaLubricacionActividad>) =>
              onChange({
                ...value,
                lubricacion: value.lubricacion.map((x) =>
                  x.id === item.id ? { ...x, ...patch } : x
                ),
              });

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">
                    Actividad de lubricación #{idx + 1}
                  </span>
                  {value.lubricacion.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...value,
                          lubricacion: value.lubricacion.filter((x) => x.id !== item.id),
                        })
                      }
                      className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Equipo o componente
                    </label>
                    <input
                      type="text"
                      value={item.equipoComponente}
                      onChange={(e) => update({ equipoComponente: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Punto de lubricación
                    </label>
                    <input
                      type="text"
                      value={item.puntoLubricacion}
                      onChange={(e) => update({ puntoLubricacion: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tipo de lubricante
                    </label>
                    <input
                      type="text"
                      value={item.tipoLubricante}
                      onChange={(e) => update({ tipoLubricante: e.target.value })}
                      placeholder="Grasa H1, aceite..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Cantidad requerida (si se conoce)
                    </label>
                    <input
                      type="text"
                      value={item.cantidadRequerida}
                      onChange={(e) => update({ cantidadRequerida: e.target.value })}
                      placeholder="Ej.: 2 bombeos / 50 ml"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Frecuencia
                    </label>
                    <input
                      type="text"
                      list="demac-lila-frecuencias"
                      value={item.frecuencia}
                      onChange={(e) => update({ frecuencia: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Herramientas necesarias
                    </label>
                    <input
                      type="text"
                      value={item.herramientasNecesarias}
                      onChange={(e) => update({ herramientasNecesarias: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* A - AJUSTE */}
      {isSelected('ajuste') && (
        <div className="border border-slate-200 rounded-xl p-4 bg-white space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h5 className="text-xs font-bold text-[#14532D]">A – AJUSTE</h5>
            <button
              type="button"
              onClick={() =>
                onChange({ ...value, ajuste: [...value.ajuste, newAjusteItem()] })
              }
              className="px-3 py-1.5 text-xs font-semibold text-[#14532D] bg-slate-100 border border-slate-300 rounded-lg hover:bg-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar otro ajuste</span>
            </button>
          </div>

          {value.ajuste.map((item, idx) => {
            const update = (patch: Partial<LilaAjusteActividad>) =>
              onChange({
                ...value,
                ajuste: value.ajuste.map((x) => (x.id === item.id ? { ...x, ...patch } : x)),
              });

            return (
              <div
                key={item.id}
                className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-600">
                    Actividad de ajuste #{idx + 1}
                  </span>
                  {value.ajuste.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...value,
                          ajuste: value.ajuste.filter((x) => x.id !== item.id),
                        })
                      }
                      className="text-xs text-red-700 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Quitar</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Elemento que requiere ajuste
                    </label>
                    <input
                      type="text"
                      value={item.elementoAjuste}
                      onChange={(e) => update({ elementoAjuste: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tipo de ajuste
                    </label>
                    <input
                      type="text"
                      value={item.tipoAjuste}
                      onChange={(e) => update({ tipoAjuste: e.target.value })}
                      placeholder="Apriete, alineación, tensión, calibración..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Procedimiento
                  </label>
                  <textarea
                    rows={2}
                    value={item.procedimiento}
                    onChange={(e) => update({ procedimiento: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Herramientas necesarias
                    </label>
                    <input
                      type="text"
                      value={item.herramientasNecesarias}
                      onChange={(e) => update({ herramientasNecesarias: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Frecuencia de revisión
                    </label>
                    <input
                      type="text"
                      list="demac-lila-frecuencias"
                      value={item.frecuenciaRevision}
                      onChange={(e) => update({ frecuenciaRevision: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

interface FdcLilaFormSectionProps {
  actividades: FdcLilaActividadOpcion[];
  otraActividad: string;
  onChange: (actividades: FdcLilaActividadOpcion[], otraActividad: string) => void;
}

export const FdcLilaFormSection: React.FC<FdcLilaFormSectionProps> = ({
  actividades,
  otraActividad,
  onChange,
}) => {
  const isChecked = (op: FdcLilaActividadOpcion) => actividades.includes(op);

  const toggleOption = (op: FdcLilaActividadOpcion) => {
    const exists = isChecked(op);
    const nextActividades = exists
      ? actividades.filter((item) => item !== op)
      : [...actividades, op];
    const nextOtra =
      op === 'Otro' && exists ? '' : otraActividad;
    onChange(nextActividades, nextOtra);
  };

  const selectedSummary = formatFdcLilaList(actividades, otraActividad);

  return (
    <section id="sec-lila" className="pt-4 border-t border-slate-300 space-y-4">
      <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-white shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
            02 · ACTIVIDADES LILA INTEGRADAS EN LA TARJETA
          </h4>
        </div>

        <div className="p-4 space-y-4">
          <p className="text-xs text-slate-600">
            Seleccione una o varias opciones según corresponda a las actividades LILA realizadas:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {FDC_LILA_OPCIONES.map((opcion) => {
              const active = isChecked(opcion);
              return (
                <button
                  key={opcion}
                  type="button"
                  role="checkbox"
                  aria-checked={active}
                  onClick={() => toggleOption(opcion)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-[#14532D]'
                  }`}
                >
                  <span className="text-xs font-bold">{opcion}</span>
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                      active
                        ? 'bg-[#22C55E] border-[#22C55E] text-[#0F3D22]'
                        : 'border-slate-300 bg-white'
                    }`}
                  >
                    {active && <Check className="w-3 h-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {isChecked('Otro') && (
            <div className="max-w-xl">
              <label
                htmlFor="demac-fdc-lila-otro"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Especifique la actividad LILA realizada *
              </label>
              <input
                id="demac-fdc-lila-otro"
                type="text"
                required
                value={otraActividad}
                onChange={(e) => onChange(actividades, e.target.value)}
                placeholder="Describa cuál es la actividad LILA realizada..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
              />
            </div>
          )}

          {selectedSummary.length > 0 && (
            <div className="pt-1 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600">Seleccionadas:</span>
              {selectedSummary.map((label, idx) => (
                <span
                  key={`${label}_${idx}`}
                  className="px-2 py-0.5 rounded bg-emerald-100 text-[#14532D] font-semibold"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const TarjetaLilaDetailSection: React.FC<{
  lila?: TarjetaLilaData;
  tipo?: TarjetaTipo;
  legacyTipoContaminacion?: string;
}> = ({ lila, tipo, legacyTipoContaminacion }) => {
  const normalized = normalizeTarjetaLila(lila);

  if (tipo === 'FDC') {
    const fdcList =
      normalized.fdcActividades && normalized.fdcActividades.length > 0
        ? formatFdcLilaList(normalized.fdcActividades, normalized.fdcOtraActividad)
        : normalized.fdcOtraActividad?.trim()
          ? [`Otro: ${normalized.fdcOtraActividad.trim()}`]
          : (() => {
              const legacy = parseLegacyFdcTexto(legacyTipoContaminacion);
              return formatFdcLilaList(legacy.actividades, legacy.otraActividad);
            })();

    const hasLegacyPillars =
      normalized.limpieza.length > 0 ||
      normalized.inspeccion.length > 0 ||
      normalized.lubricacion.length > 0 ||
      normalized.ajuste.length > 0;

    return (
      <div className="pt-4 border-t border-slate-200 space-y-3">
        <p className="text-xs font-bold text-[#14532D] uppercase tracking-wide">
          02 · ACTIVIDADES LILA INTEGRADAS EN LA TARJETA
        </p>

        {fdcList.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {fdcList.map((item, idx) => (
              <span
                key={`${item}_${idx}`}
                className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#14532D] inline-flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5 text-[#15803D]" />
                <span>{item}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Sin actividades LILA seleccionadas en esta tarjeta.
          </p>
        )}

        {hasLegacyPillars && (
          <div className="pt-2 space-y-2">
            {normalized.limpieza.map((l, i) => (
              <div
                key={l.id || i}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
              >
                <strong className="text-[#14532D]">L – Limpieza:</strong> {l.actividadLimpieza || '-'}
              </div>
            ))}
            {normalized.inspeccion.map((ins, i) => (
              <div
                key={ins.id || i}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
              >
                <strong className="text-[#14532D]">I – Inspección:</strong>{' '}
                {ins.elementoInspeccionar || '-'}
              </div>
            ))}
            {normalized.lubricacion.map((lub, i) => (
              <div
                key={lub.id || i}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
              >
                <strong className="text-[#14532D]">L – Lubricación:</strong>{' '}
                {lub.equipoComponente || '-'}
              </div>
            ))}
            {normalized.ajuste.map((aj, i) => (
              <div
                key={aj.id || i}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs"
              >
                <strong className="text-[#14532D]">A – Ajuste:</strong> {aj.elementoAjuste || '-'}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (!hasLilaContent(normalized)) {
    return (
      <div className="pt-4 border-t border-slate-200">
        <p className="text-xs font-bold text-[#14532D]">2. LILA INTEGRADO EN LA TARJETA</p>
        <p className="text-xs text-slate-500 mt-1">
          Sin actividades LILA seleccionadas en esta tarjeta.
        </p>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t border-slate-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#14532D]">2. LILA INTEGRADO EN LA TARJETA</p>
        <span className="text-xs font-semibold text-[#15803D]">
          Apartados: {getLilaShortBadges(normalized).join(' · ') || 'Personalizado'}
        </span>
      </div>

      {normalized.limpieza.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#14532D]">L – Limpieza</p>
          {normalized.limpieza.map((l, i) => (
            <div
              key={l.id || i}
              className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
            >
              <div>
                <span className="text-slate-500">Actividad:</span>{' '}
                <strong className="text-slate-800">{l.actividadLimpieza || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Lugar / punto:</span>{' '}
                <span className="text-slate-800">{l.lugarPunto || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Frecuencia / Tiempo:</span>{' '}
                <span className="text-slate-800">
                  {l.frecuencia || '-'}
                  {l.tiempoEstimado ? ` (${l.tiempoEstimado})` : ''}
                </span>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <span className="text-slate-500">Procedimiento:</span>{' '}
                <span className="text-slate-800">{l.procedimiento || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Herramientas:</span>{' '}
                <span className="text-slate-800">{l.herramientasNecesarias || '-'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">Productos / materiales:</span>{' '}
                <span className="text-slate-800">{l.productosMateriales || '-'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {normalized.inspeccion.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#14532D]">I – Inspección</p>
          {normalized.inspeccion.map((ins, i) => (
            <div
              key={ins.id || i}
              className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
            >
              <div>
                <span className="text-slate-500">Elemento:</span>{' '}
                <strong className="text-slate-800">{ins.elementoInspeccionar || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Punto:</span>{' '}
                <span className="text-slate-800">{ins.puntoInspeccion || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Frecuencia / Tiempo:</span>{' '}
                <span className="text-slate-800">
                  {ins.frecuencia || '-'}
                  {ins.tiempoEstimado ? ` (${ins.tiempoEstimado})` : ''}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">Condición a verificar:</span>{' '}
                <span className="text-slate-800">{ins.condicionVerificar || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Método:</span>{' '}
                <span className="text-slate-800">{ins.metodoInspeccion || '-'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {normalized.lubricacion.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#14532D]">L – Lubricación</p>
          {normalized.lubricacion.map((lub, i) => (
            <div
              key={lub.id || i}
              className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
            >
              <div>
                <span className="text-slate-500">Componente:</span>{' '}
                <strong className="text-slate-800">{lub.equipoComponente || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Punto de lubricación:</span>{' '}
                <span className="text-slate-800">{lub.puntoLubricacion || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Tipo de lubricante:</span>{' '}
                <span className="text-slate-800">{lub.tipoLubricante || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Cantidad:</span>{' '}
                <span className="text-slate-800">{lub.cantidadRequerida || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Frecuencia:</span>{' '}
                <span className="text-slate-800">{lub.frecuencia || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Herramientas:</span>{' '}
                <span className="text-slate-800">{lub.herramientasNecesarias || '-'}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {normalized.ajuste.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-bold text-[#14532D]">A – Ajuste</p>
          {normalized.ajuste.map((aj, i) => (
            <div
              key={aj.id || i}
              className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 text-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"
            >
              <div>
                <span className="text-slate-500">Elemento:</span>{' '}
                <strong className="text-slate-800">{aj.elementoAjuste || '-'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Tipo de ajuste:</span>{' '}
                <span className="text-slate-800">{aj.tipoAjuste || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Frecuencia revisión:</span>{' '}
                <span className="text-slate-800">{aj.frecuenciaRevision || '-'}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500">Procedimiento:</span>{' '}
                <span className="text-slate-800">{aj.procedimiento || '-'}</span>
              </div>
              <div>
                <span className="text-slate-500">Herramientas:</span>{' '}
                <span className="text-slate-800">{aj.herramientasNecesarias || '-'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
