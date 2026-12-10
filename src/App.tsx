import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Calendar,
  CalendarCheck,
  Cloud,
  CloudOff,
  Crown,
  Footprints,
  Lock,
  Plus,
  RotateCcw,
  Target,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import { isSupabaseConfigured } from './lib/supabase';
import {
  addStatEvent,
  createPeriod,
  createPlayer,
  deletePlayer,
  deleteStatEvent,
  fetchAllData,
  saveMatchDay,
} from './lib/statsService';
import type { ActivityLog, MatchDay, Period, Player, StatEvent, StatType } from './types';
import { NewPeriodModal } from './components/NewPeriodModal';
import { StatsTable, type PlayerRow } from './components/StatsTable';
import { PinUnlockModal } from './components/PinUnlockModal';
import { ActivityLogPanel } from './components/ActivityLogPanel';
import { LogMatchModal } from './components/LogMatchModal';

const SESSION_UNLOCK_KEY = 'inoyo_stats_unlocked_v1';
const SESSION_EDITOR_KEY = 'inoyo_stats_editor_v1';

interface UndoToast {
  eventId: string;
  periodId: string;
  playerName: string;
  type: StatType;
}

function formatDateRange(period: Period): string {
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };
  if (period.end_date) {
    return `${fmt(period.start_date)} – ${fmt(period.end_date)}`;
  }
  return `Since ${fmt(period.start_date)}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<StatType>('goal');
  const [periods, setPeriods] = useState<Period[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [events, setEvents] = useState<StatEvent[]>([]);
  const [matchDays, setMatchDays] = useState<MatchDay[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [editorName, setEditorName] = useState<string>(() => {
    try {
      return sessionStorage.getItem(SESSION_EDITOR_KEY) ?? '';
    } catch {
      return '';
    }
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newPlayerName, setNewPlayerName] = useState('');
  const [addingPlayer, setAddingPlayer] = useState(false);
  const [busyPlayerId, setBusyPlayerId] = useState<string | null>(null);
  const [isPeriodModalOpen, setIsPeriodModalOpen] = useState(false);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [toast, setToast] = useState<UndoToast | null>(null);

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setLoading(true);
        const data = await fetchAllData();
        if (!mounted) return;
        setPeriods(data.periods);
        setPlayers(data.players);
        setEvents(data.events);
        setMatchDays(data.matchDays);
        setLogs(data.logs);
        if (data.periods.length > 0) {
          setSelectedPeriodId(data.periods[0].id);
        }
      } catch (err) {
        if (!mounted) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Could not load stats. Check your Supabase connection.'
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  function handleUnlock(name: string) {
    setIsUnlocked(true);
    setEditorName(name);
    try {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
      sessionStorage.setItem(SESSION_EDITOR_KEY, name);
    } catch {
      // Ignore storage errors
    }
  }

  function handleLock() {
    setIsUnlocked(false);
    setToast(null);
    try {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  const activePeriod = useMemo(
    () => periods.find((p) => p.id === selectedPeriodId) ?? null,
    [periods, selectedPeriodId]
  );

  const periodEvents = useMemo(
    () => events.filter((e) => e.period_id === selectedPeriodId && e.type === activeTab),
    [events, selectedPeriodId, activeTab]
  );

  const periodMatchDays = useMemo(
    () =>
      matchDays
        .filter((md) => md.period_id === selectedPeriodId)
        .sort((a, b) => b.match_date.localeCompare(a.match_date)),
    [matchDays, selectedPeriodId]
  );

  const periodLogs = useMemo(
    () => logs.filter((l) => l.period_id === selectedPeriodId),
    [logs, selectedPeriodId]
  );

  const rows: PlayerRow[] = useMemo(() => {
    const countMap = new Map<string, number>();
    const latestEventMap = new Map<string, string>();
    const gamesPlayedMap = new Map<string, number>();

    for (const ev of periodEvents) {
      countMap.set(ev.player_id, (countMap.get(ev.player_id) ?? 0) + 1);
      if (!latestEventMap.has(ev.player_id)) {
        latestEventMap.set(ev.player_id, ev.id);
      }
    }

    for (const md of periodMatchDays) {
      for (const pid of md.player_ids) {
        gamesPlayedMap.set(pid, (gamesPlayedMap.get(pid) ?? 0) + 1);
      }
    }

    return players
      .map((player) => ({
        player,
        count: countMap.get(player.id) ?? 0,
        gamesPlayed: gamesPlayedMap.get(player.id) ?? 0,
        latestEventId: latestEventMap.get(player.id) ?? null,
      }))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if (b.gamesPlayed !== a.gamesPlayed) return b.gamesPlayed - a.gamesPlayed;
        return a.player.name.localeCompare(b.player.name);
      });
  }, [players, periodEvents, periodMatchDays]);

  const totalCount = periodEvents.length;
  const topLeader = rows.length > 0 && rows[0].count > 0 ? rows[0] : null;

  async function handleAddPlayer(e: FormEvent) {
    e.preventDefault();
    if (!isUnlocked || !newPlayerName.trim()) return;
    setError(null);
    setAddingPlayer(true);
    try {
      const created = await createPlayer(newPlayerName);
      setPlayers((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setNewPlayerName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add player.');
    } finally {
      setAddingPlayer(false);
    }
  }

  async function handleAddStat(player: Player) {
    if (!isUnlocked || !selectedPeriodId) return;
    setError(null);
    setBusyPlayerId(player.id);
    try {
      const { event, log } = await addStatEvent({
        player_id: player.id,
        player_name: player.name,
        period_id: selectedPeriodId,
        type: activeTab,
        actor: editorName || 'Admin',
      });
      setEvents((prev) => [event, ...prev]);
      setLogs((prev) => [log, ...prev]);
      setToast({
        eventId: event.id,
        periodId: selectedPeriodId,
        playerName: player.name,
        type: activeTab,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to record stat.');
    } finally {
      setBusyPlayerId(null);
    }
  }

  async function handleRemoveLatestStat(player: Player, eventId: string) {
    if (!isUnlocked || !selectedPeriodId) return;
    setError(null);
    setBusyPlayerId(player.id);
    try {
      const log = await deleteStatEvent({
        eventId,
        period_id: selectedPeriodId,
        player_name: player.name,
        type: activeTab,
        actor: editorName || 'Admin',
      });
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      setLogs((prev) => [log, ...prev]);
      if (toast?.eventId === eventId) setToast(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove stat.');
    } finally {
      setBusyPlayerId(null);
    }
  }

  async function handleUndoToast() {
    if (!toast || !isUnlocked) return;
    const currentToast = toast;
    setToast(null);
    try {
      const log = await deleteStatEvent({
        eventId: currentToast.eventId,
        period_id: currentToast.periodId,
        player_name: currentToast.playerName,
        type: currentToast.type,
        actor: editorName || 'Admin',
      });
      setEvents((prev) => prev.filter((e) => e.id !== currentToast.eventId));
      setLogs((prev) => [log, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to undo.');
    }
  }

  async function handleDeletePlayer(player: Player) {
    if (!isUnlocked) return;
    const confirmed = window.confirm(
      `Remove ${player.name} and all their recorded stats?`
    );
    if (!confirmed) return;
    setError(null);
    setBusyPlayerId(player.id);
    try {
      await deletePlayer(player.id);
      setPlayers((prev) => prev.filter((p) => p.id !== player.id));
      setEvents((prev) => prev.filter((e) => e.player_id !== player.id));
      setMatchDays((prev) =>
        prev.map((md) => ({
          ...md,
          player_ids: md.player_ids.filter((id) => id !== player.id),
        }))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove player.');
    } finally {
      setBusyPlayerId(null);
    }
  }

  async function handleCreatePeriod(input: {
    name: string;
    start_date: string;
    end_date: string | null;
  }) {
    if (!isUnlocked) return;
    const created = await createPeriod(input);
    setPeriods((prev) => [created, ...prev]);
    setSelectedPeriodId(created.id);
  }

  async function handleSaveMatchDay(input: {
    match_date: string;
    player_ids: string[];
  }) {
    if (!isUnlocked || !selectedPeriodId) return;
    const { matchDay, removedMatchDayId, log } = await saveMatchDay({
      period_id: selectedPeriodId,
      match_date: input.match_date,
      player_ids: input.player_ids,
      actor: editorName || 'Admin',
    });

    if (removedMatchDayId) {
      setMatchDays((prev) => prev.filter((md) => md.id !== removedMatchDayId));
    } else if (matchDay) {
      setMatchDays((prev) => {
        const exists = prev.some((md) => md.id === matchDay.id);
        if (exists) {
          return prev.map((md) => (md.id === matchDay.id ? matchDay : md));
        }
        return [matchDay, ...prev];
      });
    }
    setLogs((prev) => [log, ...prev]);
  }

  const isGoals = activeTab === 'goal';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Subtle pitch glow */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-72 bg-gradient-to-b from-emerald-500/10 via-slate-950/0 to-transparent" />

      <div className="relative mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {/* Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-slate-950 shadow-lg shadow-emerald-500/20">
              <Target className="h-6 w-6 stroke-[2.25]" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Inoyo Stats</h1>
              <p className="text-xs text-slate-400">Squad goals & assists tracker</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                isSupabaseConfigured
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {isSupabaseConfigured ? (
                <>
                  <Cloud className="h-3.5 w-3.5" />
                  <span>Supabase</span>
                </>
              ) : (
                <>
                  <CloudOff className="h-3.5 w-3.5" />
                  <span>Local Mode</span>
                </>
              )}
            </div>

            {isUnlocked ? (
              <button
                type="button"
                onClick={handleLock}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>{editorName || 'Admin'} · Lock</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsPinModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                <span>Unlock to Edit</span>
              </button>
            )}
          </div>
        </header>

        {/* Period Selector */}
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300">
              <Calendar className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor="period-select" className="sr-only">
                Select tracking period
              </label>
              <select
                id="period-select"
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value)}
                disabled={periods.length === 0}
                className="w-full cursor-pointer truncate bg-transparent text-sm font-semibold text-white outline-none"
              >
                {periods.map((period) => (
                  <option key={period.id} value={period.id} className="bg-slate-900 text-white">
                    {period.name}
                  </option>
                ))}
              </select>
              {activePeriod && (
                <p className="truncate text-xs text-slate-400">
                  {formatDateRange(activePeriod)} · {periodMatchDays.length}{' '}
                  {periodMatchDays.length === 1 ? 'match day' : 'match days'}
                </p>
              )}
            </div>
          </div>

          {isUnlocked && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMatchModalOpen(true)}
                disabled={!selectedPeriodId}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-violet-400 disabled:opacity-40"
              >
                <CalendarCheck className="h-3.5 w-3.5" />
                Log Match Day
              </button>

              <button
                type="button"
                onClick={() => setIsPeriodModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                New Period
              </button>
            </div>
          )}
        </section>

        {/* Two Main Tabs: Goals & Assists */}
        <div
          role="tablist"
          aria-label="Stat categories"
          className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-slate-800 bg-slate-900/80 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={isGoals}
            onClick={() => setActiveTab('goal')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              isGoals
                ? 'bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/20'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            <Target className="h-4 w-4" />
            <span>Goals</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={!isGoals}
            onClick={() => setActiveTab('assist')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              !isGoals
                ? 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/20'
                : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
            }`}
          >
            <Footprints className="h-4 w-4" />
            <span>Assists</span>
          </button>
        </div>

        {/* Summary KPI Strip */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
            <p className="text-xs font-medium text-slate-400">
              Total {isGoals ? 'Goals' : 'Assists'}
            </p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">{totalCount}</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
            <p className="flex items-center gap-1 text-xs font-medium text-slate-400">
              <Crown className="h-3.5 w-3.5 text-amber-400" />
              Leader
            </p>
            <p className="mt-1 truncate text-base font-bold text-white sm:text-lg">
              {topLeader ? topLeader.player.name : '—'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-3.5">
            <p className="flex items-center gap-1 text-xs font-medium text-slate-400">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Players
            </p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">{players.length}</p>
          </div>
        </div>

        {/* Add Player Form (only visible when unlocked) */}
        {isUnlocked ? (
          <form onSubmit={handleAddPlayer} className="mb-5 flex gap-2">
            <input
              type="text"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              placeholder="Add a player name..."
              className="flex-1 rounded-xl border border-slate-800 bg-slate-900/80 px-4 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            <button
              type="submit"
              disabled={addingPlayer || !newPlayerName.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <UserPlus className="h-4 w-4" />
              <span>Add</span>
            </button>
          </form>
        ) : (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/40 px-4 py-2.5 text-xs text-slate-400">
            <span className="flex items-center gap-2">
              <Lock className="h-3.5 w-3.5 text-slate-500" />
              View-only mode. Only stat-keepers with the PIN can log changes.
            </span>
            <button
              type="button"
              onClick={() => setIsPinModalOpen(true)}
              className="shrink-0 font-semibold text-emerald-400 transition hover:text-emerald-300"
            >
              Unlock
            </button>
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {/* Main Table */}
        {loading ? (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-12 text-center text-sm text-slate-400">
            Loading stats...
          </div>
        ) : (
          <StatsTable
            type={activeTab}
            rows={rows}
            canEdit={isUnlocked}
            busyPlayerId={busyPlayerId}
            onAddStat={handleAddStat}
            onRemoveLatestStat={handleRemoveLatestStat}
            onDeletePlayer={handleDeletePlayer}
          />
        )}

        {/* Timestamped Activity Log (visible to everyone for transparency) */}
        {!loading && activePeriod && (
          <ActivityLogPanel logs={periodLogs} periodName={activePeriod.name} />
        )}
      </div>

      {/* Undo Toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-sm text-slate-100 shadow-2xl backdrop-blur">
          <span>
            +1 {toast.type} for <strong className="text-white">{toast.playerName}</strong>
          </span>
          <button
            type="button"
            onClick={handleUndoToast}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-slate-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Undo
          </button>
        </div>
      )}

      {/* New Period Modal */}
      <NewPeriodModal
        isOpen={isPeriodModalOpen}
        onClose={() => setIsPeriodModalOpen(false)}
        onCreate={handleCreatePeriod}
      />

      {/* PIN Unlock Modal */}
      <PinUnlockModal
        isOpen={isPinModalOpen}
        initialName={editorName}
        onClose={() => setIsPinModalOpen(false)}
        onUnlock={handleUnlock}
      />

      {/* Log Match Day Modal */}
      <LogMatchModal
        isOpen={isMatchModalOpen}
        players={players}
        periodMatchDays={periodMatchDays}
        onClose={() => setIsMatchModalOpen(false)}
        onSave={handleSaveMatchDay}
      />
    </div>
  );
}
