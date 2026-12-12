import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { LANGUAGE_OPTIONS, useLanguage, type Language } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import {
  GlobeIcon,
  MoonIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  TicketIcon,
} from './Icons';

interface AuthLayoutProps {
  badge: string;
  showcaseTitle: string;
  showcaseSubtitle: string;
  highlights: [string, string];
  title: string;
  subtitle: string;
  footerPrompt: string;
  footerLinkText: string;
  footerLinkTo: string;
  children: ReactNode;
}

/**
 * Shared split-screen layout for authentication pages with theme and language controls.
 */
export function AuthLayout({
  badge,
  showcaseTitle,
  showcaseSubtitle,
  highlights,
  title,
  subtitle,
  footerPrompt,
  footerLinkText,
  footerLinkTo,
  children,
}: AuthLayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();

  return (
    <main className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950 transition-colors">
      {/* Brand Showcase Panel */}
      <section className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-96 w-96 rounded-full bg-violet-500/20 blur-3xl"
        />

        <div className="relative flex items-center gap-3">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
            <TicketIcon className="h-5 w-5 text-indigo-200" />
          </span>
          <span className="text-xl font-extrabold tracking-tight">EventTix</span>
        </div>

        <div className="relative space-y-6 max-w-md">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-indigo-200 border border-white/15">
            <SparklesIcon className="h-3.5 w-3.5" />
            {badge}
          </span>
          <h2 className="text-4xl font-extrabold leading-tight tracking-tight">{showcaseTitle}</h2>
          <p className="text-slate-300 text-base leading-relaxed">{showcaseSubtitle}</p>

          <ul className="space-y-3 pt-2 text-sm text-indigo-100">
            <li className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <QrCodeIcon className="h-4 w-4 text-indigo-300" />
              </span>
              <span>{highlights[0]}</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                <ShieldCheckIcon className="h-4 w-4 text-emerald-300" />
              </span>
              <span>{highlights[1]}</span>
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-slate-400">
          EventTix · Full-Stack Event Ticket Booking System
        </p>
      </section>

      {/* Form Panel */}
      <section className="relative flex items-center justify-center p-6 sm:p-10">
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <div className="relative flex items-center">
            <GlobeIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label={t.nav.selectLanguage}
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-7 pr-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.nav.toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-amber-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
          </button>
        </div>

        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-8 sm:p-10 shadow-xl shadow-slate-200/60 dark:shadow-black/30 border border-slate-200/80 dark:border-slate-800 animate-fade-in">
          <div className="text-center lg:text-left">
            <div className="inline-flex lg:hidden items-center gap-2 mb-4">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white">
                <TicketIcon className="h-5 w-5" />
              </span>
              <span className="text-lg font-extrabold text-indigo-700 dark:text-indigo-400">
                EventTix
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>

          {children}

          <p className="mt-7 text-center text-sm text-slate-600 dark:text-slate-400">
            {footerPrompt}{' '}
            <Link
              to={footerLinkTo}
              className="font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-500 transition-colors"
            >
              {footerLinkText}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
