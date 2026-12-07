import React from 'react';
import { Check, Layers } from 'lucide-react';
import {
  EcrsAnalysis,
  EcrsEstadoMejora,
  EcrsStrategyItem,
  EcrsTipo,
} from '../types/demac';
import { PhotoField } from './PhotoField';

export const ECRS_OPTIONS: {
  key: EcrsTipo;
  title: string;
  short: string;
  hint: string;
}[] = [
  {
    key: 'E',
    title: 'E – ELIMINAR',
    short: 'Eliminar',
    hint: 'Eliminar la causa del problema.',
  },
  {
    key: 'C',
    title: 'C – CONTENER',
    short: 'Contener',
    hint: 'Controlar o evitar que el problema se extienda.',
  },
  {
    key: 'R',
    title: 'R – REEMPLAZAR',
    short: 'Reemplazar',
    hint: 'Sustituir el elemento o método que genera el problema.',
  },
  {
    key: 'S',
    title: 'S – SIMPLIFICAR',
    short: 'Simplificar',
    hint: 'Facilitar la limpieza, inspección, lubricación o ajuste.',
  },
];

const ESTADOS_MEJORA_ECRS: EcrsEstadoMejora[] = [
  'Propuesta',
  'Pendiente de aprobación',
  'En ejecución',
  'Implementada',
];

export function defaultStrategyItem(): EcrsStrategyItem {
  return {
    problemaResolver: '',
    accionMejora: '',
    materialesNecesarios: '',
    responsable: '',
    tiempoEstimado: '',
    estado: 'Propuesta',
    resultado: '',
    fotoAntes: undefined,
    fotoDespues: undefined,
  };
}

export function createEmptyEcrs(): EcrsAnalysis {
  return {
    seleccionadas: [],
    estrategias: {},
  };
}

/**
 * Normaliza análisis ECRS nuevos y legados (de versiones anteriores) hacia la estructura por estrategia.
 */
export function normalizeEcrsAnalysis(raw?: EcrsAnalysis): EcrsAnalysis {
  if (!raw) return createEmptyEcrs();

  const seleccionadas: EcrsTipo[] = Array.isArray(raw.seleccionadas) ? raw.seleccionadas : [];
  const estrategias: Partial<Record<EcrsTipo, EcrsStrategyItem>> = {
    ...(raw.estrategias || {}),
  };

  // Migrar datos legados si aún no existía estrategias[key]
  const legacyEval = raw.evaluacion;
  if (seleccionadas.includes('E') && !estrategias.E) {
    estrategias.E = {
      problemaResolver:
        raw.eliminar?.problemaEliminar || legacyEval?.problemaInicial || '',
      accionMejora:
        [raw.eliminar?.accionPropuesta, raw.eliminar?.descripcionMejora]
          .filter(Boolean)
          .join(' · ') ||
        legacyEval?.solucionPropuesta ||
        '',
      materialesNecesarios: legacyEval?.materialesNecesarios || '',
      responsable: legacyEval?.responsable || '',
      tiempoEstimado: legacyEval?.tiempoEstimado || '',
      estado: legacyEval?.estado || 'Propuesta',
      resultado: legacyEval?.resultadoObtenido || '',
      fotoAntes: raw.eliminar?.fotoReferencia || legacyEval?.fotoAntes,
      fotoDespues: legacyEval?.fotoDespues,
    };
  }
  if (seleccionadas.includes('C') && !estrategias.C) {
    estrategias.C = {
      problemaResolver:
        raw.contener?.comoEvitarExtension || legacyEval?.problemaInicial || '',
      accionMejora:
        [raw.contener?.medidaContencion, raw.contener?.descripcionMejora]
          .filter(Boolean)
          .join(' · ') ||
        legacyEval?.solucionPropuesta ||
        '',
      materialesNecesarios: legacyEval?.materialesNecesarios || '',
      responsable: legacyEval?.responsable || '',
      tiempoEstimado: legacyEval?.tiempoEstimado || '',
      estado: legacyEval?.estado || 'Propuesta',
      resultado: legacyEval?.resultadoObtenido || '',
      fotoAntes: raw.contener?.fotoReferencia || legacyEval?.fotoAntes,
      fotoDespues: legacyEval?.fotoDespues,
    };
  }
  if (seleccionadas.includes('R') && !estrategias.R) {
    estrategias.R = {
      problemaResolver:
        raw.reemplazar?.motivoReemplazo || legacyEval?.problemaInicial || '',
      accionMejora:
        [
          raw.reemplazar?.elementoReemplazar
            ? `Reemplazar: ${raw.reemplazar.elementoReemplazar}`
            : '',
          raw.reemplazar?.alternativa ? `Alternativa: ${raw.reemplazar.alternativa}` : '',
          raw.reemplazar?.descripcionMejora,
        ]
          .filter(Boolean)
          .join(' · ') ||
        legacyEval?.solucionPropuesta ||
        '',
      materialesNecesarios: legacyEval?.materialesNecesarios || '',
      responsable: legacyEval?.responsable || '',
      tiempoEstimado: legacyEval?.tiempoEstimado || '',
      estado: legacyEval?.estado || 'Propuesta',
      resultado: legacyEval?.resultadoObtenido || '',
      fotoAntes: raw.reemplazar?.fotoReferencia || legacyEval?.fotoAntes,
      fotoDespues: legacyEval?.fotoDespues,
    };
  }
  if (seleccionadas.includes('S') && !estrategias.S) {
    estrategias.S = {
      problemaResolver:
        raw.simplificar?.comoFacilitarActividad || legacyEval?.problemaInicial || '',
      accionMejora:
        [
          raw.simplificar?.modificacionSimplificacion,
          raw.simplificar?.comoMejorarAcceso,
          raw.simplificar?.descripcionMejora,
        ]
          .filter(Boolean)
          .join(' · ') ||
        legacyEval?.solucionPropuesta ||
        '',
      materialesNecesarios: legacyEval?.materialesNecesarios || '',
      responsable: legacyEval?.responsable || '',
      tiempoEstimado: legacyEval?.tiempoEstimado || '',
      estado: legacyEval?.estado || 'Propuesta',
      resultado: legacyEval?.resultadoObtenido || '',
      fotoAntes: raw.simplificar?.fotoReferencia || legacyEval?.fotoAntes,
      fotoDespues: legacyEval?.fotoDespues,
    };
  }

  return {
    seleccionadas,
    estrategias,
    evaluacion: raw.evaluacion,
  };
}

export function getEcrsCardSummary(raw?: EcrsAnalysis): {
  hasEcrs: boolean;
  seleccionadas: EcrsTipo[];
  estados: EcrsEstadoMejora[];
  primaryEstado: EcrsEstadoMejora | null;
  solucionesTexto: string;
  resultadosTexto: string;
} {
  const norm = normalizeEcrsAnalysis(raw);
  const sel = norm.seleccionadas;
  const items = sel
    .map((k) => norm.estrategias?.[k])
    .filter((x): x is EcrsStrategyItem => Boolean(x));

  const estados = items.map((i) => i.estado);
  if (estados.length === 0 && norm.evaluacion?.estado) {
    estados.push(norm.evaluacion.estado);
  }

  let primaryEstado: EcrsEstadoMejora | null = null;
  if (estados.includes('Implementada')) primaryEstado = 'Implementada';
  else if (estados.includes('En ejecución')) primaryEstado = 'En ejecución';
  else if (estados.includes('Pendiente de aprobación')) primaryEstado = 'Pendiente de aprobación';
  else if (estados.length > 0) primaryEstado = estados[0];

  const solucionesTexto =
    items
      .map((i) => i.accionMejora)
      .filter(Boolean)
      .join(' | ') ||
    norm.evaluacion?.solucionPropuesta ||
    '';

  const resultadosTexto =
    items
      .map((i) => i.resultado)
      .filter(Boolean)
      .join(' | ') ||
    norm.evaluacion?.resultadoObtenido ||
    '';

  return {
    hasEcrs:
      sel.length > 0 ||
      Boolean(norm.evaluacion?.solucionPropuesta?.trim()) ||
      Boolean(norm.evaluacion?.problemaInicial?.trim()),
    seleccionadas: sel,
    estados,
    primaryEstado,
    solucionesTexto,
    resultadosTexto,
  };
}

interface EcrsFormSectionProps {
  codigoTarjeta: string;
  value: EcrsAnalysis;
  onChange: (next: EcrsAnalysis) => void;
}

export const EcrsFormSection: React.FC<EcrsFormSectionProps> = ({
  codigoTarjeta,
  value,
  onChange,
}) => {
  const norm = normalizeEcrsAnalysis(value);

  const toggleStrategy = (key: EcrsTipo) => {
    const exists = norm.seleccionadas.includes(key);
    const nextSeleccionadas = exists
      ? norm.seleccionadas.filter((k) => k !== key)
      : [...norm.seleccionadas, key];

    const nextEstrategias = { ...(norm.estrategias || {}) };
    if (!exists && !nextEstrategias[key]) {
      nextEstrategias[key] = defaultStrategyItem();
    }

    onChange({
      ...norm,
      seleccionadas: nextSeleccionadas,
      estrategias: nextEstrategias,
    });
  };

  const updateStrategyField = <K extends keyof EcrsStrategyItem>(
    key: EcrsTipo,
    field: K,
    val: EcrsStrategyItem[K]
  ) => {
    const current = norm.estrategias?.[key] || defaultStrategyItem();
    onChange({
      ...norm,
      estrategias: {
        ...(norm.estrategias || {}),
        [key]: {
          ...current,
          [field]: val,
        },
      },
    });
  };

  return (
    <section id="sec-ecrs" className="pt-4 border-t border-slate-300 space-y-4">
      <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
          <Layers className="w-4 h-4 text-white shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
            05 · ANÁLISIS ECRS
          </h4>
        </div>
        <div className="p-4 space-y-3.5">
          <p className="text-xs text-slate-600">
            Seleccione una o varias estrategias ECRS aplicables. Cada estrategia seleccionada abre su
            propio plan de acción, seguimiento y fotografías antes/después (opcional).
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {ECRS_OPTIONS.map((opt) => {
              const active = norm.seleccionadas.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleStrategy(opt.key)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-slate-800 border-slate-300 hover:border-[#14532D]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">{opt.title}</span>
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
                    {opt.hint}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {ECRS_OPTIONS.filter((opt) => norm.seleccionadas.includes(opt.key)).map((opt) => {
        const st = norm.estrategias?.[opt.key] || defaultStrategyItem();
        return (
          <div
            key={opt.key}
            className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <h5 className="text-xs font-bold text-[#14532D]">{opt.title}</h5>
                <p className="text-[11px] text-slate-500">{opt.hint}</p>
              </div>
              <span
                className={`text-xs font-bold ${
                  st.estado === 'Implementada'
                    ? 'text-[#15803D]'
                    : st.estado === 'En ejecución' || st.estado === 'Pendiente de aprobación'
                      ? 'text-amber-700'
                      : 'text-[#14532D]'
                }`}
              >
                {st.estado}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Problema que se busca resolver
                </label>
                <textarea
                  rows={2}
                  value={st.problemaResolver}
                  onChange={(e) =>
                    updateStrategyField(opt.key, 'problemaResolver', e.target.value)
                  }
                  placeholder={`Problema específico a ${opt.short.toLowerCase()}...`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Acción de mejora propuesta
                </label>
                <textarea
                  rows={2}
                  value={st.accionMejora}
                  onChange={(e) => updateStrategyField(opt.key, 'accionMejora', e.target.value)}
                  placeholder={`Acción propuesta para ${opt.short.toLowerCase()}...`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Materiales necesarios
                </label>
                <input
                  type="text"
                  value={st.materialesNecesarios}
                  onChange={(e) =>
                    updateStrategyField(opt.key, 'materialesNecesarios', e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Responsable
                </label>
                <input
                  type="text"
                  value={st.responsable}
                  onChange={(e) => updateStrategyField(opt.key, 'responsable', e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tiempo estimado
                </label>
                <input
                  type="text"
                  value={st.tiempoEstimado}
                  onChange={(e) => updateStrategyField(opt.key, 'tiempoEstimado', e.target.value)}
                  placeholder="Ej.: 2 horas"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Estado de implementación
                </label>
                <select
                  value={st.estado}
                  onChange={(e) =>
                    updateStrategyField(opt.key, 'estado', e.target.value as EcrsEstadoMejora)
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
                >
                  {ESTADOS_MEJORA_ECRS.map((es) => (
                    <option key={es} value={es}>
                      {es}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Resultado obtenido
              </label>
              <input
                type="text"
                value={st.resultado}
                onChange={(e) => updateStrategyField(opt.key, 'resultado', e.target.value)}
                placeholder="Resultado verificado tras ejecutar la mejora..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <PhotoField
                label={`Fotografía ANTES (${opt.short}) – opcional`}
                value={st.fotoAntes}
                folder={`ecrs-${opt.key.toLowerCase()}-antes`}
                fileNamePrefix={`${codigoTarjeta}_ecrs_${opt.key}_antes`}
                onChange={(url) => updateStrategyField(opt.key, 'fotoAntes', url)}
              />
              <PhotoField
                label={`Fotografía DESPUÉS (${opt.short}) – opcional`}
                value={st.fotoDespues}
                folder={`ecrs-${opt.key.toLowerCase()}-despues`}
                fileNamePrefix={`${codigoTarjeta}_ecrs_${opt.key}_despues`}
                onChange={(url) => updateStrategyField(opt.key, 'fotoDespues', url)}
              />
            </div>
          </div>
        );
      })}
    </section>
  );
};

interface EcrsDetailSectionProps {
  ecrs?: EcrsAnalysis;
  fallbackProblema: string;
}

export const EcrsDetailSection: React.FC<EcrsDetailSectionProps> = ({
  ecrs,
  fallbackProblema,
}) => {
  const norm = normalizeEcrsAnalysis(ecrs);
  const summary = getEcrsCardSummary(norm);

  if (!summary.hasEcrs) {
    return (
      <div className="pt-4 border-t border-slate-200">
        <p className="text-xs font-bold text-[#14532D]">5. ANÁLISIS ECRS</p>
        <p className="text-xs text-slate-500 mt-1">
          Aún no se ha registrado análisis ECRS para esta tarjeta.
        </p>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t border-slate-200 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#14532D]">5. ANÁLISIS ECRS</p>
        {summary.primaryEstado && (
          <span
            className={`text-xs font-semibold ${
              summary.primaryEstado === 'Implementada'
                ? 'text-[#15803D]'
                : summary.primaryEstado === 'En ejecución'
                  ? 'text-amber-700'
                  : 'text-[#14532D]'
            }`}
          >
            Estado mejora ECRS: {summary.primaryEstado}
          </span>
        )}
      </div>

      <div className="space-y-3">
        {ECRS_OPTIONS.filter((opt) => norm.seleccionadas.includes(opt.key)).map((opt) => {
          const st = norm.estrategias?.[opt.key] || defaultStrategyItem();
          return (
            <div
              key={opt.key}
              className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1.5">
                <span className="font-bold text-[#14532D]">{opt.title}</span>
                <span
                  className={`font-semibold ${
                    st.estado === 'Implementada'
                      ? 'text-[#15803D]'
                      : st.estado === 'En ejecución'
                        ? 'text-amber-700'
                        : 'text-slate-700'
                  }`}
                >
                  Estado: {st.estado}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <p className="text-slate-500">Problema que se busca resolver</p>
                  <p className="text-slate-800 mt-0.5">
                    {st.problemaResolver || fallbackProblema || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Acción de mejora propuesta</p>
                  <p className="text-slate-800 mt-0.5">{st.accionMejora || '-'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <p className="text-slate-500">Materiales necesarios</p>
                  <p className="text-slate-800 mt-0.5">{st.materialesNecesarios || '-'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Responsable</p>
                  <p className="text-slate-800 mt-0.5">{st.responsable || '-'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Tiempo estimado</p>
                  <p className="text-slate-800 mt-0.5">{st.tiempoEstimado || '-'}</p>
                </div>
                <div>
                  <p className="text-slate-500">Resultado</p>
                  <p className="text-slate-800 mt-0.5">{st.resultado || '-'}</p>
                </div>
              </div>

              {(st.fotoAntes || st.fotoDespues) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                    <div className="px-2.5 py-1 bg-slate-100 border-b border-slate-200 text-[11px] font-semibold">
                      Antes ({opt.short})
                    </div>
                    {st.fotoAntes ? (
                      <img
                        src={st.fotoAntes}
                        alt={`Antes ${opt.short}`}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover"
                      />
                    ) : (
                      <div className="aspect-[4/3] flex items-center justify-center text-[11px] text-slate-400">
                        Sin fotografía
                      </div>
                    )}
                  </div>
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                    <div className="px-2.5 py-1 bg-emerald-50 border-b border-emerald-200 text-[11px] font-semibold text-[#15803D]">
                      Después ({opt.short})
                    </div>
                    {st.fotoDespues ? (
                      <img
                        src={st.fotoDespues}
                        alt={`Después ${opt.short}`}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-[4/3] object-cover"
                      />
                    ) : (
                      <div className="aspect-[4/3] flex items-center justify-center text-[11px] text-slate-400">
                        Sin fotografía
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
