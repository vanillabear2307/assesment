import { useState, type FormEvent } from 'react';
import { api, ApiError, formatRupees } from '../api/client';
import type { EventItem } from '../types';
import { AlertCircleIcon, CalendarIcon, MapPinIcon, TicketIcon, XIcon } from './Icons';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: () => Promise<void> | void;
}

export function BookingModal({ event, onClose, onSuccess }: BookingModalProps) {
  const [tickets, setTickets] = useState<string>('1');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedTickets = Number(tickets);
  const isValidQty =
    Number.isInteger(parsedTickets) &&
    parsedTickets >= 1 &&
    parsedTickets <= event.seatsAvailable;
  const totalPreview = isValidQty ? event.ticketPrice * parsedTickets : 0;

  function adjustQty(delta: number) {
    const base = Number.isInteger(parsedTickets) ? parsedTickets : 1;
    const next = Math.min(event.seatsAvailable, Math.max(1, base + delta));
    setTickets(String(next));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isValidQty) {
      setError(`Please enter a whole number between 1 and ${event.seatsAvailable}.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.bookEvent(event.id, parsedTickets);
      await onSuccess();
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to complete booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-modal-pop">
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-100">
              <TicketIcon className="h-3.5 w-3.5" />
              Reserve Seats
            </span>
            <h2 id="book-modal-title" className="text-xl font-extrabold mt-0.5 truncate">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 p-3.5 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2">
              <MapPinIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="font-medium text-slate-800 dark:text-slate-100">{event.venue}</span>
            </p>
            <p className="flex items-center gap-2">
              <CalendarIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>{new Date(event.eventDate).toLocaleString()}</span>
            </p>
            <p className="pt-1 text-slate-500 dark:text-slate-400">
              {formatRupees(event.ticketPrice)} per seat ·{' '}
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {event.seatsAvailable} seats available
              </span>
            </p>
          </div>

          <div>
            <label
              htmlFor="booking-tickets"
              className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
            >
              Number of Tickets
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => adjustQty(-1)}
                disabled={!isValidQty || parsedTickets <= 1}
                aria-label="Decrease quantity"
                className="h-10 w-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 text-lg font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                −
              </button>
              <input
                id="booking-tickets"
                type="number"
                min={1}
                max={event.seatsAvailable}
                step={1}
                value={tickets}
                onChange={(e) => setTickets(e.target.value)}
                className="flex-1 text-center rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-base font-bold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15"
                required
              />
              <button
                type="button"
                onClick={() => adjustQty(1)}
                disabled={!isValidQty || parsedTickets >= event.seatsAvailable}
                aria-label="Increase quantity"
                className="h-10 w-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 text-lg font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-900 p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Total Price
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isValidQty ? `${parsedTickets} × ${formatRupees(event.ticketPrice)}` : '—'}
              </p>
            </div>
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {formatRupees(totalPreview)}
            </span>
          </div>

          {error && (
            <div className="flex items-start gap-2 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-900 rounded-xl px-3.5 py-2.5">
              <AlertCircleIcon className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !isValidQty}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              {submitting ? 'Booking...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
