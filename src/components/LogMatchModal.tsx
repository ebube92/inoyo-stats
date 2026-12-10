import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck, Check, Copy, Search, X } from 'lucide-react';
import type { MatchDay, Player } from '../types';

interface LogMatchModalProps {
  isOpen: boolean;
  players: Player[];
  periodMatchDays: MatchDay[];
  onClose: () => void;
  onSave: (input: { match_date: string; player_ids: string[] }) => Promise<void>;
}

function getLocalTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function LogMatchModal({
  isOpen,
  players,
  periodMatchDays,
  onClose,
  onSave,
}: LogMatchModalProps) {
  const [matchDate, setMatchDate] = useState(getLocalTodayIso);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const existingForDate = useMemo(
    () => periodMatchDays.find((md) => md.match_date === matchDate) ?? null,
    [periodMatchDays, matchDate]
  );

  const lastMatchDay = useMemo(() => {
    const otherMatches = periodMatchDays.filter((md) => md.match_date !== matchDate);
    return otherMatches.length > 0 ? otherMatches[0] : null;
  }, [periodMatchDays, matchDate]);

  useEffect(() => {
    if (!isOpen) return;
    setMatchDate(getLocalTodayIso());
    setSearch('');
    setError(null);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (existingForDate) {
      setSelectedIds(new Set(existingForDate.player_ids));
    } else {
      setSelectedIds(new Set());
    }
    setError(null);
  }, [isOpen, existingForDate]);

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return players;
    return players.filter((p) => p.name.toLowerCase().includes(q));
  }, [players, search]);

  if (!isOpen) return null;

  function togglePlayer(playerId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(playerId)) {
        next.delete(playerId);
      } else {
        next.add(playerId);
      }
      return next;
    });
  }

  function handleSelectAll() {
    setSelectedIds(new Set(players.map((p) => p.id)));
  }

  function handleClearAll() {
    setSelectedIds(new Set());
  }

  function handleCopyLastMatch() {
    if (!lastMatchDay) return;
    const validIds = new Set(players.map((p) => p.id));
    setSelectedIds(new Set(lastMatchDay.player_ids.filter((id) => validIds.has(id))));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedIds.size === 0 && !existingForDate) {
      setError('Tap at least one player who played on this day.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave({
        match_date: matchDate,
        player_ids: Array.from(selectedIds),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save match day.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-500/15 text-violet-400">
              <CalendarCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Log Match Day</h2>
              <p className="text-xs text-slate-400">
                1 day = 1 game played per selected player
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col gap-4">
          {/* Date Picker + Status */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-[170px] flex-1">
              <label
                htmlFor="match-date"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Match Date
              </label>
              <input
                id="match-date"
                type="date"
                value={matchDate}
                onChange={(e) => setMatchDate(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20"
              />
            </div>

            {existingForDate && (
              <span className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-xs font-medium text-violet-200">
                Editing saved day ({existingForDate.player_ids.length} players)
              </span>
            )}
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {lastMatchDay && (
              <button
                type="button"
                onClick={handleCopyLastMatch}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/20"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy Last Match ({lastMatchDay.player_ids.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleSelectAll}
              disabled={players.length === 0}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              disabled={selectedIds.size === 0}
              className="rounded-lg border border-slate-800 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-slate-200 disabled:opacity-40"
            >
              Clear
            </button>
            <span className="ml-auto text-xs font-semibold text-slate-300 tabular-nums">
              {selectedIds.size} / {players.length} selected
            </span>
          </div>

          {/* Search Filter (when squad grows) */}
          {players.length > 6 && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter players..."
                className="w-full rounded-xl border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-violet-500"
              />
            </div>
          )}

          {/* Tap-to-Toggle Player Pill Grid */}
          {players.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-sm text-slate-400">
              Add players to the squad first before logging a match day.
            </p>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filteredPlayers.map((player) => {
                  const selected = selectedIds.has(player.id);
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => togglePlayer(player.id)}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition active:scale-[0.98] ${
                        selected
                          ? 'border-violet-400/60 bg-violet-500/20 text-white shadow-sm shadow-violet-500/10'
                          : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="truncate">{player.name}</span>
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          selected
                            ? 'border-violet-400 bg-violet-400 text-slate-950'
                            : 'border-slate-700 bg-slate-900'
                        }`}
                      >
                        {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      </span>
                    </button>
                  );
                })}
              </div>
              {filteredPlayers.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-500">
                  No players match "{search}".
                </p>
              )}
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || players.length === 0}
              className="rounded-xl bg-violet-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : existingForDate && selectedIds.size === 0
                  ? 'Clear Match Day'
                  : existingForDate
                    ? `Update Match (${selectedIds.size})`
                    : `Save Match (${selectedIds.size})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
