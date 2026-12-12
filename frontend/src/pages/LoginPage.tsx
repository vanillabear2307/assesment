import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import { AuthLayout } from '../components/AuthLayout';
import { AlertCircleIcon } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export function LoginPage() {
  const { setSession } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const auth = await api.login({ email: email.trim(), password });
      setSession(auth);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      badge="Live Events · Instant Passes"
      showcaseTitle="Discover concerts, conferences, sports & theatre."
      showcaseSubtitle="Reserve seats in real time with atomic seat locking, scannable venue QR entry passes, and transparent refunds."
      highlights={[
        'Instant scannable QR Venue Entry Pass for every confirmed booking',
        'Oversell-proof seat reservations & automatic refunds on event cancel',
      ]}
      title={t.auth.signInTitle}
      subtitle={t.auth.signInSubtitle}
      footerPrompt={t.auth.noAccount}
      footerLinkText={t.auth.createOne}
      footerLinkTo="/register"
    >
      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <div>
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            {t.auth.email}
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
            className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-sm font-semibold text-slate-700 dark:text-slate-300"
          >
            {t.auth.password}
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoComplete="current-password"
            className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-500/15 transition-all"
          />
        </div>

        {error && (
          <div className="flex items-start gap-2.5 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200/80 dark:border-red-900 rounded-xl px-3.5 py-2.5">
            <AlertCircleIcon className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 rounded-xl shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
        >
          {submitting ? t.auth.signingIn : t.auth.signInButton}
        </button>
      </form>

      {/* Demo Accounts Quick-Fill Box */}
      <div className="mt-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {t.auth.demoTitle}
        </p>
        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => {
              setEmail('admin@example.com');
              setPassword('AdminPassword123!');
            }}
            className="px-2.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200/80 dark:border-amber-900 rounded-lg transition-colors cursor-pointer"
          >
            {t.auth.demoAdmin}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('alice@example.com');
              setPassword('UserPassword123!');
            }}
            className="px-2.5 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200/80 dark:border-indigo-900 rounded-lg transition-colors cursor-pointer"
          >
            {t.auth.demoAlice}
          </button>
          <button
            type="button"
            onClick={() => {
              setEmail('charlie@example.com');
              setPassword('UserPassword123!');
            }}
            className="px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            {t.auth.demoCharlie}
          </button>
        </div>
      </div>
    </AuthLayout>
  );
}
