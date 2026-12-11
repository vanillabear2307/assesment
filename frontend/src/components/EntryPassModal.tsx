import { QRCodeSVG } from 'qrcode.react';
import { useState } from 'react';
import type { UserBooking } from '../types';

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-pass-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="bg-indigo-600 px-6 py-4 text-white flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Venue Entry Pass
            </p>
            <h2 id="entry-pass-title" className="text-lg font-bold mt-0.5">
              {booking.event.name}
            </h2>
          </div>
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-white/20 uppercase">
            {booking.status}
          </span>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-col items-center">
            <div
              data-testid="entry-pass-qr"
              data-qr-value={qrPayload}
              className="p-4 rounded-xl bg-white border-2 border-dashed border-slate-200"
            >
              <QRCodeSVG value={qrPayload} size={184} level="M" includeMargin={false} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Present this QR code at the venue entrance for verification.
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Event Code</span>
              <span className="font-mono font-semibold text-slate-900">
                {booking.event.eventCode}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Venue</span>
              <span className="font-medium text-slate-900 text-right">{booking.event.venue}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Date &amp; Time</span>
              <span className="font-medium text-slate-900 text-right">
                {new Date(booking.event.eventDate).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Admit</span>
              <span className="font-semibold text-indigo-700">
                {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500">Booking ID</span>
                <button
                  type="button"
                  onClick={() => void handleCopyId()}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
                >
                  {copied ? 'Copied!' : 'Copy ID'}
                </button>
              </div>
              <p className="mt-1 font-mono text-xs text-slate-800 break-all">{booking.id}</p>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
