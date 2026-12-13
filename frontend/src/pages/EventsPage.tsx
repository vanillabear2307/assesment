import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, formatRupees } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventFormModal } from '../components/EventFormModal';
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  TicketIcon,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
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

function mergeCities(existingCities: string[], events: EventItem[]): string[] {
  const citySet = new Set<string>(existingCities);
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

function buildSearchParams(nextFilters: SearchEventParams, city: string): SearchEventParams | null {
  const params: SearchEventParams = {};
  for (const [key, value] of Object.entries(nextFilters)) {
    const trimmed = value?.trim();
    if (trimmed) {
      params[key as keyof SearchEventParams] = trimmed;
    }
  }

  const trimmedCity = city.trim();
  if (trimmedCity) {
    if (params.venue) {
      params.city = trimmedCity;
    } else {
      params.venue = trimmedCity;
    }
  }

  return Object.keys(params).length > 0 ? params : null;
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
  const { t } = useLanguage();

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
      setAvailableCities((prev) =>
        searchParams ? mergeCities(prev, data) : mergeCities(DEFAULT_CITIES, data),
      );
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
    setActiveFilters(buildSearchParams(filters, selectedCity));
  }

  function handleCityChange(city: string) {
    setSelectedCity(city);
    setActiveFilters(buildSearchParams(filters, city));
  }

  function handleResetFilters() {
    setSelectedCity('');
    setFilters(emptyFilters);
    setActiveFilters(null);
  }

  async function handleCancelEvent(event: EventItem) {
    if (!window.confirm(t.events.confirmCancelEvent)) {
      return;
    }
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
    if (!window.confirm(t.events.confirmDeleteEvent)) {
      return;
    }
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

  const totalSeatsLeft = events.reduce((acc, ev) => acc + Math.max(0, ev.seatsAvailable), 0);
  const getCityLabel = (city: string) => t.events.cities[city] ?? city;

  return (
    <main className="pb-16">
      {/* Hero Banner */}
      <section className="relative bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-indigo-500/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-fuchsia-500/20 blur-3xl"
        />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-16 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-200 border border-white/15">
              <SparklesIcon className="h-3.5 w-3.5" />
              {t.events.badge}
            </span>
            <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold tracking-tight">
              {t.events.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-1.5 max-w-xl">
              {t.events.subtitle}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs font-medium text-indigo-100">
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                {events.length}{' '}
                {events.length === 1 ? t.events.eventShownSingular : t.events.eventsShownPlural}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                {totalSeatsLeft} {t.events.seatsAvailableLabel}
              </span>
              {selectedCity && (
                <span className="px-3 py-1 rounded-full bg-indigo-500/40 border border-indigo-300/30 text-white">
                  {t.events.cityPrefix}: {getCityLabel(selectedCity)}
                </span>
              )}
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setCreatingEvent(true)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-slate-900 bg-white hover:bg-indigo-50 rounded-xl shadow-lg shadow-slate-950/25 transition-all cursor-pointer self-start sm:self-end"
            >
              <PlusIcon className="h-4 w-4 text-indigo-600" />
              <span>{t.events.createEvent}</span>
            </button>
          )}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Floating Search & Filter Card */}
        <form
          onSubmit={handleSearchSubmit}
          className="-mt-8 relative z-10 rounded-2xl bg-white dark:bg-slate-900 p-4 sm:p-5 border border-slate-200/90 dark:border-slate-800 shadow-lg shadow-slate-200/60 dark:shadow-black/30 space-y-3.5 transition-colors"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder={t.events.searchPlaceholder}
                value={filters.name ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, name: e.target.value }))}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
              />
            </div>

            <div className="relative">
              <MapPinIcon className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <select
                aria-label="Filter by city"
                value={selectedCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="w-full appearance-none rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 pl-9 pr-9 py-2 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all cursor-pointer"
              >
                <option value="">{t.events.allCities}</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>
                    {getCityLabel(city)}
                  </option>
                ))}
              </select>
              <ChevronDownIcon
                data-testid="city-select-chevron"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              />
            </div>

            <input
              type="text"
              placeholder={t.events.venuePlaceholder}
              value={filters.venue ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, venue: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
            />

            <input
              type="text"
              placeholder={t.events.categoryPlaceholder}
              value={filters.category ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
            />
          </div>

          <div
            data-testid="secondary-filter-row"
            className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800"
          >
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
              <label className="flex items-center gap-1.5">
                <span>{t.events.from}</span>
                <input
                  type="date"
                  value={filters.startDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-2.5 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>{t.events.to}</span>
                <input
                  type="date"
                  value={filters.endDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-2.5 py-1.5 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  placeholder={t.events.minPricePlaceholder}
                  value={filters.minPrice ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                  className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
                />
                <input
                  type="number"
                  min={0}
                  placeholder={t.events.maxPricePlaceholder}
                  value={filters.maxPrice ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                  className="w-28 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3.5 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                {t.events.reset}
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
              >
                <SearchIcon className="h-4 w-4" />
                <span>{t.events.search}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Feedback Banners */}
        {banner && (
          <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200/90 dark:border-emerald-900 px-4 py-3 text-sm font-medium text-emerald-800 dark:text-emerald-300 animate-fade-in">
            <CheckIcon className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{banner}</span>
          </div>
        )}

        {error && (
          <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200/90 dark:border-red-900 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300 animate-fade-in">
            <AlertCircleIcon className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* Event Grid / Skeleton / Empty State */}
        {loading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs animate-pulse"
              >
                <div className="h-24 bg-slate-200 dark:bg-slate-800" />
                <div className="p-5 space-y-3">
                  <div className="h-5 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-4 w-1/2 bg-slate-100 dark:bg-slate-800/70 rounded" />
                  <div className="h-4 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                    <div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded" />
                    <div className="h-6 w-24 bg-slate-100 dark:bg-slate-800/70 rounded-full" />
                  </div>
                  <div className="h-10 w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <TicketIcon className="h-6 w-6" />
            </div>
            <p className="mt-3 text-base font-bold text-slate-900 dark:text-white">
              {t.events.noEventsTitle}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t.events.noEventsSubtitle}
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-4 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-xl transition-colors cursor-pointer"
            >
              {t.events.clearFilters}
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                isAdmin={isAdmin}
                onBook={setBookingEvent}
                onEdit={setEditingEvent}
                onAddSeats={setAddSeatsEvent}
                onCancelEvent={(ev) => void handleCancelEvent(ev)}
                onDeleteEvent={(ev) => void handleDeleteEvent(ev)}
              />
            ))}
          </div>
        )}
      </div>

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
          onSuccess={async (savedEvent) => {
            if (savedEvent) {
              setAvailableCities((prev) => mergeCities(prev, [savedEvent]));
            }
            setBanner('Event created successfully.');
            await fetchEvents(activeFilters);
          }}
        />
      )}

      {editingEvent && (
        <EventFormModal
          event={editingEvent}
          onClose={() => setEditingEvent(null)}
          onSuccess={async (savedEvent) => {
            if (savedEvent) {
              setAvailableCities((prev) => mergeCities(prev, [savedEvent]));
            }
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
