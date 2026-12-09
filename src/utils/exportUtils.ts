import * as XLSX from 'xlsx';
import { DemacDatabase, TarjetaDemac } from '../types/demac';
import { ECRS_OPTIONS, getEcrsCardSummary, normalizeEcrsAnalysis } from '../components/EcrsSection';
import { getLilaShortBadges, normalizeTarjetaLila } from '../components/TarjetaLilaSection';
import { normalizeEpp } from '../components/TarjetaEppHerramientasSection';
import {
  FDC_LILA_OPCIONES,
  getFdcCardLilaCategorias,
  getFdcCardLilaDisplayList,
  getFdcCardLilaSummaryText,
} from './fuentesContaminacion';

function getLookupMaps(db: DemacDatabase) {
  const areaMap = new Map(db.areas.map((a) => [a.id, a.nombre]));
  const equipoMap = new Map(db.equipos.map((e) => [e.id, `${e.codigo} - ${e.nombre}`]));
  return { areaMap, equipoMap };
}

export function exportDatabaseToExcel(
  db: DemacDatabase,
  filenamePrefix = 'DEMAC_Ariztia_Informe'
): void {
  const { areaMap, equipoMap } = getLookupMaps(db);
  const workbook = XLSX.utils.book_new();

  const totalTarjetas = db.tarjetas.length;
  const pendientes = db.tarjetas.filter((t) => t.estado === 'Pendiente').length;
  const enProceso = db.tarjetas.filter((t) => t.estado === 'En proceso').length;
  const solucionadas = db.tarjetas.filter((t) => t.estado === 'Solucionado').length;
  const totalLda = db.tarjetas.filter((t) => t.tipo === 'LDA').length;
  const totalFdc = db.tarjetas.filter((t) => t.tipo === 'FDC').length;

  const fdcTarjetas = db.tarjetas.filter((t) => t.tipo === 'FDC');

  const resumenRows = [
    { Indicador: 'Empresa', Valor: 'Ariztía' },
    { Indicador: 'Sistema', Valor: 'DEMAC – Mantenimiento Autónomo' },
    { Indicador: 'Fecha de generación', Valor: new Date().toLocaleString('es-CL') },
    { Indicador: 'Total Tarjetas Registradas', Valor: totalTarjetas },
    { Indicador: 'Tarjetas LDA (Lugares de Difícil Acceso)', Valor: totalLda },
    { Indicador: 'Tarjetas FDC (Fuentes de Contaminación)', Valor: totalFdc },
    ...FDC_LILA_OPCIONES.map((opcion) => ({
      Indicador: `FDC LILA – ${opcion}`,
      Valor: fdcTarjetas.filter((t) => getFdcCardLilaCategorias(t).includes(opcion)).length,
    })),
    { Indicador: 'Tarjetas Pendientes', Valor: pendientes },
    { Indicador: 'Tarjetas En Proceso', Valor: enProceso },
    { Indicador: 'Tarjetas Solucionadas', Valor: solucionadas },
    { Indicador: 'Mejoras Registradas', Valor: db.mejoras.length },
    {
      Indicador: 'Estándares LILA Activos',
      Valor: db.estandaresLila.filter((e) => e.activo).length,
    },
    { Indicador: 'Áreas Registradas', Valor: db.areas.length },
    { Indicador: 'Equipos Registrados', Valor: db.equipos.length },
  ];

  const tarjetasRows = db.tarjetas.map((t) => {
    const ecrsSum = getEcrsCardSummary(t.ecrs);
    const lilaBadges = getLilaShortBadges(t.lila);
    const fdcLilaSummary = t.tipo === 'FDC' ? getFdcCardLilaSummaryText(t) : '';
    const epp = normalizeEpp(t.epp);
    const hmCount = (t.herramientasMateriales || []).filter((i) => i.nombre.trim()).length;

    return {
      Código: t.codigo,
      Tipo: t.tipo,
      Fecha: t.fecha,
      Área: t.area || (t.areaId ? areaMap.get(t.areaId) : '') || '',
      Línea: t.linea || '',
      Equipo: t.equipo || (t.equipoId ? equipoMap.get(t.equipoId) : '') || '',
      Ubicación:
        t.ubicacion ||
        (t.tipo === 'LDA' ? t.lugarDificilAcceso || '' : t.ubicacionFuente || ''),
      'Actividades LILA (FDC)': fdcLilaSummary,
      'Detalle LDA': t.tipo === 'LDA' ? t.actividadDificultad || '' : '',
      Descripción: t.descripcion,
      'LILA Integrado':
        t.tipo === 'FDC' ? fdcLilaSummary || lilaBadges.join(', ') : lilaBadges.join(', '),
      'EPP Requerido': [
        ...epp.seleccionados,
        epp.otrosEpp ? `Otros: ${epp.otrosEpp}` : '',
      ]
        .filter(Boolean)
        .join(', '),
      'Herramientas / Materiales': hmCount > 0 ? `${hmCount} ítem(s)` : '',
      'Estrategia ECRS': ecrsSum.seleccionadas.join(', '),
      'Estado Mejora ECRS': ecrsSum.primaryEstado || '',
      'Acción Mejora ECRS': ecrsSum.solucionesTexto,
      'Resultado ECRS': ecrsSum.resultadosTexto,
      'Seguridad LOTO / Parada': [
        t.seguridad?.bloqueoLoto ? 'LOTO requerido' : '',
        t.seguridad?.equipoDetenido ? 'Equipo detenido' : '',
        t.seguridad?.medidasSeguridad || '',
      ]
        .filter(Boolean)
        .join(' · '),
      Responsable: t.responsable || '',
      'Fecha Compromiso': t.fechaCompromiso || '',
      Estado: t.estado,
      'Fecha Término': t.fechaCierre || '',
      Observaciones: t.observaciones || '',
      Fotografía: t.fotoAntes || t.fotoDespues ? 'Sí' : 'No',
    };
  });

  const mejorasRows = db.mejoras.map((m) => ({
    Código: m.codigo,
    Título: m.titulo,
    Área: m.area || (m.areaId ? areaMap.get(m.areaId) : '') || '',
    Equipo: m.equipo || (m.equipoId ? equipoMap.get(m.equipoId) : '') || '',
    Problema: m.descripcionProblema,
    Solución: m.solucionImplementada,
    'Ahorro Tiempo (min)': m.ahorroTiempoMin,
    'Ahorro Mensual (CLP)': m.ahorroCostoMensual,
    Progreso: `${m.progreso}%`,
    Estado: m.estado,
    Responsable: m.responsable,
    'Fecha Inicio': m.fechaInicio,
    'Fecha Objetivo': m.fechaObjetivo,
  }));

  const lilaRows = db.estandaresLila.map((l) => ({
    Código: l.codigo,
    Área: l.area || (l.areaId ? areaMap.get(l.areaId) : '') || '',
    Equipo: l.equipo || (l.equipoId ? equipoMap.get(l.equipoId) : '') || '',
    Categoría: l.categoria,
    Actividad: l.actividad,
    'Criterio Estándar': l.criterioEstandar,
    'Método / Herramienta': l.metodoHerramienta,
    Frecuencia: l.frecuencia,
    'Tiempo (min)': l.tiempoMinutos,
    'Seguridad / EPP': l.seguridadEpp,
    Estado: l.activo ? 'Activo' : 'Inactivo',
  }));

  const equiposRows = db.equipos.map((e) => ({
    Código: e.codigo,
    Nombre: e.nombre,
    Área: areaMap.get(e.areaId) || 'Sin área',
    Línea: e.linea,
    Criticidad: e.criticidad,
    Estado: e.estado,
  }));

  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(resumenRows),
    'Resumen Ejecutivo'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(tarjetasRows.length ? tarjetasRows : [{ Mensaje: 'Sin tarjetas' }]),
    'Tarjetas LDA y FDC'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(mejorasRows.length ? mejorasRows : [{ Mensaje: 'Sin mejoras' }]),
    'Mejoras'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(lilaRows.length ? lilaRows : [{ Mensaje: 'Sin estándares' }]),
    'Estándares LILA'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(equiposRows.length ? equiposRows : [{ Mensaje: 'Sin equipos' }]),
    'Áreas y Equipos'
  );

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}_${dateTag}.xlsx`);
}

export function exportSingleTarjetaToExcel(t: TarjetaDemac): void {
  const workbook = XLSX.utils.book_new();
  const lila = normalizeTarjetaLila(t.lila);
  const epp = normalizeEpp(t.epp);
  const ecrs = normalizeEcrsAnalysis(t.ecrs);

  const fichaGeneral = [
    { Campo: 'Código', Valor: t.codigo },
    { Campo: 'Tipo de Tarjeta', Valor: t.tipo },
    { Campo: 'Fecha de Registro', Valor: t.fecha },
    { Campo: 'Área', Valor: t.area || '-' },
    { Campo: 'Línea', Valor: t.linea || '-' },
    { Campo: 'Equipo', Valor: t.equipo || '-' },
    {
      Campo: 'Ubicación',
      Valor:
        t.ubicacion ||
        (t.tipo === 'LDA' ? t.lugarDificilAcceso || '-' : t.ubicacionFuente || '-'),
    },
    { Campo: 'Descripción del Problema', Valor: t.descripcion },
    {
      Campo: 'EPP Requerido',
      Valor:
        [...epp.seleccionados, epp.otrosEpp ? `Otros: ${epp.otrosEpp}` : '']
          .filter(Boolean)
          .join(', ') || 'Sin EPP especificado',
    },
    { Campo: 'Observaciones EPP', Valor: epp.observaciones || '-' },
    {
      Campo: 'Seguridad Operativa',
      Valor:
        [
          t.seguridad?.bloqueoLoto ? 'Requiere Bloqueo LOTO' : '',
          t.seguridad?.equipoDetenido ? 'Requiere Equipo Detenido' : '',
          t.seguridad?.medidasSeguridad || '',
        ]
          .filter(Boolean)
          .join(' · ') || '-',
    },
    { Campo: 'Responsable', Valor: t.responsable || '-' },
    { Campo: 'Fecha de Compromiso', Valor: t.fechaCompromiso || '-' },
    { Campo: 'Estado de la Tarjeta', Valor: t.estado },
    { Campo: 'Fecha de Término', Valor: t.fechaCierre || '-' },
    { Campo: 'Observaciones Generales', Valor: t.observaciones || '-' },
  ];

  const lilaRows: Record<string, string>[] = [];
  if (t.tipo === 'FDC') {
    getFdcCardLilaDisplayList(t).forEach((item) =>
      lilaRows.push({
        Apartado: '02 · Actividades LILA Integradas (FDC)',
        Elemento_Actividad: item,
        Punto_Lugar: t.ubicacion || t.ubicacionFuente || '-',
        Procedimiento_Condición: '-',
        Herramientas: '-',
        Materiales_Lubricante: '-',
        Frecuencia: '-',
        Tiempo_Cantidad: '-',
      })
    );
  }
  lila.limpieza.forEach((l) =>
    lilaRows.push({
      Apartado: 'L – Limpieza',
      Elemento_Actividad: l.actividadLimpieza,
      Punto_Lugar: l.lugarPunto,
      Procedimiento_Condición: l.procedimiento,
      Herramientas: l.herramientasNecesarias,
      Materiales_Lubricante: l.productosMateriales,
      Frecuencia: l.frecuencia,
      Tiempo_Cantidad: l.tiempoEstimado,
    })
  );
  lila.inspeccion.forEach((i) =>
    lilaRows.push({
      Apartado: 'I – Inspección',
      Elemento_Actividad: i.elementoInspeccionar,
      Punto_Lugar: i.puntoInspeccion,
      Procedimiento_Condición: `${i.condicionVerificar} (${i.metodoInspeccion})`,
      Herramientas: i.metodoInspeccion,
      Materiales_Lubricante: '-',
      Frecuencia: i.frecuencia,
      Tiempo_Cantidad: i.tiempoEstimado,
    })
  );
  lila.lubricacion.forEach((lub) =>
    lilaRows.push({
      Apartado: 'L – Lubricación',
      Elemento_Actividad: lub.equipoComponente,
      Punto_Lugar: lub.puntoLubricacion,
      Procedimiento_Condición: '-',
      Herramientas: lub.herramientasNecesarias,
      Materiales_Lubricante: lub.tipoLubricante,
      Frecuencia: lub.frecuencia,
      Tiempo_Cantidad: lub.cantidadRequerida,
    })
  );
  lila.ajuste.forEach((a) =>
    lilaRows.push({
      Apartado: 'A – Ajuste',
      Elemento_Actividad: a.elementoAjuste,
      Punto_Lugar: a.tipoAjuste,
      Procedimiento_Condición: a.procedimiento,
      Herramientas: a.herramientasNecesarias,
      Materiales_Lubricante: '-',
      Frecuencia: a.frecuenciaRevision,
      Tiempo_Cantidad: '-',
    })
  );

  const herramientasRows = (t.herramientasMateriales || []).map((hm) => ({
    Nombre: hm.nombre,
    Tipo: hm.tipo,
    Cantidad: hm.cantidad,
    Observaciones: hm.observaciones,
  }));

  const ecrsRows = ECRS_OPTIONS.filter((opt) => ecrs.seleccionadas.includes(opt.key)).map(
    (opt) => {
      const st = ecrs.estrategias?.[opt.key];
      return {
        Estrategia: opt.title,
        'Problema a Resolver': st?.problemaResolver || '',
        'Acción de Mejora': st?.accionMejora || '',
        'Materiales Necesarios': st?.materialesNecesarios || '',
        Responsable: st?.responsable || '',
        'Tiempo Estimado': st?.tiempoEstimado || '',
        Estado: st?.estado || 'Propuesta',
        Resultado: st?.resultado || '',
      };
    }
  );

  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(fichaGeneral), 'Ficha Tarjeta');
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(lilaRows.length ? lilaRows : [{ Mensaje: 'Sin actividades LILA' }]),
    'LILA Integrado'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(
      herramientasRows.length ? herramientasRows : [{ Mensaje: 'Sin herramientas ni materiales' }]
    ),
    'Herramientas y Materiales'
  );
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.json_to_sheet(ecrsRows.length ? ecrsRows : [{ Mensaje: 'Sin análisis ECRS' }]),
    'Análisis ECRS'
  );

  XLSX.writeFile(workbook, `DEMAC_${t.codigo}_${t.fecha}.xlsx`);
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (str.includes(';') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTarjetasToCsv(
  db: DemacDatabase,
  filenamePrefix = 'DEMAC_Tarjetas_Ariztia'
): void {
  const { areaMap, equipoMap } = getLookupMaps(db);
  const headers = [
    'Código',
    'Tipo',
    'Fecha',
    'Área',
    'Línea',
    'Equipo',
    'Ubicación',
    'Actividades LILA (FDC)',
    'Descripción',
    'LILA Integrado',
    'EPP Requerido',
    'Herramientas / Materiales',
    'Estrategia ECRS',
    'Estado Mejora ECRS',
    'Resultado ECRS',
    'Responsable',
    'Fecha Compromiso',
    'Estado',
    'Fecha Término',
    'Observaciones',
  ];

  const rows = db.tarjetas.map((t) => {
    const ecrsSum = getEcrsCardSummary(t.ecrs);
    const lilaBadges = getLilaShortBadges(t.lila);
    const fdcLilaSummary = t.tipo === 'FDC' ? getFdcCardLilaSummaryText(t) : '';
    const epp = normalizeEpp(t.epp);
    const hmCount = (t.herramientasMateriales || []).filter((i) => i.nombre.trim()).length;

    return [
      t.codigo,
      t.tipo,
      t.fecha,
      t.area || (t.areaId ? areaMap.get(t.areaId) : '') || '',
      t.linea || '',
      t.equipo || (t.equipoId ? equipoMap.get(t.equipoId) : '') || '',
      t.ubicacion || (t.tipo === 'LDA' ? t.lugarDificilAcceso || '' : t.ubicacionFuente || ''),
      fdcLilaSummary,
      t.descripcion,
      t.tipo === 'FDC' ? fdcLilaSummary || lilaBadges.join(', ') : lilaBadges.join(', '),
      [...epp.seleccionados, epp.otrosEpp ? `Otros: ${epp.otrosEpp}` : '']
        .filter(Boolean)
        .join(', '),
      hmCount > 0 ? `${hmCount} ítem(s)` : '',
      ecrsSum.seleccionadas.join(', '),
      ecrsSum.primaryEstado || '',
      ecrsSum.resultadosTexto,
      t.responsable || '',
      t.fechaCompromiso || '',
      t.estado,
      t.fechaCierre || '',
      t.observaciones || '',
    ];
  });

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCsvCell).join(';'), ...rows.map((r) => r.map(escapeCsvCell).join(';'))].join(
      '\r\n'
    );

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
