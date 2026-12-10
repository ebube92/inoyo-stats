import { supabase } from './supabase';
import type {
  ActivityAction,
  ActivityLog,
  ActivityStatType,
  MatchDay,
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
  matchDays: MatchDay[];
  logs: ActivityLog[];
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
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
    matchDays: [],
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
      matchDays: parsed.matchDays ?? [],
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
  matchDays: MatchDay[];
  logs: ActivityLog[];
}> {
  if (!supabase) {
    return readLocalStore();
  }

  const [periodsRes, playersRes, eventsRes, matchDaysRes, appearancesRes, logsRes] =
    await Promise.all([
      supabase.from('periods').select('*').order('start_date', { ascending: false }),
      supabase.from('players').select('*').order('name', { ascending: true }),
      supabase.from('stat_events').select('*').order('created_at', { ascending: false }),
      supabase.from('match_days').select('*').order('match_date', { ascending: false }),
      supabase.from('match_appearances').select('match_day_id, player_id'),
      supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
    ]);

  if (periodsRes.error) throw new Error(periodsRes.error.message);
  if (playersRes.error) throw new Error(playersRes.error.message);
  if (eventsRes.error) throw new Error(eventsRes.error.message);
  if (matchDaysRes.error) throw new Error(matchDaysRes.error.message);
  if (appearancesRes.error) throw new Error(appearancesRes.error.message);
  if (logsRes.error) throw new Error(logsRes.error.message);

  const appearancesByMatch = new Map<string, string[]>();
  for (const row of (appearancesRes.data ?? []) as {
    match_day_id: string;
    player_id: string;
  }[]) {
    const list = appearancesByMatch.get(row.match_day_id) ?? [];
    list.push(row.player_id);
    appearancesByMatch.set(row.match_day_id, list);
  }

  const matchDays: MatchDay[] = (
    (matchDaysRes.data ?? []) as Omit<MatchDay, 'player_ids'>[]
  ).map((md) => ({
    ...md,
    player_ids: appearancesByMatch.get(md.id) ?? [],
  }));

  return {
    periods: (periodsRes.data ?? []) as Period[],
    players: (playersRes.data ?? []) as Player[],
    events: (eventsRes.data ?? []) as StatEvent[],
    matchDays,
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
    store.matchDays = store.matchDays.map((md) => ({
      ...md,
      player_ids: md.player_ids.filter((id) => id !== playerId),
    }));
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
  stat_type: ActivityStatType;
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

export async function saveMatchDay(input: {
  period_id: string;
  match_date: string;
  player_ids: string[];
  actor: string;
}): Promise<{ matchDay: MatchDay | null; removedMatchDayId: string | null; log: ActivityLog }> {
  const uniquePlayerIds = Array.from(new Set(input.player_ids));
  const actor = input.actor.trim() || 'Admin';
  const dateLabel = formatShortDate(input.match_date);

  if (!supabase) {
    const store = readLocalStore();
    const existingIndex = store.matchDays.findIndex(
      (md) => md.period_id === input.period_id && md.match_date === input.match_date
    );
    const existing = existingIndex >= 0 ? store.matchDays[existingIndex] : null;

    if (uniquePlayerIds.length === 0) {
      if (!existing) {
        throw new Error('Select at least one player who played on this day.');
      }
      store.matchDays.splice(existingIndex, 1);
      writeLocalStore(store);
      const log = await recordActivityLog({
        period_id: input.period_id,
        player_name: `${dateLabel} (cleared)`,
        stat_type: 'match',
        action: 'removed',
        actor,
      });
      return { matchDay: null, removedMatchDayId: existing.id, log };
    }

    const matchDay: MatchDay = existing
      ? { ...existing, actor, player_ids: uniquePlayerIds }
      : {
          id: makeId(),
          period_id: input.period_id,
          match_date: input.match_date,
          actor,
          created_at: new Date().toISOString(),
          player_ids: uniquePlayerIds,
        };

    if (existingIndex >= 0) {
      store.matchDays[existingIndex] = matchDay;
    } else {
      store.matchDays.unshift(matchDay);
      store.matchDays.sort((a, b) => b.match_date.localeCompare(a.match_date));
    }
    writeLocalStore(store);

    const log = await recordActivityLog({
      period_id: input.period_id,
      player_name: `${dateLabel} (${uniquePlayerIds.length} ${
        uniquePlayerIds.length === 1 ? 'player' : 'players'
      })`,
      stat_type: 'match',
      action: existing ? 'updated' : 'added',
      actor,
    });

    return { matchDay, removedMatchDayId: null, log };
  }

  // Supabase mode: check if this match_date already exists in this period
  const { data: existingRow, error: findError } = await supabase
    .from('match_days')
    .select('*')
    .eq('period_id', input.period_id)
    .eq('match_date', input.match_date)
    .maybeSingle();

  if (findError) throw new Error(findError.message);

  if (uniquePlayerIds.length === 0) {
    if (!existingRow) {
      throw new Error('Select at least one player who played on this day.');
    }
    const { error: delError } = await supabase
      .from('match_days')
      .delete()
      .eq('id', existingRow.id);
    if (delError) throw new Error(delError.message);

    const log = await recordActivityLog({
      period_id: input.period_id,
      player_name: `${dateLabel} (cleared)`,
      stat_type: 'match',
      action: 'removed',
      actor,
    });
    return { matchDay: null, removedMatchDayId: existingRow.id as string, log };
  }

  let matchDayRow: Omit<MatchDay, 'player_ids'>;
  if (existingRow) {
    const { data: updated, error: updateErr } = await supabase
      .from('match_days')
      .update({ actor })
      .eq('id', existingRow.id)
      .select()
      .single();
    if (updateErr) throw new Error(updateErr.message);
    matchDayRow = updated as Omit<MatchDay, 'player_ids'>;

    const { error: clearErr } = await supabase
      .from('match_appearances')
      .delete()
      .eq('match_day_id', matchDayRow.id);
    if (clearErr) throw new Error(clearErr.message);
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from('match_days')
      .insert({
        period_id: input.period_id,
        match_date: input.match_date,
        actor,
      })
      .select()
      .single();
    if (insertErr) throw new Error(insertErr.message);
    matchDayRow = inserted as Omit<MatchDay, 'player_ids'>;
  }

  const { error: appInsertErr } = await supabase.from('match_appearances').insert(
    uniquePlayerIds.map((player_id) => ({
      match_day_id: matchDayRow.id,
      player_id,
    }))
  );
  if (appInsertErr) throw new Error(appInsertErr.message);

  const log = await recordActivityLog({
    period_id: input.period_id,
    player_name: `${dateLabel} (${uniquePlayerIds.length} ${
      uniquePlayerIds.length === 1 ? 'player' : 'players'
    })`,
    stat_type: 'match',
    action: existingRow ? 'updated' : 'added',
    actor,
  });

  return {
    matchDay: { ...matchDayRow, player_ids: uniquePlayerIds },
    removedMatchDayId: null,
    log,
  };
}
