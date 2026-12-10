import { supabase } from './supabase';
import type {
  ActivityAction,
  ActivityLog,
  Period,
  Player,
  StatEvent,
  StatType,
} from '../types';

const STORAGE_KEY = 'inoyo_stats_local_v1';

interface LocalStore {
  periods: Period[];
  players: Player[];
  events: StatEvent[];
  logs: ActivityLog[];
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getDefaultStore(): LocalStore {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const periodId = makeId();
  return {
    periods: [
      {
        id: periodId,
        name: 'Current Season',
        start_date: today,
        end_date: null,
        created_at: now,
      },
    ],
    players: [],
    events: [],
    logs: [],
  };
}

function readLocalStore(): LocalStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getDefaultStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    if (!parsed.periods || parsed.periods.length === 0) {
      const initial = getDefaultStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return {
      periods: parsed.periods,
      players: parsed.players ?? [],
      events: parsed.events ?? [],
      logs: parsed.logs ?? [],
    };
  } catch {
    return getDefaultStore();
  }
}

function writeLocalStore(store: LocalStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export async function fetchAllData(): Promise<{
  periods: Period[];
  players: Player[];
  events: StatEvent[];
  logs: ActivityLog[];
}> {
  if (!supabase) {
    return readLocalStore();
  }

  const [periodsRes, playersRes, eventsRes, logsRes] = await Promise.all([
    supabase.from('periods').select('*').order('start_date', { ascending: false }),
    supabase.from('players').select('*').order('name', { ascending: true }),
    supabase.from('stat_events').select('*').order('created_at', { ascending: false }),
    supabase
      .from('activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
  ]);

  if (periodsRes.error) throw new Error(periodsRes.error.message);
  if (playersRes.error) throw new Error(playersRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);

  return {
    periods: (periodsRes.data ?? []) as Period[],
    players: (playersRes.data ?? []) as Player[],
    events: (eventsRes.data ?? []) as StatEvent[],
    logs: (logsRes.data ?? []) as ActivityLog[],
  };
}

export async function createPlayer(name: string): Promise<Player> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Player name cannot be empty.');

  if (!supabase) {
    const store = readLocalStore();
    const exists = store.players.some(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) throw new Error(`${trimmed} is already in the squad.`);
    const player: Player = {
      id: makeId(),
      name: trimmed,
      created_at: new Date().toISOString(),
    };
    store.players.push(player);
    store.players.sort((a, b) => a.name.localeCompare(b.name));
    writeLocalStore(store);
    return player;
  }

  const { data, error } = await supabase
    .from('players')
    .insert({ name: trimmed })
    .select()
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`${trimmed} is already in the squad.`);
    }
    throw new Error(error.message);
  }
  return data as Player;
}

export async function deletePlayer(playerId: string): Promise<void> {
  if (!supabase) {
    const store = readLocalStore();
    store.players = store.players.filter((p) => p.id !== playerId);
    store.events = store.events.filter((e) => e.player_id !== playerId);
    writeLocalStore(store);
    return;
  }

  const { error } = await supabase.from('players').delete().eq('id', playerId);
  if (error) throw new Error(error.message);
}

export async function createPeriod(input: {
  name: string;
  start_date: string;
  end_date: string | null;
}): Promise<Period> {
  const trimmed = input.name.trim();
  if (!trimmed) throw new Error('Period name cannot be empty.');

  if (!supabase) {
    const store = readLocalStore();
    const period: Period = {
      id: makeId(),
      name: trimmed,
      start_date: input.start_date,
      end_date: input.end_date || null,
      created_at: new Date().toISOString(),
    };
    store.periods.unshift(period);
    writeLocalStore(store);
    return period;
  }

  const { data, error } = await supabase
    .from('periods')
    .insert({
      name: trimmed,
      start_date: input.start_date,
      end_date: input.end_date || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Period;
}

async function recordActivityLog(input: {
  period_id: string;
  player_name: string;
  stat_type: StatType;
  action: ActivityAction;
  actor: string;
}): Promise<ActivityLog> {
  const actor = input.actor.trim() || 'Admin';

  if (!supabase) {
    const store = readLocalStore();
    const log: ActivityLog = {
      id: makeId(),
      period_id: input.period_id,
      player_name: input.player_name,
      stat_type: input.stat_type,
      action: input.action,
      actor,
      created_at: new Date().toISOString(),
    };
    store.logs.unshift(log);
    writeLocalStore(store);
    return log;
  }

  const { data, error } = await supabase
    .from('activity_logs')
    .insert({
      period_id: input.period_id,
      player_name: input.player_name,
      stat_type: input.stat_type,
      action: input.action,
      actor,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as ActivityLog;
}

export async function addStatEvent(input: {
  player_id: string;
  player_name: string;
  period_id: string;
  type: StatType;
  actor: string;
}): Promise<{ event: StatEvent; log: ActivityLog }> {
  if (!supabase) {
    const store = readLocalStore();
    const event: StatEvent = {
      id: makeId(),
      player_id: input.player_id,
      period_id: input.period_id,
      type: input.type,
      created_at: new Date().toISOString(),
    };
    store.events.unshift(event);
    writeLocalStore(store);

    const log = await recordActivityLog({
      period_id: input.period_id,
      player_name: input.player_name,
      stat_type: input.type,
      action: 'added',
      actor: input.actor,
    });
    return { event, log };
  }

  const { data, error } = await supabase
    .from('stat_events')
    .insert({
      player_id: input.player_id,
      period_id: input.period_id,
      type: input.type,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  const log = await recordActivityLog({
    period_id: input.period_id,
    player_name: input.player_name,
    stat_type: input.type,
    action: 'added',
    actor: input.actor,
  });

  return { event: data as StatEvent, log };
}

export async function deleteStatEvent(input: {
  eventId: string;
  period_id: string;
  player_name: string;
  type: StatType;
  actor: string;
}): Promise<ActivityLog> {
  if (!supabase) {
    const store = readLocalStore();
    store.events = store.events.filter((e) => e.id !== input.eventId);
    writeLocalStore(store);

    return recordActivityLog({
      period_id: input.period_id,
      player_name: input.player_name,
      stat_type: input.type,
      action: 'removed',
      actor: input.actor,
    });
  }

  const { error } = await supabase
    .from('stat_events')
    .delete()
    .eq('id', input.eventId);
  if (error) throw new Error(error.message);

  return recordActivityLog({
    period_id: input.period_id,
    player_name: input.player_name,
    stat_type: input.type,
    action: 'removed',
    actor: input.actor,
  });
}
