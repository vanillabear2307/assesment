import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import type { UserBooking } from '../types';
import { CheckIcon, CopyIcon, QrCodeIcon } from './Icons';

interface EntryPassModalProps {
  booking: UserBooking;
  onClose: () => void;
}

export function EntryPassModal({ booking, onClose }: EntryPassModalProps) {
  const [copied, setCopied] = useState(false);

  const qrPayload = JSON.stringify({
    bookingId: booking.id,
    eventId: booking.eventId,
    eventCode: booking.event.eventCode,
    tickets: booking.tickets,
  });

  async function handleCopyId() {
    try {
      await navigator.clipboard.writeText(booking.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in some non-HTTPS / headless contexts
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-pass-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden animate-modal-pop">
        {/* Ticket Header */}
        <div className="bg-gradient-to-br from-slate-900 via-indigo-900 to-violet-800 px-6 py-5 text-white flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-indigo-200">
              <QrCodeIcon className="h-3.5 w-3.5" />
              Venue Entry Pass
            </p>
            <h2 id="entry-pass-title" className="text-xl font-extrabold mt-1 leading-snug">
              {booking.event.name}
            </h2>
          </div>
          <span className="shrink-0 px-2.5 py-1 text-[11px] font-bold rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30 uppercase tracking-wider">
            {booking.status}
          </span>
        </div>

        {/* QR Code Section */}
        <div className="px-6 pt-6 pb-5 flex flex-col items-center bg-white dark:bg-slate-900">
          <div
            data-testid="entry-pass-qr"
            data-qr-value={qrPayload}
            className="p-4 rounded-2xl bg-white border-2 border-indigo-100 dark:border-slate-700 shadow-inner"
          >
            <QRCodeSVG value={qrPayload} size={184} level="M" includeMargin={false} />
          </div>
          <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400 text-center">
            Present this QR code at the venue entrance for instant verification.
          </p>
        </div>

        {/* Perforated Ticket Tear Line */}
        <div className="relative flex items-center bg-white dark:bg-slate-900" aria-hidden="true">
          <div className="h-6 w-3 rounded-r-full bg-slate-950/65 -ml-px" />
          <div className="flex-1 border-t-2 border-dashed border-slate-200 dark:border-slate-700 mx-2" />
          <div className="h-6 w-3 rounded-l-full bg-slate-950/65 -mr-px" />
        </div>

        {/* Ticket Details Section */}
        <div className="px-6 pt-4 pb-6 bg-slate-50/70 dark:bg-slate-950/60 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Event Code</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {booking.event.eventCode}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Venue</span>
              <span className="font-semibold text-slate-900 dark:text-white text-right">
                {booking.event.venue}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Date &amp; Time</span>
              <span className="font-medium text-slate-900 dark:text-white text-right">
                {new Date(booking.event.eventDate).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 dark:text-slate-400">Admit</span>
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Booking ID
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyId()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <CheckIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span className="text-emerald-700 dark:text-emerald-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <CopyIcon className="h-3.5 w-3.5" />
                      <span>Copy ID</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-1 font-mono text-xs text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200/70 dark:border-slate-700 break-all select-all">
                {booking.id}
              </p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 rounded-xl shadow-sm shadow-indigo-600/20 transition-all cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
