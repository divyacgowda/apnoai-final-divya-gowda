import React from 'react';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  ArrowUpRight,
  LayoutDashboard,
  Map,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';

const INSIGHT_MODULES = [
  { label: 'Executive Overview', icon: LayoutDashboard },
  { label: 'Revenue Intelligence', icon: TrendingUp },
  { label: 'Profitability Deep Dive', icon: Activity },
  { label: 'Customer Intelligence', icon: Users },
  { label: 'Regional Performance', icon: Map },
  { label: 'AI Business Insights', icon: Sparkles },
];

export default function WelcomeScreen({
  startupStatus,
  startupError,
  loading,
  onRetry,
  onExplore,
}) {
  const hasError = startupStatus === 'error';

  return (
    <main className="welcome-screen relative flex flex-col overflow-hidden text-white">
      <div className="welcome-backdrop" aria-hidden="true">
        <div className="welcome-grid" />
        <div className="welcome-glow welcome-glow-teal" />
        <div className="welcome-glow welcome-glow-gold" />
        <svg className="welcome-data-line" viewBox="0 0 1440 380" preserveAspectRatio="none">
          <path d="M0 300 C150 290 180 190 320 210 S510 330 650 240 810 115 960 180 1130 250 1230 135 1370 85 1440 105" />
          <path d="M0 340 C180 330 240 260 360 275 S590 350 740 285 910 205 1050 245 1250 310 1440 190" />
        </svg>
      </div>

      <header className="welcome-header welcome-container relative z-10 flex items-center">
        <div className="welcome-brand-mark flex h-11 w-11 items-center justify-center rounded-xl text-lg font-extrabold">
          A
        </div>
        <div className="ml-3.5">
          <p className="text-sm font-extrabold tracking-[0.18em] text-white sm:text-base">APNOMART</p>
          <p className="mt-0.5 text-[10px] font-semibold tracking-[0.22em] text-teal-300 sm:text-[11px]">
            BUSINESS INTELLIGENCE
          </p>
        </div>
        <div className="welcome-edition ml-auto inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3.5 py-2 text-[11px] font-medium tracking-wide text-slate-400">
          <span className="welcome-edition-indicator h-1.5 w-1.5 rounded-full bg-emerald-400" />
          EXECUTIVE EDITION
        </div>
      </header>

      <section className="welcome-main relative z-10 grid flex-1 items-center">
        <div className="welcome-copy">
          <div className="welcome-kicker inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-teal-200 sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
            Executive intelligence
          </div>

          <h1 className="welcome-heading mt-6 font-semibold tracking-[-0.045em]">
            <span className="welcome-greeting block text-slate-200">Welcome to</span>
            <span className="welcome-title-accent mt-2 block font-bold">
              <span>ApnoMart Q2 2026 </span>
              <span>Executive Dashboard</span>
            </span>
          </h1>

          <p className="welcome-description mt-6 text-sm leading-7 text-slate-400 sm:mt-7 sm:text-base sm:leading-8">
            Discover business performance through revenue, profitability, customer and regional insights.
          </p>

          <div className="welcome-feature mt-7 inline-flex items-center gap-2.5 rounded-full px-4 py-2.5 text-xs font-medium text-slate-300 sm:mt-8">
            <span className="welcome-feature-icon flex h-6 w-6 items-center justify-center rounded-full text-teal-200">
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            6 Interactive Insight Modules
          </div>

          <div className="welcome-actions mt-8 flex flex-col items-start sm:mt-9">
            <button
              type="button"
              onClick={onExplore}
              disabled={startupStatus !== 'ready'}
              className="welcome-primary-button inline-flex min-h-14 items-center justify-center gap-3 rounded-xl px-7 py-3.5 text-sm font-bold tracking-wide text-slate-950 transition-all duration-200 disabled:cursor-wait disabled:opacity-55"
            >
              Explore Dashboard <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            {startupStatus === 'loading' && (
              <p className="welcome-status mt-5 inline-flex items-center gap-2.5 text-xs text-slate-400" role="status" aria-live="polite">
                <span className="welcome-status-indicator" aria-hidden="true" />
                Preparing your dashboard...
              </p>
            )}

            {hasError && (
              <div className="welcome-error mt-5 w-full max-w-lg rounded-xl px-4 py-3 text-left" role="alert">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-rose-300" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-rose-200">We couldn’t prepare your dashboard.</p>
                    <p className="mt-1 break-words text-xs leading-5 text-rose-100/70">
                      {startupError?.message || 'Dashboard startup failed. Please try again.'}
                    </p>
                    <button
                      type="button"
                      onClick={onRetry}
                      disabled={loading}
                      className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-lg border border-rose-300/20 px-3 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-300/10 disabled:cursor-wait disabled:opacity-60"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>

          <p className="welcome-presenter mt-7 text-xs font-medium tracking-wide text-slate-500 sm:mt-9">
            Presented by <span className="text-slate-300">Divya Gowda</span>
          </p>
        </div>

        <aside className="welcome-module-panel" aria-label="Dashboard insight modules">
          <div className="welcome-panel-topline">
            <span className="welcome-panel-orb" aria-hidden="true" />
            <span>YOUR INSIGHT WORKSPACE</span>
          </div>
          <div className="welcome-module-grid">
            {INSIGHT_MODULES.map(({ label, icon: Icon }, index) => (
              <div className="welcome-module-tile" key={label}>
                <span className={`welcome-module-icon welcome-module-icon-${index + 1}`}>
                  <Icon className="h-[1.05rem] w-[1.05rem]" aria-hidden="true" />
                </span>
                <span>{label}</span>
              </div>
            ))}
          </div>
          <div className="welcome-panel-foot">
            <span className="welcome-panel-foot-line" aria-hidden="true" />
            <span>Clarity across every business signal</span>
          </div>
        </aside>
      </section>

      <footer className="welcome-footer welcome-container relative z-10">
        <p className="text-[10px] font-medium tracking-[0.12em] text-slate-600 sm:text-[11px]">
          ApnoAI Data Analytics Internship · October 2026
        </p>
      </footer>
    </main>
  );
}
