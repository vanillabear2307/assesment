import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../types';
import { AlertCircleIcon, XIcon } from './Icons';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export function AddSeatsModal({ event, onClose, onSuccess }: AddSeatsModalProps) {
  const [seats, setSeats] = useState('10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const count = Number(seats);
    if (!Number.isInteger(count) || count < 1) {
      setError('Seats must be a whole number of at least 1.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.addSeats(event.id, count);
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to add seats.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-modal-pop">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Restock Capacity
            </p>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 px-3.5 py-2.5 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-slate-400">Current seats available</span>
            <span className="font-bold text-slate-900 dark:text-white">{event.seatsAvailable}</span>
          </div>

          <div>
            <label
              htmlFor="add-seats-input"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Additional Seats
            </label>
            <input
              id="add-seats-input"
              type="number"
              min={1}
              step={1}
              value={seats}
              onChange={(e) => setSeats(e.target.value)}
              required
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-900 rounded-xl px-3.5 py-2.5">
              <AlertCircleIcon className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
