import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { EventItem } from '../types';
import { AlertCircleIcon, XIcon } from './Icons';

interface EventFormModalProps {
  event?: EventItem | null;
  onClose: () => void;
  onSuccess: (savedEvent?: EventItem) => Promise<void> | void;
}

function toDateTimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export function EventFormModal({ event, onClose, onSuccess }: EventFormModalProps) {
  const isEditing = Boolean(event);

  const [eventCode, setEventCode] = useState(event?.eventCode ?? '');
  const [name, setName] = useState(event?.name ?? '');
  const [venue, setVenue] = useState(event?.venue ?? '');
  const [category, setCategory] = useState(event?.category ?? 'concert');
  const [eventDate, setEventDate] = useState(toDateTimeLocalValue(event?.eventDate));
  const [ticketPrice, setTicketPrice] = useState(event ? String(event.ticketPrice) : '0');
  const [seatsAvailable, setSeatsAvailable] = useState(event ? String(event.seatsAvailable) : '50');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const isoDate = new Date(eventDate).toISOString();
      let saved: EventItem;
      if (isEditing && event) {
        saved = await api.updateEvent(event.id, {
          eventCode: eventCode.trim(),
          name: name.trim(),
          venue: venue.trim(),
          category: category.trim(),
          eventDate: isoDate,
          ticketPrice: Number(ticketPrice),
        });
      } else {
        saved = await api.createEvent({
          eventCode: eventCode.trim(),
          name: name.trim(),
          venue: venue.trim(),
          category: category.trim(),
          eventDate: isoDate,
          ticketPrice: Number(ticketPrice),
          seatsAvailable: Number(seatsAvailable),
        });
      }
      await onSuccess(saved);
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save event.');
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all';
  const labelClass = 'block text-sm font-semibold text-slate-700 dark:text-slate-300';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200/80 dark:border-slate-800 max-h-[90vh] overflow-y-auto animate-modal-pop">
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Admin Management
            </p>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              {isEditing ? 'Edit Event' : 'Create Event'}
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-code" className={labelClass}>
                Event Code
              </label>
              <input
                id="event-code"
                type="text"
                value={eventCode}
                onChange={(e) => setEventCode(e.target.value)}
                placeholder="EVT-2026-01"
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="event-category" className={labelClass}>
                Category
              </label>
              <input
                id="event-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="concert, conference, sports..."
                required
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label htmlFor="event-name" className={labelClass}>
              Event Name
            </label>
            <input
              id="event-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="event-venue" className={labelClass}>
              Venue
            </label>
            <input
              id="event-venue"
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Venue Name, City"
              required
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-date" className={labelClass}>
                Date &amp; Time
              </label>
              <input
                id="event-date"
                type="datetime-local"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="event-price" className={labelClass}>
                Ticket Price (₹)
              </label>
              <input
                id="event-price"
                type="number"
                min={0}
                step="0.01"
                value={ticketPrice}
                onChange={(e) => setTicketPrice(e.target.value)}
                required
                className={inputClass}
              />
            </div>
          </div>

          {!isEditing && (
            <div>
              <label htmlFor="event-seats" className={labelClass}>
                Initial Seats Available
              </label>
              <input
                id="event-seats"
                type="number"
                min={0}
                step={1}
                value={seatsAvailable}
                onChange={(e) => setSeatsAvailable(e.target.value)}
                required
                className={inputClass}
              />
            </div>
          )}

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
              className="px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
