import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api, ApiError, formatRupees } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { EventFormModal } from '../components/EventFormModal';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckIcon,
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

function getCategoryTheme(category: string): {
  banner: string;
  pill: string;
} {
  const key = category.toLowerCase();
  if (key.includes('concert') || key.includes('music')) {
    return {
      banner: 'from-violet-600 via-purple-600 to-fuchsia-600',
      pill: 'bg-white/20 text-white border-white/25',
    };
  }
  if (key.includes('conference') || key.includes('tech') || key.includes('meetup')) {
    return {
      banner: 'from-indigo-600 via-blue-600 to-cyan-600',
      pill: 'bg-white/20 text-white border-white/25',
    };
  }
  if (key.includes('sport')) {
    return {
      banner: 'from-emerald-600 via-teal-600 to-cyan-600',
      pill: 'bg-white/20 text-white border-white/25',
    };
  }
  if (key.includes('theatre') || key.includes('theater') || key.includes('comedy') || key.includes('opera')) {
    return {
      banner: 'from-rose-600 via-pink-600 to-amber-500',
      pill: 'bg-white/20 text-white border-white/25',
    };
  }
  return {
    banner: 'from-slate-800 via-indigo-800 to-indigo-600',
    pill: 'bg-white/20 text-white border-white/25',
  };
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
                {events.length} {events.length === 1 ? 'event' : 'events'} shown
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/10">
                {totalSeatsLeft} seats available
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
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
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all cursor-pointer"
              >
                <option value="">{t.events.allCities}</option>
                {availableCities.map((city) => (
                  <option key={city} value={city}>
                    {getCityLabel(city)}
                  </option>
                ))}
              </select>
            </div>

            <input
              type="text"
              placeholder={t.events.venuePlaceholder}
              value={filters.venue ?? ''}
              onChange={(e) => {
                const val = e.target.value;
                setFilters((f) => ({ ...f, venue: val }));
                if (!availableCities.includes(val)) {
                  setSelectedCity('');
                }
              }}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
            />

            <input
              type="text"
              placeholder={t.events.categoryPlaceholder}
              value={filters.category ?? ''}
              onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                placeholder={t.events.minPricePlaceholder}
                value={filters.minPrice ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, minPrice: e.target.value }))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
              />
              <input
                type="number"
                min={0}
                placeholder={t.events.maxPricePlaceholder}
                value={filters.maxPrice ?? ''}
                onChange={(e) => setFilters((f) => ({ ...f, maxPrice: e.target.value }))}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-400">
              <label className="flex items-center gap-1.5">
                <span>{t.events.from}</span>
                <input
                  type="date"
                  value={filters.startDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-2.5 py-1 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>{t.events.to}</span>
                <input
                  type="date"
                  value={filters.endDate ?? ''}
                  onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-2.5 py-1 text-sm text-slate-800 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none"
                />
              </label>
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
            {events.map((event) => {
              const eventDateObj = new Date(event.eventDate);
              const hasStarted = eventDateObj.getTime() <= Date.now();
              const isSoldOut = event.seatsAvailable <= 0;
              const isCancelled = event.status === 'cancelled';
              const isLowSeats = !isSoldOut && event.seatsAvailable <= 10;
              const canBook = !hasStarted && !isSoldOut && !isCancelled;

              const bookLabel = isCancelled
                ? t.events.cancelled
                : hasStarted
                  ? t.events.started
                  : isSoldOut
                    ? t.events.soldOut
                    : t.events.book;

              const theme = getCategoryTheme(event.category);
              const monthShort = eventDateObj.toLocaleString('en-US', { month: 'short' });
              const dayNum = eventDateObj.getDate();

              return (
                <article
                  key={event.id}
                  data-testid={`event-card-${event.id}`}
                  className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-xl hover:shadow-slate-200/70 dark:hover:shadow-black/40 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    {/* Category Gradient Header */}
                    <div
                      className={`bg-gradient-to-r ${theme.banner} px-5 py-4 text-white flex items-start justify-between gap-3`}
                    >
                      <div className="space-y-1.5 min-w-0">
                        <span
                          className={`inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider rounded-full border backdrop-blur-xs ${theme.pill}`}
                        >
                          {event.category}
                        </span>
                        <p className="text-[11px] font-mono text-white/80 truncate">
                          {event.eventCode}
                        </p>
                      </div>

                      <div className="shrink-0 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-900 dark:text-white px-2.5 py-1.5 text-center shadow-sm min-w-[3.25rem]">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 leading-none">
                          {monthShort}
                        </p>
                        <p className="text-lg font-extrabold leading-tight mt-0.5">{dayNum}</p>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-5">
                      <h2 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-indigo-700 dark:group-hover:text-indigo-400 transition-colors line-clamp-2">
                        {event.name}
                      </h2>

                      <div className="mt-3 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        <p className="flex items-start gap-2">
                          <MapPinIcon className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                          <span>{event.venue}</span>
                        </p>
                        <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <CalendarIcon className="h-4 w-4 text-slate-400 shrink-0" />
                          <span>{eventDateObj.toLocaleString()}</span>
                        </p>
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                            {t.events.price}
                          </p>
                          <p className="text-xl font-extrabold text-slate-900 dark:text-white">
                            {event.ticketPrice === 0 ? t.events.free : formatRupees(event.ticketPrice)}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                            isSoldOut
                              ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-900'
                              : isLowSeats
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-900'
                                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900'
                          }`}
                        >
                          {isSoldOut ? t.events.soldOut : `${event.seatsAvailable} ${t.events.seatsLeft}`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div className="px-5 pb-5 space-y-2.5">
                    {!isAdmin && (
                      <button
                        type="button"
                        disabled={!canBook}
                        onClick={() => setBookingEvent(event)}
                        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-200 disabled:to-slate-200 dark:disabled:from-slate-800 dark:disabled:to-slate-800 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
                      >
                        {bookLabel}
                      </button>
                    )}

                    {isAdmin && (
                      <div className="grid grid-cols-2 gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setEditingEvent(event)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                        >
                          {t.events.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddSeatsEvent(event)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg transition-colors cursor-pointer"
                        >
                          {t.events.addSeats}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancelEvent(event)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-lg transition-colors cursor-pointer"
                        >
                          {t.events.cancelEvent}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvent(event)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 rounded-lg transition-colors cursor-pointer"
                        >
                          {t.events.delete}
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
