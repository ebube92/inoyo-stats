import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
import { ADMIN_PIN, isUsingDefaultPin } from '../lib/supabase';

interface PinUnlockModalProps {
  isOpen: boolean;
  initialName: string;
  onClose: () => void;
  onUnlock: (editorName: string) => void;
}

export function PinUnlockModal({
  isOpen,
  initialName,
  onClose,
  onUnlock,
}: PinUnlockModalProps) {
  const [name, setName] = useState(initialName);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter your name so the activity log shows who updated the stats.');
      return;
    }

    if (pin.trim() !== ADMIN_PIN) {
      setError('Incorrect PIN. Ask the group admin for the edit PIN.');
      return;
    }

    setPin('');
    onUnlock(trimmedName);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Unlock Stat Editing</h2>
              <p className="text-xs text-slate-400">Only trusted stat-keepers can log changes</p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="editor-name" className="mb-1.5 block text-xs font-medium text-slate-300">
              Your Name
            </label>
            <input
              id="editor-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ebube"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="admin-pin" className="mb-1.5 block text-xs font-medium text-slate-300">
              Edit PIN
            </label>
            <input
              id="admin-pin"
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Enter shared PIN"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm tracking-widest text-white placeholder-slate-500 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {isUsingDefaultPin && (
            <p className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200/90">
              Using default PIN <code className="font-semibold">1234</code>. Set{' '}
              <code className="font-semibold">VITE_ADMIN_PIN</code> in your environment before deploying.
            </p>
          )}

          {error && (
            <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <ShieldCheck className="h-4 w-4" />
              Unlock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
