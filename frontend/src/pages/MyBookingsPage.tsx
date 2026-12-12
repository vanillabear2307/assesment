import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, formatRupees } from '../api/client';
import { EntryPassModal } from '../components/EntryPassModal';
import {
  AlertCircleIcon,
  CalendarIcon,
  MapPinIcon,
  QrCodeIcon,
  TicketIcon,
} from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';
import type { UserBooking } from '../types';

export function MyBookingsPage() {
  const { t } = useLanguage();
  const [bookings, setBookings] = useState<UserBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [selectedPassBooking, setSelectedPassBooking] = useState<UserBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleCancel(bookingId: string) {
    if (!window.confirm(t.bookings.confirmCancelBooking)) {
      return;
    }
    setCancellingId(bookingId);
    setError(null);
    try {
      await api.cancelBooking(bookingId);
      await loadBookings();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel booking.');
    } finally {
      setCancellingId(null);
    }
  }

  const confirmedCount = bookings.filter((b) => b.status === 'confirmed').length;
  const cancelledCount = bookings.filter((b) => b.status === 'cancelled').length;

  return (
    <main className="pb-16">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
          <h1 className="text-3xl font-extrabold tracking-tight">{t.bookings.title}</h1>
          <p className="text-sm sm:text-base text-slate-300 mt-1.5">
            {t.bookings.subtitle}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 text-xs font-semibold">
            <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10 text-indigo-100">
              {bookings.length} {t.bookings.total}
            </span>
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/25 text-emerald-200">
              {confirmedCount} {t.bookings.confirmed}
            </span>
            <span className="px-3 py-1 rounded-full bg-slate-500/25 border border-slate-400/20 text-slate-200">
              {cancelledCount} {t.bookings.cancelled}
            </span>
          </div>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 mt-8">
        {error && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">
            <AlertCircleIcon className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-xs animate-pulse space-y-3"
              >
                <div className="h-5 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800/70 rounded" />
                <div className="h-4 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
              </div>
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <TicketIcon className="h-6 w-6" />
            </div>
            <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              {t.bookings.emptyTitle}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.bookings.emptySubtitle}
            </p>
            <Link
              to="/"
              className="mt-4 inline-flex items-center px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors"
            >
              {t.bookings.browseEvents}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {bookings.map((booking) => {
              const eventStarted = new Date(booking.event.eventDate).getTime() <= Date.now();
              const eventCancelled = booking.event.status === 'cancelled';
              const canCancel =
                booking.status === 'confirmed' && !eventCancelled && !eventStarted;

              const accentBar = eventCancelled
                ? 'bg-red-500'
                : booking.status === 'confirmed'
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700';

              return (
                <article
                  key={booking.id}
                  data-testid={`booking-card-${booking.id}`}
                  className="relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs hover:shadow-md dark:hover:shadow-black/30 transition-all overflow-hidden flex"
                >
                  {/* Left Ticket Accent Strip */}
                  <div className={`w-1.5 shrink-0 ${accentBar}`} aria-hidden="true" />

                  <div className="flex-1 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5">
                    <div className="space-y-2 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                          {booking.event.name}
                        </h2>
                        <span
                          className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full uppercase tracking-wide ${
                            booking.status === 'confirmed'
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {booking.status}
                        </span>
                        {eventCancelled && (
                          <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-900">
                            {t.bookings.eventCancelled}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPinIcon className="h-4 w-4 text-slate-400" />
                          {booking.event.venue}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarIcon className="h-4 w-4 text-slate-400" />
                          {new Date(booking.event.eventDate).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200">
                          <TicketIcon className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                          {booking.tickets} ticket(s)
                        </span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          Total: {formatRupees(booking.totalPrice)}
                        </span>
                      </div>

                      <div className="pt-1 space-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                        <p>
                          {t.bookings.bookingId}{' '}
                          <span className="font-mono text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded select-all">
                            {booking.id}
                          </span>
                        </p>
                        <p>
                          {t.bookings.bookedOn} {new Date(booking.bookedAt).toLocaleString()}
                        </p>
                      </div>

                      {booking.refund && (
                        <div className="pt-1">
                          <div className="inline-flex items-center gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200/90 dark:border-amber-900 px-3 py-1.5 text-xs font-semibold text-amber-900 dark:text-amber-300">
                            <span>
                              Refund {booking.refund.status} ({formatRupees(booking.refund.amount)})
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {canCancel && (
                      <div className="flex flex-wrap sm:flex-col gap-2 self-start sm:self-center shrink-0 sm:min-w-[165px]">
                        <button
                          type="button"
                          onClick={() => setSelectedPassBooking(booking)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
                        >
                          <QrCodeIcon className="h-4 w-4" />
                          <span>{t.bookings.viewEntryPass}</span>
                        </button>
                        <button
                          type="button"
                          disabled={cancellingId === booking.id}
                          onClick={() => void handleCancel(booking.id)}
                          className="px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 border border-red-200/70 dark:border-red-900 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                        >
                          {cancellingId === booking.id
                            ? t.bookings.cancelling
                            : t.bookings.cancelBooking}
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {selectedPassBooking && (
        <EntryPassModal
          booking={selectedPassBooking}
          onClose={() => setSelectedPassBooking(null)}
        />
      )}
    </main>
  );
}
