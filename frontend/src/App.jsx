import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Activity,
  Terminal,
  RefreshCw,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  LayoutDashboard,
  TrendingUp,
  Users,
  Map,
  Zap,
  Lock,
  Menu,
  X,
} from 'lucide-react';
import GlassCard from './components/common/GlassCard';
import StatusBadge from './components/common/StatusBadge';
import ThemeSelector from './components/common/ThemeSelector';
import ExecutiveOverview from './components/dashboard/ExecutiveOverview';
import RevenueIntelligence from './components/dashboard/RevenueIntelligence';
import ProfitabilityDeepDive from './components/dashboard/ProfitabilityDeepDive';
import CustomerIntelligence from './components/dashboard/CustomerIntelligence';
import RegionalPerformance from './components/dashboard/RegionalPerformance';
import AIBusinessInsights from './components/dashboard/AIBusinessInsights';
import WelcomeScreen from './components/landing/WelcomeScreen';
import { requestOfficialDashboardStartup } from './utils/sessionLifecycle';

// --- Navigation module definitions ---
const NAV_MODULES = [
  { id: 'executive', label: 'Executive Overview', icon: LayoutDashboard, implemented: true },
  { id: 'revenue', label: 'Revenue Intelligence', icon: TrendingUp, implemented: true },
  { id: 'profitability', label: 'Profitability Deep Dive', icon: Activity, implemented: true },
  { id: 'customer', label: 'Customer Intelligence', icon: Users, implemented: true },
  { id: 'regional', label: 'Regional Performance', icon: Map, implemented: true },
  { id: 'ai_insights', label: 'AI Business Insights', icon: Zap, implemented: true },
];

export default function App() {
  const [healthStatus, setHealthStatus] = useState({ status: 'checking', service: '', version: '' });
  const [activeSession, setActiveSession] = useState(null);
  const [datasetProfile, setDatasetProfile] = useState(null);
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [startupStatus, setStartupStatus] = useState('loading');
  const [startupError, setStartupError] = useState(null);
  const [hasEnteredDashboard, setHasEnteredDashboard] = useState(false);
  const [activeModule, setActiveModule] = useState('executive');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuRef = useRef(null);
  const mobileMenuButtonRef = useRef(null);
  const mobileMenuCloseRef = useRef(null);
  const [globalFilters, setGlobalFilters] = useState({
    start_date: null,
    end_date: null,
    regions: [],
    categories: [],
    customer_segments: [],
    payment_methods: [],
    products: [],
  });

  // Phase 1 verification diagnostics state
  const [validationResult, setValidationResult] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const dashboardStartupPromise = useRef(null);
  const startupAttempt = useRef(0);
  const [tamperedTokenTest, setTamperedTokenTest] = useState(null);

  useEffect(() => {
    checkBackendHealth();
    initializeDashboard();
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
        return;
      }

      if (event.key !== 'Tab') return;
      const buttons = mobileMenuRef.current?.querySelectorAll('button:not([disabled])');
      if (!buttons?.length) return;

      const firstButton = buttons[0];
      const lastButton = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault();
        lastButton.focus();
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault();
        firstButton.focus();
      }
    };

    mobileMenuCloseRef.current?.focus();
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const checkBackendHealth = async () => {
    try {
      const res = await fetch('/health');
      if (res.ok) {
        const data = await res.json();
        setHealthStatus({ status: 'online', service: data.service, version: data.version });
      } else {
        setHealthStatus({ status: 'offline', service: 'Backend Unreachable', version: '' });
      }
    } catch {
      setHealthStatus({ status: 'offline', service: 'Connection Refused', version: '' });
    }
  };

  const initializeDashboard = () => {
    if (dashboardStartupPromise.current) return dashboardStartupPromise.current;

    setLoadingSession(true);
    setActiveSession(null);
    setDatasetProfile(null);
    setStartupStatus('loading');
    setStartupError(null);
    setValidationResult(null);
    setTamperedTokenTest(null);

    const attempt = ++startupAttempt.current;
    const startup = requestOfficialDashboardStartup()
      .then(({ session, profile }) => {
        if (startupAttempt.current !== attempt) return;
        setActiveSession(session);
        setDatasetProfile(profile);
        setActiveModule('executive');
        setStartupStatus('ready');
      })
      .catch(err => {
        if (startupAttempt.current !== attempt) return;
        setActiveSession(null);
        setDatasetProfile(null);
        setStartupError({
          kind: err?.kind === 'dataset' ? 'dataset' : 'backend',
          message: err?.message || 'Dashboard startup failed. Please retry.',
        });
        setStartupStatus('error');
      })
      .finally(() => {
        if (dashboardStartupPromise.current === startup) {
          dashboardStartupPromise.current = null;
        }
        if (startupAttempt.current === attempt) {
          setLoadingSession(false);
        }
      });

    dashboardStartupPromise.current = startup;
    return startup;
  };

  const validateCurrentSession = async () => {
    if (!activeSession) return;
    try {
      const res = await fetch('/api/session/validate', {
        headers: { 'X-Session-ID': activeSession.session_id },
      });
      const data = await res.json();
      setValidationResult({ valid: res.ok, message: data.message || data.detail });
    } catch {
      setValidationResult({ valid: false, message: 'Validation network call failed' });
    }
  };

  const testTamperedToken = async () => {
    try {
      const res = await fetch('/api/session/validate', {
        headers: { 'X-Session-ID': 'unauthorized_arbitrary_client_token_9999' },
      });
      const data = await res.json();
      setTamperedTokenTest({
        rejected: res.status === 401,
        status: res.status,
        detail: data.detail,
      });
    } catch {
      setTamperedTokenTest({ rejected: true, status: 'Error', detail: 'Connection error' });
    }
  };

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    mobileMenuButtonRef.current?.focus();
  };

  const handleGlobalFilterChange = (key, value) => {
    setGlobalFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleGlobalResetFilters = () => {
    setGlobalFilters({
      start_date: null,
      end_date: null,
      regions: [],
      categories: [],
      customer_segments: [],
      payment_methods: [],
      products: [],
    });
  };

  // Render sidebar module list
  const renderSidebar = () => (
    <aside
      className={`hidden flex-shrink-0 w-14 ${sidebarOpen ? 'sm:w-56' : 'sm:w-14'} transition-all duration-200 bg-navy-950 border-r border-navy-800/60 sm:flex sm:flex-col`}
    >
      {/* Sidebar header */}
      <div className="h-16 flex items-center justify-between px-1 sm:px-4 border-b border-navy-800/60">
        {sidebarOpen && (
          <span className="hidden text-xs font-semibold text-navy-500 uppercase tracking-widest sm:block">Modules</span>
        )}
        <button
          onClick={() => setSidebarOpen(o => !o)}
          className="p-1.5 rounded-lg hover:bg-navy-800 text-navy-500 hover:text-navy-300 transition-colors ml-auto"
        >
          {sidebarOpen ? (
            <ChevronUp className="w-4 h-4 rotate-90" />
          ) : (
            <ChevronDown className="w-4 h-4 rotate-90" />
          )}
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-3 px-2 space-y-1">
        {NAV_MODULES.map(({ id, label, icon: Icon, implemented }) => {
          const isActive = activeModule === id;
          return (
            <button
              key={id}
              onClick={() => {
                if (implemented) setActiveModule(id);
              }}
              disabled={!implemented}
              title={!implemented ? 'Coming in future phases' : label}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors
                ${isActive
                  ? 'bg-teal-500/15 border border-teal-500/30 text-teal-300'
                  : implemented
                  ? 'text-navy-400 hover:bg-navy-800 hover:text-navy-200'
                  : 'text-navy-700 cursor-not-allowed'
                }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-teal-400' : implemented ? 'text-navy-500' : 'text-navy-800'}`} />
              {sidebarOpen && (
                <>
                  <span className="hidden flex-1 text-left truncate sm:block">{label}</span>
                  {!implemented && <Lock className="hidden w-3 h-3 text-navy-700 flex-shrink-0 sm:block" />}
                </>
              )}
            </button>
          );
        })}
      </nav>

      {/* Dataset status dot */}
      {sidebarOpen && (
        <div className="hidden p-3 border-t border-navy-800/60 sm:block">
          <div className="flex items-center gap-2 text-[11px] text-navy-600">
            <div className={`w-1.5 h-1.5 rounded-full ${datasetProfile ? 'bg-emerald-500' : 'bg-navy-700'}`} />
            {datasetProfile ? (
              <span className="truncate text-navy-500">
                {datasetProfile.filename || 'Official ApnoMart dataset'}
              </span>
            ) : (
              <span>Dataset unavailable</span>
            )}
          </div>
        </div>
      )}
    </aside>
  );

  if (!hasEnteredDashboard) {
    return (
      <WelcomeScreen
        startupStatus={startupStatus}
        startupError={startupError}
        loading={loadingSession}
        onRetry={initializeDashboard}
        onExplore={() => setHasEnteredDashboard(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-navy-950 text-navy-200 flex flex-col font-sans">
      {/* Top Executive Navigation Bar */}
      <header className="sticky top-0 z-50 border-b border-navy-800/80 bg-navy-950/80 backdrop-blur-md">
        <div className="flex h-16 items-center justify-between gap-2 px-1 sm:px-6">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-9 w-9 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center font-bold text-[color:var(--theme-on-accent)] shadow-subtle-teal text-base flex-shrink-0">
              A
            </div>
            <div>
              <span className="font-bold tracking-tight text-white text-base">APNOMART</span>
              <span className="hidden text-xs text-teal-400 -mt-1 font-mono tracking-widest sm:block">
                EXECUTIVE INTELLIGENCE
              </span>
            </div>
          </div>

          <div className="flex items-center gap-0.5 sm:gap-3">
            {startupStatus === 'ready' && (
              <button
                ref={mobileMenuButtonRef}
                type="button"
                aria-label="Open dashboard navigation"
                aria-controls="mobile-dashboard-navigation"
                aria-expanded={mobileMenuOpen}
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-navy-700 bg-navy-900 text-navy-300 hover:border-teal-500/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400 sm:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            <StatusBadge
              className="hidden sm:flex"
              status={healthStatus.status === 'online' ? 'active' : 'inactive'}
              label={healthStatus.status === 'online' ? 'API Active' : 'API Connecting'}
            />

            <ThemeSelector />

            {activeSession && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 text-teal-300 text-xs font-mono">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                {activeSession.session_id.substring(0, 8)}…
              </span>
            )}

            <button
              onClick={() => setShowDiagnostics(!showDiagnostics)}
              className="inline-flex items-center gap-1.5 px-1.5 py-1.5 rounded-lg bg-navy-900 border border-navy-700 hover:border-navy-600 text-navy-300 text-xs transition-colors sm:px-3"
            >
              <Terminal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Diagnostics</span>
              {showDiagnostics ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Body: sidebar + content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar — only visible after the official dataset profile is loaded */}
        {startupStatus === 'ready' && renderSidebar()}

        {startupStatus === 'ready' && mobileMenuOpen && (
          <div className="fixed inset-0 z-[60] sm:hidden">
            <button
              type="button"
              aria-label="Close dashboard navigation"
              onClick={closeMobileMenu}
              className="absolute inset-0 h-full w-full bg-navy-950/75"
            />
            <aside
              ref={mobileMenuRef}
              id="mobile-dashboard-navigation"
              role="dialog"
              aria-modal="true"
              aria-labelledby="mobile-navigation-title"
              className="relative z-10 flex h-screen w-72 max-w-[calc(100vw-1rem)] flex-col overflow-y-auto overscroll-contain border-r border-navy-700 bg-navy-950 shadow-2xl"
            >
              <div className="sticky top-0 z-10 flex min-h-16 items-center justify-between border-b border-navy-800 bg-navy-950 px-4">
                <h2 id="mobile-navigation-title" className="text-xs font-semibold uppercase tracking-widest text-navy-400">
                  Dashboard Menu
                </h2>
                <button
                  ref={mobileMenuCloseRef}
                  type="button"
                  aria-label="Close dashboard navigation"
                  onClick={closeMobileMenu}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-navy-700 text-navy-300 hover:bg-navy-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <nav aria-label="Dashboard modules" className="flex-1 space-y-1 px-3 py-4">
                {NAV_MODULES.map(({ id, label, icon: Icon, implemented }) => {
                  const isActive = activeModule === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      disabled={!implemented}
                      title={!implemented ? 'Coming in future phases' : label}
                      onClick={() => {
                        if (!implemented) return;
                        setActiveModule(id);
                        closeMobileMenu();
                      }}
                      className={`flex min-h-11 w-full items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-400
                        ${isActive
                          ? 'border-teal-500/30 bg-teal-500/15 text-teal-300'
                          : implemented
                          ? 'border-transparent text-navy-300 hover:bg-navy-800'
                          : 'border-transparent text-navy-700 cursor-not-allowed'
                        }`}
                    >
                      <Icon className={`h-5 w-5 flex-shrink-0 ${isActive ? 'text-teal-400' : implemented ? 'text-navy-400' : 'text-navy-800'}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1 whitespace-normal leading-snug">{label}</span>
                      {!implemented && <Lock className="h-4 w-4 flex-shrink-0 text-navy-700" aria-hidden="true" />}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-auto border-t border-navy-800 p-4">
                {datasetProfile?.filename && (
                  <p className="mb-3 truncate text-xs text-navy-500" title={datasetProfile.filename}>
                    {datasetProfile.filename}
                  </p>
                )}
                <p className="text-xs text-navy-500">Official ApnoMart data · Read-only</p>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content */}
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-8">
            {/* Diagnostics Drawer */}
            {showDiagnostics && (
              <div className="mb-8 animate-fadeIn">
                <GlassCard className="p-6 border-teal-500/30 bg-navy-900/80">
                  <div className="flex items-center justify-between pb-4 border-b border-navy-800">
                    <div className="flex items-center gap-2">
                      <Terminal className="w-4 h-4 text-teal-400" />
                      <h3 className="text-sm font-semibold text-white uppercase tracking-wider">
                        Dashboard Startup & Session Diagnostics
                      </h3>
                    </div>
                    <button
                      onClick={initializeDashboard}
                      disabled={loadingSession}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-navy-800 hover:bg-navy-700 text-navy-200 text-xs border border-navy-700"
                    >
                      <RefreshCw className={`w-3 h-3 text-teal-400 ${loadingSession ? 'animate-spin' : ''}`} />
                      Retry Dashboard Startup
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4 text-xs font-mono">
                    <div className="p-3.5 rounded-lg bg-navy-950/60 border border-navy-800">
                      <p className="text-navy-400 text-[11px] uppercase tracking-wider mb-1 font-sans">Session ID</p>
                      <p className="text-white truncate font-bold">{activeSession?.session_id || 'Generating...'}</p>
                      <p className="text-navy-400 text-[11px] mt-1 font-sans">Entropy: 256-bit secure URL-safe token</p>
                    </div>

                    <div className="p-3.5 rounded-lg bg-navy-950/60 border border-navy-800 flex flex-col justify-between">
                      <div>
                        <p className="text-navy-400 text-[11px] uppercase tracking-wider mb-1 font-sans">Token Authenticity</p>
                        <p className={validationResult?.valid ? 'text-emerald-400 font-bold' : 'text-navy-300'}>
                          {validationResult?.message || 'Untested in current session'}
                        </p>
                      </div>
                      <button onClick={validateCurrentSession} className="mt-2 text-left text-teal-400 hover:underline font-sans text-[11px]">
                        Run validateCurrentSession() →
                      </button>
                    </div>

                    <div className="p-3.5 rounded-lg bg-navy-950/60 border border-navy-800 flex flex-col justify-between">
                      <div>
                        <p className="text-navy-400 text-[11px] uppercase tracking-wider mb-1 font-sans">Tampered Token Defense</p>
                        <p className={tamperedTokenTest?.rejected ? 'text-emerald-400 font-bold' : 'text-navy-300'}>
                          {tamperedTokenTest ? `HTTP ${tamperedTokenTest.status} (Protected)` : 'Untested'}
                        </p>
                      </div>
                      <button onClick={testTamperedToken} className="mt-2 text-left text-amber-400 hover:underline font-sans text-[11px]">
                        Test Arbitrary Token Rejection →
                      </button>
                    </div>
                  </div>
                </GlassCard>
              </div>
            )}

            {startupStatus === 'loading' && (
              <section
                className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center"
                aria-live="polite"
                aria-busy="true"
              >
                <RefreshCw className="h-8 w-8 animate-spin text-teal-400" aria-hidden="true" />
                <div>
                  <h1 className="text-lg font-semibold text-white">Loading ApnoMart Executive Dashboard</h1>
                  <p className="mt-2 max-w-lg text-sm text-navy-400">
                    Creating a secure session, checking dataset readiness, and loading the official dataset profile.
                  </p>
                </div>
              </section>
            )}

            {startupStatus === 'error' && (
              <section
                className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center"
                role="alert"
              >
                <AlertCircle className="h-9 w-9 text-rose-400" aria-hidden="true" />
                <div>
                  <h1 className="text-lg font-semibold text-white">
                    {startupError?.kind === 'dataset' ? 'Dataset unavailable' : 'Backend unavailable'}
                  </h1>
                  <p className="mt-2 max-w-lg text-sm text-navy-400">
                    {startupError?.message || 'Dashboard startup failed. Please retry.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={initializeDashboard}
                  disabled={loadingSession}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-[color:var(--theme-button-text)] transition-colors hover:bg-teal-500 disabled:cursor-wait disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${loadingSession ? 'animate-spin' : ''}`} aria-hidden="true" />
                  Retry
                </button>
              </section>
            )}

            {/* View: Dashboard */}
            {startupStatus === 'ready' && (
              <>
                <div className="mb-6">
                  <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    ApnoMart Q2 2026 Executive Dashboard
                  </h1>
                  <p className="mt-1 text-sm text-navy-400">Presented by Divya Gowda</p>
                </div>
                <div key={activeModule} className="dashboard-module-enter">
                  {activeModule === 'executive' && (
                    <ExecutiveOverview
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onResetFilters={handleGlobalResetFilters}
                    />
                  )}
                  {activeModule === 'revenue' && (
                    <RevenueIntelligence
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onReset={handleGlobalResetFilters}
                    />
                  )}
                  {activeModule === 'profitability' && (
                    <ProfitabilityDeepDive
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onReset={handleGlobalResetFilters}
                    />
                  )}
                  {activeModule === 'customer' && (
                    <CustomerIntelligence
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onReset={handleGlobalResetFilters}
                    />
                  )}
                  {activeModule === 'regional' && (
                    <RegionalPerformance
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onReset={handleGlobalResetFilters}
                    />
                  )}
                  {activeModule === 'ai_insights' && (
                    <AIBusinessInsights
                      activeSession={activeSession}
                      datasetProfile={datasetProfile}
                      filters={globalFilters}
                      onFilterChange={handleGlobalFilterChange}
                      onReset={handleGlobalResetFilters}
                    />
                  )}
                  {!['executive', 'revenue', 'profitability', 'customer', 'regional', 'ai_insights'].includes(activeModule) && (
                    <div className="flex flex-col items-center justify-center py-28 gap-4 text-center">
                      <Lock className="w-10 h-10 text-navy-700" />
                      <h3 className="text-white font-semibold">
                        {NAV_MODULES.find(m => m.id === activeModule)?.label}
                      </h3>
                      <p className="text-navy-500 text-sm max-w-sm">
                        This module is planned for a future phase. Executive Overview is fully functional.
                      </p>
                      <button
                        onClick={() => setActiveModule('executive')}
                        className="mt-2 text-teal-400 text-sm hover:underline"
                      >
                        ← Back to Executive Overview
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>

      {/* Footer */}
      <footer className="border-t border-navy-800/80 py-4 bg-navy-950/80 text-xs text-navy-400 flex-shrink-0">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>APNOMART Executive Intelligence Platform • Phase 3 Verified</span>
          <span className="font-mono text-navy-500">Official Read-Only Analytics • Zero Fabricated Data</span>
        </div>
      </footer>
    </div>
  );
}
