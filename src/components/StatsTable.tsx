import { Minus, Plus, Trash2, Trophy } from 'lucide-react';
import type { Player, StatType } from '../types';

export interface PlayerRow {
  player: Player;
  count: number;
  gamesPlayed: number;
  latestEventId: string | null;
}

interface StatsTableProps {
  type: StatType;
  rows: PlayerRow[];
  canEdit: boolean;
  busyPlayerId: string | null;
  onAddStat: (player: Player) => void;
  onRemoveLatestStat: (player: Player, eventId: string) => void;
  onDeletePlayer: (player: Player) => void;
}

export function StatsTable({
  type,
  rows,
  canEdit,
  busyPlayerId,
  onAddStat,
  onRemoveLatestStat,
  onDeletePlayer,
}: StatsTableProps) {
  const isGoals = type === 'goal';
  const label = isGoals ? 'Goals' : 'Assists';
  const singular = isGoals ? 'Goal' : 'Assist';

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-14 text-center">
        <div
          className={`mb-3 flex h-12 w-12 items-center justify-center rounded-full ${
            isGoals ? 'bg-emerald-500/10 text-emerald-400' : 'bg-sky-500/10 text-sky-400'
          }`}
        >
          <Trophy className="h-6 w-6" />
        </div>
        <h3 className="text-base font-semibold text-white">No players yet</h3>
        <p className="mt-1 max-w-xs text-sm text-slate-400">
          {canEdit
            ? `Add your friends above to start tracking ${label.toLowerCase()} for this period.`
            : `No players have been added for this period yet.`}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 shadow-xl">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/90 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <th className="w-12 py-3.5 pl-4 pr-2">#</th>
              <th className="px-3 py-3.5">Player</th>
              <th className="w-16 px-2 py-3.5 text-center" title="Games Played">
                GP
              </th>
              <th className="w-24 px-3 py-3.5 text-center">{label}</th>
              {canEdit && <th className="py-3.5 pl-2 pr-4 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {rows.map((row, idx) => {
              const rank = idx + 1;
              const isBusy = busyPlayerId === row.player.id;
              const perGame =
                row.gamesPlayed > 0 ? (row.count / row.gamesPlayed).toFixed(2) : null;

              let rankBadge = (
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800/80 text-xs font-semibold text-slate-400 tabular-nums">
                  {rank}
                </span>
              );

              if (row.count > 0 && rank === 1) {
                rankBadge = (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30 tabular-nums">
                    1
                  </span>
                );
              } else if (row.count > 0 && rank === 2) {
                rankBadge = (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-300/15 text-xs font-bold text-slate-200 ring-1 ring-slate-300/25 tabular-nums">
                    2
                  </span>
                );
              } else if (row.count > 0 && rank === 3) {
                rankBadge = (
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-orange-400/15 text-xs font-bold text-orange-300 ring-1 ring-orange-400/25 tabular-nums">
                    3
                  </span>
                );
              }

              return (
                <tr
                  key={row.player.id}
                  className="group transition hover:bg-slate-800/40"
                >
                  <td className="py-3.5 pl-4 pr-2">{rankBadge}</td>
                  <td className="px-3 py-3.5">
                    <span className="font-medium text-slate-100">{row.player.name}</span>
                  </td>
                  <td className="px-2 py-3.5 text-center">
                    <span className="inline-block min-w-[2rem] rounded-lg bg-slate-800/70 px-2 py-1 text-sm font-semibold text-slate-300 tabular-nums">
                      {row.gamesPlayed}
                    </span>
                  </td>
                  <td className="px-3 py-3.5 text-center">
                    <div className="inline-flex flex-col items-center">
                      <span
                        className={`inline-block min-w-[2.25rem] rounded-lg px-2.5 py-1 text-base font-bold tabular-nums ${
                          row.count > 0
                            ? isGoals
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-sky-500/15 text-sky-300'
                            : 'bg-slate-800/60 text-slate-500'
                        }`}
                      >
                        {row.count}
                      </span>
                      {perGame && (
                        <span className="mt-0.5 text-[10px] text-slate-500 tabular-nums">
                          {perGame}/g
                        </span>
                      )}
                    </div>
                  </td>
                  {canEdit && (
                    <td className="py-3.5 pl-2 pr-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={!row.latestEventId || isBusy}
                          onClick={() =>
                            row.latestEventId &&
                            onRemoveLatestStat(row.player, row.latestEventId)
                          }
                          title={`Remove 1 ${singular.toLowerCase()}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900 text-slate-400 transition hover:border-slate-600 hover:bg-slate-800 hover:text-slate-200 disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Minus className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onAddStat(row.player)}
                          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                            isGoals
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                          }`}
                        >
                          <Plus className="h-4 w-4 stroke-[2.5]" />
                          <span>{singular}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onDeletePlayer(row.player)}
                          title={`Remove ${row.player.name}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400 disabled:opacity-30"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
