import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, formatRupees } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { EventFormModal } from '../components/EventFormModal';
import { useAuth } from '../context/AuthContext';
import type { EventItem, SearchEventParams } from '../types';

const DEFAULT_CITIES = [
  'Bengaluru',
  'Chennai',
  'Delhi',
  'Hyderabad',
  'Kolkata',
  'Mumbai',
  'Pune',
];

function extractCities(events: EventItem[]): string[] {
  const citySet = new Set<string>(DEFAULT_CITIES);
  for (const event of events) {
    const parts = event.venue.split(',');
    if (parts.length > 1) {
      const city = parts[parts.length - 1].trim();
      if (city) {
        citySet.add(city);
      }
    }
  }
  return Array.from(citySet).sort((a, b) => a.localeCompare(b));
}

const emptyFilters: SearchEventParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

export function EventsPage() {
  const { isAdmin } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [availableCities, setAvailableCities] = useState<string[]>(DEFAULT_CITIES);
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [filters, setFilters] = useState<SearchEventParams>(emptyFilters);
  const [activeFilters, setActiveFilters] = useState<SearchEventParams | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [creatingEvent, setCreatingEvent] = useState(false);
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);

  const fetchEvents = useCallback(async (searchParams: SearchEventParams | null) => {
    setLoading(true);
    setError(null);
    try {
      const data = searchParams ? await api.searchEvents(searchParams) : await api.listEvents();
      setEvents(data);
      if (!searchParams) {
        setAvailableCities(extractCities(data));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load events.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEvents(activeFilters);
  }, [fetchEvents, activeFilters]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const hasAnyFilter = Object.values(filters).some((v) => v && v.trim() !== '');
    setActiveFilters(hasAnyFilter ? { ...filters } : null);
  }

  function handleCityChange(city: string) {
    setSelectedCity(city);
    const nextFilters: SearchEventParams = { ...filters, venue: city };
    setFilters(nextFilters);
    const hasAnyFilter = Object.values(nextFilters).some((v) => v && v.trim() !== '');
    setActiveFilters(hasAnyFilter ? nextFilters : null);
  }

  function handleResetFilters() {
    setSelectedCity('');
    setFilters(emptyFilters);
    setActiveFilters(null);
  }

  async function handleCancelEvent(event: EventItem) {
    setError(null);
    setBanner(null);
    try {
      const result = await api.cancelEvent(event.id);
      setBanner(
        `Cancelled "${event.name}". ${result.cancelledBookingsCount} booking(s) cancelled and ${formatRupees(result.totalRefundedAmount)} refunded.`,
      );
      await fetchEvents(activeFilters);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to cancel event.');
    }
  }

  async function handleDeleteEvent(event: EventItem) {
    setError(null);
    setBanner(null);
    try {
      await api.deleteEvent(event.id);
      setBanner(`Deleted "${event.name}".`);
      await fetchEvents(activeFilters);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to delete event.');
    }
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="text-sm text-slate-600 mt-1">
            Browse, filter, and book tickets for upcoming events.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setCreatingEvent(true)}
            className="inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-xs cursor-pointer"
          >
            Create Event
          </button>
        )}
      </div>

      {/* Search & Filter Form */}
      <form
        onSubmit={handleSearchSubmit}
        className="mt-6 rounded-xl bg-white p-4 border border-slate-200 shadow-xs space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <input
            type="text"
            placeholder="Search by name..."
            value={filters.name ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            aria-label="Filter by city"
            value={selectedCity}
            onChange={(e) => handleCityChange(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="">All Cities</option>
            {availableCities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Venue..."
            value={filters.venue ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              setFilters((f) => ({ ...f, venue: val }));
              if (!availableCities.includes(val)) {
                setSelectedCity('');
              }
            }}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Category (concert, sports...)"
            value={filters.category ?? ''}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Min ₹"
              value={filters.minPrice ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              placeholder="Max ₹"
              value={filters.maxPrice ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <label className="flex items-center gap-1.5">
              <span>From</span>
              <input
                type="date"
                value={filters.startDate ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
                className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-800"
              />
            </label>
            <label className="flex items-center gap-1.5">
              <span>To</span>
              <input
                type="date"
                value={filters.endDate ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                className="rounded-lg border border-slate-300 px-2 py-1 text-sm text-slate-800"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
            >
              Reset
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
            >
              Search
            </button>
          </div>
        </div>
      </form>

      {banner && (
        <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
          {banner}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Event List */}
      {loading ? (
        <div className="mt-10 text-center text-sm text-slate-500">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="mt-10 rounded-xl bg-white border border-slate-200 p-10 text-center">
          <p className="text-slate-600 font-medium">No upcoming events found.</p>
          <p className="text-sm text-slate-500 mt-1">Try adjusting your search filters.</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.map((event) => {
            const hasStarted = new Date(event.eventDate).getTime() <= Date.now();
            const isSoldOut = event.seatsAvailable <= 0;
            const isCancelled = event.status === 'cancelled';
            const canBook = !hasStarted && !isSoldOut && !isCancelled;

            const bookLabel = isCancelled
              ? 'Cancelled'
              : hasStarted
                ? 'Started'
                : isSoldOut
                  ? 'Sold Out'
                  : 'Book';

            return (
              <article
                key={event.id}
                data-testid={`event-card-${event.id}`}
                className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide rounded-full bg-indigo-50 text-indigo-700">
                      {event.category}
                    </span>
                    <span className="text-xs font-mono text-slate-400">{event.eventCode}</span>
                  </div>

                  <h2 className="mt-2.5 text-lg font-bold text-slate-900">{event.name}</h2>
                  <p className="text-sm text-slate-600 mt-1">{event.venue}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    {new Date(event.eventDate).toLocaleString()}
                  </p>

                  <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="text-lg font-bold text-slate-900">
                      {formatRupees(event.ticketPrice)}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-1 rounded-md ${
                        isSoldOut
                          ? 'bg-red-50 text-red-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {isSoldOut ? 'Sold out' : `${event.seatsAvailable} seats left`}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={!canBook}
                    onClick={() => setBookingEvent(event)}
                    className="w-full py-2 px-4 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                  >
                    {bookLabel}
                  </button>

                  {isAdmin && (
                    <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => setEditingEvent(event)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setAddSeatsEvent(event)}
                        className="px-2.5 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md cursor-pointer"
                      >
                        Add Seats
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancelEvent(event)}
                        className="px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md cursor-pointer"
                      >
                        Cancel Event
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteEvent(event)}
                        className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onSuccess={async () => {
            setBanner(`Booked tickets for "${bookingEvent.name}"!`);
            await fetchEvents(activeFilters);
          }}
        />
      )}

      {creatingEvent && (
        <EventFormModal
          onClose={() => setCreatingEvent(false)}
          onSuccess={async () => {
            setBanner('Event created successfully.');
            await fetchEvents(activeFilters);
          }}
        />
      )}

      {editingEvent && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSuccess={async () => {
            setBanner('Event updated successfully.');
            await fetchEvents(activeFilters);
          }}
        />
      )}

      {addSeatsEvent && (
        <AddSeatsModal
          event={addSeatsEvent}
          onClose={() => setAddSeatsEvent(null)}
          onSuccess={async () => {
            setBanner(`Added seats to "${addSeatsEvent.name}".`);
            await fetchEvents(activeFilters);
          }}
        />
      )}
    </main>
  );
}
