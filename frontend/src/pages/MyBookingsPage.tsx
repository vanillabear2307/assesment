import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, formatRupees } from '../api/client';
import { EntryPassModal } from '../components/EntryPassModal';
import type { UserBooking } from '../types';

export function MyBookingsPage() {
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

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
      <p className="text-sm text-slate-600 mt-1">
        View your ticket bookings, cancellation options, and any refunds from cancelled events.
      </p>

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-10 text-center text-sm text-slate-500">Loading your bookings...</div>
      ) : bookings.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-slate-200 p-10 text-center">
          <p className="text-slate-600 font-medium">You have no bookings yet.</p>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {bookings.map((booking) => {
            const eventStarted = new Date(booking.event.eventDate).getTime() <= Date.now();
            const eventCancelled = booking.event.status === 'cancelled';
            const canCancel =
              booking.status === 'confirmed' && !eventCancelled && !eventStarted;

            return (
              <article
                key={booking.id}
                data-testid={`booking-card-${booking.id}`}
                className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-slate-900">{booking.event.name}</h2>
                    <span
                      className={`px-2 py-0.5 text-xs font-semibold rounded-full uppercase ${
                        booking.status === 'confirmed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {eventCancelled && (
                      <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-red-50 text-red-700">
                        Event Cancelled
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-600">
                    {booking.event.venue} · {new Date(booking.event.eventDate).toLocaleString()}
                  </p>
                  <p className="text-sm text-slate-700">
                    <span className="font-medium">{booking.tickets}</span> ticket(s) · Total:{' '}
                    <span className="font-semibold">{formatRupees(booking.totalPrice)}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Booking ID:{' '}
                    <span className="font-mono text-slate-700 select-all">{booking.id}</span>
                  </p>
                  <p className="text-xs text-slate-500">
                    Booked on {new Date(booking.bookedAt).toLocaleString()}
                  </p>

                  {booking.refund && (
                    <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-medium text-amber-900">
                      <span>
                        Refund {booking.refund.status} ({formatRupees(booking.refund.amount)})
                      </span>
                    </div>
                  )}
                </div>

                {canCancel && (
                  <div className="flex flex-wrap sm:flex-col gap-2 self-start sm:self-center">
                    <button
                      type="button"
                      onClick={() => setSelectedPassBooking(booking)}
                      className="px-4 py-2 text-sm font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg cursor-pointer"
                    >
                      View Entry Pass
                    </button>
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => void handleCancel(booking.id)}
                      className="px-4 py-2 text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel Booking'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {selectedPassBooking && (
        <EntryPassModal
          booking={selectedPassBooking}
          onClose={() => setSelectedPassBooking(null)}
        />
      )}
    </main>
  );
}
