import { formatRupees } from '../api/client';
import { useLanguage } from '../context/LanguageContext';
import type { EventItem } from '../types';
import { CalendarIcon, MapPinIcon } from './Icons';

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onCancelEvent: (event: EventItem) => void;
  onDeleteEvent: (event: EventItem) => void;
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
  if (
    key.includes('theatre') ||
    key.includes('theater') ||
    key.includes('comedy') ||
    key.includes('opera')
  ) {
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

/**
 * Renders a single event card with category styling, seat availability, and user/admin actions.
 */
export function EventCard({
  event,
  isAdmin,
  onBook,
  onEdit,
  onAddSeats,
  onCancelEvent,
  onDeleteEvent,
}: EventCardProps) {
  const { locale, t } = useLanguage();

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
  const categoryLabel = t.events.categories[event.category.toLowerCase()] ?? event.category;
  const monthShort = eventDateObj.toLocaleString(locale, { month: 'short' });
  const dayNum = eventDateObj.getDate();

  return (
    <article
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
              {categoryLabel}
            </span>
            <p className="inline-block px-2 py-0.5 rounded-md bg-slate-950/35 text-[11px] font-mono font-medium text-white backdrop-blur-xs truncate max-w-full">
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
              <span>{eventDateObj.toLocaleString(locale)}</span>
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
            onClick={() => onBook(event)}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:from-slate-200 disabled:to-slate-200 dark:disabled:from-slate-800 dark:disabled:to-slate-800 disabled:text-slate-500 disabled:shadow-none disabled:cursor-not-allowed rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
          >
            {bookLabel}
          </button>
        )}

        {isAdmin && (
          <div className="grid grid-cols-2 gap-1.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => onEdit(event)}
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              {t.events.edit}
            </button>
            <button
              type="button"
              onClick={() => onAddSeats(event)}
              className="px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded-lg transition-colors cursor-pointer"
            >
              {t.events.addSeats}
            </button>
            <button
              type="button"
              onClick={() => onCancelEvent(event)}
              className="px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 rounded-lg transition-colors cursor-pointer"
            >
              {t.events.cancelEvent}
            </button>
            <button
              type="button"
              onClick={() => onDeleteEvent(event)}
              className="px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 rounded-lg transition-colors cursor-pointer"
            >
              {t.events.delete}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
