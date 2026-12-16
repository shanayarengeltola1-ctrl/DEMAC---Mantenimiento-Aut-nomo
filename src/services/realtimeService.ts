import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { DemacDatabase, SyncConnectionStatus } from '../types/demac';
import { createSupabaseInstance, getSavedSupabaseConfig, isSupabaseConfigured } from './supabaseClient';
import {
  mapRowToArea,
  mapRowToEjecucionLila,
  mapRowToEquipo,
  mapRowToEstandarLila,
  mapRowToMejora,
  mapRowToTarjeta,
} from './storageService';

export type DemacRealtimeTable =
  | 'demac_tarjetas'
  | 'demac_areas'
  | 'demac_equipos'
  | 'demac_mejoras'
  | 'demac_lila_estandares'
  | 'demac_lila_ejecuciones';

const REALTIME_TABLES: DemacRealtimeTable[] = [
  'demac_tarjetas',
  'demac_areas',
  'demac_equipos',
  'demac_mejoras',
  'demac_lila_estandares',
  'demac_lila_ejecuciones',
];

function upsertById<T extends { id: string }>(items: T[], nextItem: T, prependNew = false): T[] {
  const index = items.findIndex((item) => item.id === nextItem.id);
  if (index >= 0) {
    const updated = [...items];
    updated[index] = nextItem;
    return updated;
  }
  return prependNew ? [nextItem, ...items] : [...items, nextItem];
}

function removeById<T extends { id: string }>(items: T[], targetId: string): T[] {
  if (!targetId) return items;
  if (!items.some((item) => item.id === targetId)) return items;
  return items.filter((item) => item.id !== targetId);
}

export function applyRealtimePayloadToDatabase(
  prev: DemacDatabase,
  table: DemacRealtimeTable,
  payload: RealtimePostgresChangesPayload<Record<string, unknown>>
): DemacDatabase {
  const eventType = payload.eventType;
  const newRow = (payload.new || {}) as Record<string, unknown>;
  const oldRow = (payload.old || {}) as Record<string, unknown>;

  const areaMap = new Map(prev.areas.map((a) => [a.id, a.nombre]));
  const eqMap = new Map(prev.equipos.map((e) => [e.id, e.nombre]));

  if (table === 'demac_tarjetas') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        tarjetas: removeById(prev.tarjetas, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToTarjeta(newRow, areaMap, eqMap);
    const nextTarjetas = upsertById(prev.tarjetas, mapped, true).sort(
      (a, b) => b.fecha.localeCompare(a.fecha) || b.codigo.localeCompare(a.codigo)
    );
    return {
      ...prev,
      tarjetas: nextTarjetas,
    };
  }

  if (table === 'demac_areas') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        areas: removeById(prev.areas, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToArea(newRow);
    const nextAreas = upsertById(prev.areas, mapped).sort((a, b) =>
      a.codigo.localeCompare(b.codigo)
    );
    return {
      ...prev,
      areas: nextAreas,
    };
  }

  if (table === 'demac_equipos') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        equipos: removeById(prev.equipos, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToEquipo(newRow);
    const nextEquipos = upsertById(prev.equipos, mapped).sort((a, b) =>
      a.codigo.localeCompare(b.codigo)
    );
    return {
      ...prev,
      equipos: nextEquipos,
    };
  }

  if (table === 'demac_mejoras') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        mejoras: removeById(prev.mejoras, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToMejora(newRow, areaMap, eqMap);
    const nextMejoras = upsertById(prev.mejoras, mapped).sort((a, b) =>
      a.codigo.localeCompare(b.codigo)
    );
    return {
      ...prev,
      mejoras: nextMejoras,
    };
  }

  if (table === 'demac_lila_estandares') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        estandaresLila: removeById(prev.estandaresLila, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToEstandarLila(newRow, areaMap, eqMap);
    const nextEstandares = upsertById(prev.estandaresLila, mapped).sort((a, b) =>
      a.codigo.localeCompare(b.codigo)
    );
    return {
      ...prev,
      estandaresLila: nextEstandares,
    };
  }

  if (table === 'demac_lila_ejecuciones') {
    if (eventType === 'DELETE') {
      const deletedId = String(oldRow.id || '');
      return {
        ...prev,
        ejecucionesLila: removeById(prev.ejecucionesLila, deletedId),
      };
    }
    if (!newRow.id) return prev;
    const mapped = mapRowToEjecucionLila(newRow);
    const nextEjecuciones = upsertById(prev.ejecucionesLila, mapped, true).sort((a, b) =>
      b.fecha.localeCompare(a.fecha)
    );
    return {
      ...prev,
      ejecucionesLila: nextEjecuciones,
    };
  }

  return prev;
}

export interface RealtimeSubscriptionCallbacks {
  onChange: (
    table: DemacRealtimeTable,
    payload: RealtimePostgresChangesPayload<Record<string, unknown>>
  ) => void;
  onStatusChange: (status: SyncConnectionStatus) => void;
  onReconnect: () => void;
}

export function subscribeDemacRealtime(callbacks: RealtimeSubscriptionCallbacks): () => void {
  const cfg = getSavedSupabaseConfig();
  if (!isSupabaseConfigured(cfg)) {
    callbacks.onStatusChange('local');
    return () => {};
  }

  const client = createSupabaseInstance(cfg);
  if (!client) {
    callbacks.onStatusChange('offline');
    return () => {};
  }

  let disposed = false;
  let hadSubscribedOnce = false;
  let wasDisconnected = false;

  callbacks.onStatusChange('syncing');

  let channel = client.channel(`demac_realtime_sync_${Date.now()}`);

  for (const table of REALTIME_TABLES) {
    channel = channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
      },
      (payload) => {
        if (disposed) return;
        callbacks.onChange(table, payload as RealtimePostgresChangesPayload<Record<string, unknown>>);
      }
    );
  }

  channel.subscribe((status) => {
    if (disposed) return;

    if (status === 'SUBSCRIBED') {
      if (hadSubscribedOnce && wasDisconnected) {
        wasDisconnected = false;
        callbacks.onStatusChange('syncing');
        callbacks.onReconnect();
      } else {
        hadSubscribedOnce = true;
        wasDisconnected = false;
        callbacks.onStatusChange('connected');
      }
    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
      wasDisconnected = true;
      callbacks.onStatusChange('offline');
    }
  });

  return () => {
    disposed = true;
    void client.removeChannel(channel);
  };
}
