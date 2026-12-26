import { useState } from 'react';
import { ArrowRight, Building2 } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';

const HERO_IMAGE_SRC = '/src/assets/images/auth_workspace_architecture_1798299333439.jpg';

export function AuthScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message.includes('popup-closed-by-user')
          ? 'Sign-in was canceled. Try again when ready.'
          : 'Unable to sign in with Google. Please allow popups and try again.';
      setError(message);
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fb] text-slate-900 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left sign-in column */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between px-8 py-10 sm:px-14 lg:px-16 bg-white border-r border-slate-200">
        <div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Meridian CRM
          </span>
        </div>

        <div className="my-14 max-w-md">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
            Relational pipeline and revenue forecasting built for clarity.
          </h1>
          <p className="mt-5 text-[15px] leading-relaxed text-slate-600">
            Track accounts, decision-makers, active deal stages, and expected close dates in one
            structured workspace with live quarterly revenue rollups.
          </p>

          <div className="mt-8 border-t border-slate-200 pt-7 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <span className="text-sm font-semibold text-slate-900">01. Linked Accounts</span>
              <span className="text-sm text-slate-600 text-right">
                Companies, contacts, and deal history tied relationally
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-t border-slate-100 pt-4">
              <span className="text-sm font-semibold text-slate-900">02. Stage Pipeline</span>
              <span className="text-sm text-slate-600 text-right">
                Drag-and-drop board and sortable high-density ledger
              </span>
            </div>
            <div className="flex items-start justify-between gap-4 border-t border-slate-100 pt-4">
              <span className="text-sm font-semibold text-slate-900">03. Quarterly Forecasts</span>
              <span className="text-sm text-slate-600 text-right">
                Weighted revenue projections by close date and stage
              </span>
            </div>
          </div>

          <div className="mt-9">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={signingIn}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 text-white text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap"
            >
              <span>{signingIn ? 'Signing in…' : 'Continue with Google'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
            {error && (
              <p role="alert" className="mt-3 text-sm text-rose-700">
                {error}
              </p>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Private workspace scoped to your Google account.
        </p>
      </div>

      {/* Right visual column */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative bg-slate-200 overflow-hidden">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE_SRC}
            alt="Modern glass and concrete corporate office atrium bathed in natural morning daylight"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 flex items-center justify-center">
            <Building2 className="w-16 h-16 text-slate-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent flex items-end p-12 xl:p-16">
          <div className="max-w-lg text-white">
            <p className="text-xs font-medium tracking-wide text-slate-200">
              Enterprise Sales Operations · Q4 2026 – Q4 2027
            </p>
            <p className="mt-2 font-display text-2xl font-medium leading-snug text-white [text-wrap:balance]">
              Every stage transition, close date, and forecast rollup grounded in a single source of
              truth.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
