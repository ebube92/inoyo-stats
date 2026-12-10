import { useState } from 'react';
import { CalendarCheck, Clock, History, MinusCircle, PlusCircle } from 'lucide-react';
import type { ActivityLog } from '../types';

interface ActivityLogPanelProps {
  logs: ActivityLog[];
  periodName: string;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ActivityLogPanel({ logs, periodName }: ActivityLogPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const visibleLogs = expanded ? logs : logs.slice(0, 8);

  return (
    <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-800 text-slate-300">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Activity Log</h2>
            <p className="text-xs text-slate-400">
              Timestamped record of all changes in {periodName}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-300 tabular-nums">
          {logs.length} {logs.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>

      {logs.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 py-6 text-center text-xs text-slate-500">
          No stat changes recorded in this period yet.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-800/70">
            {visibleLogs.map((log) => {
              const isMatch = log.stat_type === 'match';
              const isAdded = log.action === 'added';
              const isRemoved = log.action === 'removed';
              const isGoal = log.stat_type === 'goal';

              const badgeClasses = isRemoved
                ? 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/25'
                : isMatch
                  ? 'bg-violet-500/15 text-violet-300 ring-1 ring-violet-500/25'
                  : isGoal
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/25'
                    : 'bg-sky-500/15 text-sky-300 ring-1 ring-sky-500/25';

              const badgeLabel = isMatch
                ? log.action === 'updated'
                  ? 'Match Updated'
                  : isRemoved
                    ? 'Match Cleared'
                    : 'Match Logged'
                : `${isAdded ? '+1' : '-1'} ${isGoal ? 'Goal' : 'Assist'}`;

              return (
                <li
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold ${badgeClasses}`}
                    >
                      {isMatch ? (
                        <CalendarCheck className="h-3.5 w-3.5" />
                      ) : isAdded ? (
                        <PlusCircle className="h-3.5 w-3.5" />
                      ) : (
                        <MinusCircle className="h-3.5 w-3.5" />
                      )}
                      {badgeLabel}
                    </span>
                    <span className="font-medium text-slate-100">{log.player_name}</span>
                    <span className="text-xs text-slate-400">by {log.actor}</span>
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums">
                    <Clock className="h-3 w-3 text-slate-500" />
                    {formatTimestamp(log.created_at)}
                  </span>
                </li>
              );
            })}
          </ul>

          {logs.length > 8 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-900 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              {expanded ? 'Show less' : `Show all ${logs.length} log entries`}
            </button>
          )}
        </>
      )}
    </section>
  );
}
