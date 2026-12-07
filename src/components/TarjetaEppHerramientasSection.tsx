import React from 'react';
import { Check, Plus, ShieldCheck, Trash2, Wrench } from 'lucide-react';
import { EppOpcion, HerramientaMaterialItem, TarjetaEppData } from '../types/demac';
import { generateId } from '../utils/codeGenerator';

export const EPP_OPTIONS: EppOpcion[] = [
  'Casco',
  'Lentes de seguridad',
  'Guantes de seguridad',
  'Guantes de protección química',
  'Protección auditiva',
  'Mascarilla',
  'Respirador',
  'Calzado de seguridad',
  'Ropa de trabajo',
  'Protección facial',
  'Arnés',
  'Otros',
];

export function createEmptyEpp(): TarjetaEppData {
  return {
    seleccionados: [],
    otrosEpp: '',
    observaciones: '',
  };
}

export function normalizeEpp(raw?: TarjetaEppData): TarjetaEppData {
  if (!raw) return createEmptyEpp();
  return {
    seleccionados: Array.isArray(raw.seleccionados) ? raw.seleccionados : [],
    otrosEpp: raw.otrosEpp || '',
    observaciones: raw.observaciones || '',
  };
}

export function hasEppContent(epp?: TarjetaEppData): boolean {
  if (!epp) return false;
  return (
    epp.seleccionados.length > 0 ||
    Boolean(epp.otrosEpp.trim()) ||
    Boolean(epp.observaciones.trim())
  );
}

export function newHerramientaMaterial(): HerramientaMaterialItem {
  return {
    id: generateId('hm'),
    nombre: '',
    tipo: '',
    cantidad: '',
    observaciones: '',
  };
}

interface TarjetaEppFormSectionProps {
  value: TarjetaEppData;
  onChange: (next: TarjetaEppData) => void;
}

export const TarjetaEppFormSection: React.FC<TarjetaEppFormSectionProps> = ({
  value,
  onChange,
}) => {
  const toggleEpp = (op: EppOpcion) => {
    const exists = value.seleccionados.includes(op);
    onChange({
      ...value,
      seleccionados: exists
        ? value.seleccionados.filter((x) => x !== op)
        : [...value.seleccionados, op],
    });
  };

  return (
    <section id="sec-epp" className="pt-4 border-t border-slate-300 space-y-4">
      <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#14532D] text-white flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-white shrink-0" />
          <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
            03 · EPP REQUERIDO
          </h4>
        </div>
        <div className="p-4 space-y-3.5">
          <p className="text-xs text-slate-600">
            Seleccione uno o varios Elementos de Protección Personal requeridos para intervenir el
            equipo o ejecutar las actividades LILA.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {EPP_OPTIONS.map((op) => {
              const active = value.seleccionados.includes(op);
              return (
                <button
                  key={op}
                  type="button"
                  onClick={() => toggleEpp(op)}
                  className={`px-3 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#14532D] text-white border-[#14532D]'
                      : 'bg-white text-slate-700 border-slate-300 hover:border-[#14532D]'
                  }`}
                >
                  <span>{op}</span>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Otros EPP (especificar)
              </label>
              <input
                type="text"
                value={value.otrosEpp}
                onChange={(e) => onChange({ ...value, otrosEpp: e.target.value })}
                placeholder="Ej.: Delantal impermeable, bloqueador LOTO personal..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Observaciones de EPP
              </label>
              <input
                type="text"
                value={value.observaciones}
                onChange={(e) => onChange({ ...value, observaciones: e.target.value })}
                placeholder="Indicaciones especiales de seguridad..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#14532D] focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

interface TarjetaHerramientasFormSectionProps {
  items: HerramientaMaterialItem[];
  onChange: (next: HerramientaMaterialItem[]) => void;
}

export const TarjetaHerramientasFormSection: React.FC<TarjetaHerramientasFormSectionProps> = ({
  items,
  onChange,
}) => {
  const addRow = () => onChange([...items, newHerramientaMaterial()]);

  const updateRow = (id: string, patch: Partial<HerramientaMaterialItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeRow = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  return (
    <section id="sec-herramientas" className="pt-4 border-t border-slate-300 space-y-3">
      <div className="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden">
        <div className="px-4 py-2.5 bg-[#14532D] text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-white shrink-0" />
            <h4 className="text-xs sm:text-sm font-bold tracking-wide uppercase">
              04 · HERRAMIENTAS Y MATERIALES
            </h4>
          </div>
          <button
            type="button"
            onClick={addRow}
            className="px-3 py-1.5 text-xs font-bold text-white bg-[#15803D] hover:bg-[#166534] rounded-lg inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar elemento</span>
          </button>
        </div>

        <div className="p-4 space-y-3">
          <p className="text-xs text-slate-600">
            Agregue múltiples herramientas, materiales, insumos o repuestos requeridos (opcional).
          </p>

          <datalist id="demac-tipo-herramienta-material">
            <option value="Herramienta" />
            <option value="Material" />
            <option value="Repuesto" />
            <option value="Producto químico / limpieza" />
            <option value="Lubricante" />
            <option value="Insumo" />
          </datalist>

          {items.length === 0 ? (
            <p className="text-xs text-slate-500 bg-white border border-dashed border-slate-300 rounded-lg p-3 text-center">
              No se han agregado herramientas o materiales aún. Presione "Agregar elemento" si desea
              registrarlos.
            </p>
          ) : (
            <div className="space-y-2.5">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg border border-slate-200 bg-white grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Nombre #{idx + 1}
                    </label>
                    <input
                      type="text"
                      value={item.nombre}
                      onChange={(e) => updateRow(item.id, { nombre: e.target.value })}
                      placeholder="Ej.: Llave punta corona 13 mm..."
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Tipo
                    </label>
                    <input
                      type="text"
                      list="demac-tipo-herramienta-material"
                      value={item.tipo}
                      onChange={(e) => updateRow(item.id, { tipo: e.target.value })}
                      placeholder="Herramienta / Material..."
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Cantidad
                    </label>
                    <input
                      type="text"
                      value={item.cantidad}
                      onChange={(e) => updateRow(item.id, { cantidad: e.target.value })}
                      placeholder="Ej.: 2 unid."
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Observaciones
                    </label>
                    <input
                      type="text"
                      value={item.observaciones}
                      onChange={(e) => updateRow(item.id, { observaciones: e.target.value })}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#14532D] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => removeRow(item.id)}
                      aria-label="Eliminar elemento"
                      className="p-2 text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const TarjetaEppDetailSection: React.FC<{ epp?: TarjetaEppData }> = ({ epp }) => {
  const normalized = normalizeEpp(epp);
  if (!hasEppContent(normalized)) {
    return (
      <div className="pt-4 border-t border-slate-200">
        <p className="text-xs font-bold text-[#14532D]">3. EPP REQUERIDO</p>
        <p className="text-xs text-slate-500 mt-1">No se han seleccionado EPP en esta tarjeta.</p>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t border-slate-200 space-y-2">
      <p className="text-xs font-bold text-[#14532D]">3. EPP REQUERIDO</p>
      <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs space-y-2">
        <p className="text-slate-800">
          <span className="text-slate-500">Elementos seleccionados:</span>{' '}
          <strong>
            {normalized.seleccionados.length > 0 ? normalized.seleccionados.join(', ') : 'Ninguno'}
          </strong>
        </p>
        {normalized.otrosEpp && (
          <p className="text-slate-800">
            <span className="text-slate-500">Otros EPP:</span> {normalized.otrosEpp}
          </p>
        )}
        {normalized.observaciones && (
          <p className="text-slate-800">
            <span className="text-slate-500">Observaciones EPP:</span> {normalized.observaciones}
          </p>
        )}
      </div>
    </div>
  );
};

export const TarjetaHerramientasDetailSection: React.FC<{
  items?: HerramientaMaterialItem[];
}> = ({ items }) => {
  const valid = (items || []).filter(
    (i) => i.nombre.trim() || i.tipo.trim() || i.cantidad.trim() || i.observaciones.trim()
  );
  if (valid.length === 0) {
    return (
      <div className="pt-4 border-t border-slate-200">
        <p className="text-xs font-bold text-[#14532D]">4. HERRAMIENTAS Y MATERIALES</p>
        <p className="text-xs text-slate-500 mt-1">
          No se registraron herramientas ni materiales adicionales.
        </p>
      </div>
    );
  }

  return (
    <div className="pt-4 border-t border-slate-200 space-y-2">
      <p className="text-xs font-bold text-[#14532D]">4. HERRAMIENTAS Y MATERIALES</p>
      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-2 px-3">Nombre</th>
              <th className="py-2 px-3">Tipo</th>
              <th className="py-2 px-3">Cantidad</th>
              <th className="py-2 px-3">Observaciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {valid.map((item) => (
              <tr key={item.id}>
                <td className="py-2 px-3 font-semibold text-slate-800">{item.nombre || '-'}</td>
                <td className="py-2 px-3 text-slate-700">{item.tipo || '-'}</td>
                <td className="py-2 px-3 font-mono tabular-nums text-slate-700">
                  {item.cantidad || '-'}
                </td>
                <td className="py-2 px-3 text-slate-600">{item.observaciones || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
