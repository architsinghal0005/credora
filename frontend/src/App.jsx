import { useState, useEffect } from 'react';
import {
  QrCode,
  ScanSearch,
  LayoutDashboard,
  Sun,
  Moon,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CredoraProvider, useCredora } from './context/CredoraContext.jsx';
import CredoraLogo from './components/CredoraLogo.jsx';
import HomeView from './components/HomeView.jsx';
import CashierView from './components/CashierView.jsx';
import ScreenshotCheckerView from './components/ScreenshotCheckerView.jsx';
import OwnerDashboardView from './components/OwnerDashboardView.jsx';
import FraudEvidenceModal from './components/FraudEvidenceModal.jsx';
import JudgeDemoSandbox from './components/JudgeDemoSandbox.jsx';
import InteractiveDotCanvas from './components/InteractiveDotCanvas.jsx';

const TABS = [
  { id: 'cashier', label: 'Cashier', shortLabel: 'Cashier', icon: QrCode },
  { id: 'checker', label: 'Screenshot Checker', shortLabel: 'Checker', icon: ScanSearch },
  { id: 'owner', label: 'Owner Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
];

function CredoraShell() {
  const {
    activeTab,
    setActiveTab,
    fraudModalOpen,
    fraudLoading,
    fraudEvidence,
    closeFraudAlert,
    theme,
    toggleTheme,
    soundMuted,
    toggleSoundMuted,
  } = useCredora();

  const [showSplash, setShowSplash] = useState(true);
  const [splashFading, setSplashFading] = useState(false);

  useEffect(() => {
    const fadeTimer = setTimeout(() => setSplashFading(true), 2500);
    const hideTimer = setTimeout(() => setShowSplash(false), 3000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  return (
    <div className="relative min-h-screen flex flex-col bg-[#F4F6FB] text-slate-900 dark:bg-[#090D16] dark:text-slate-100 transition-colors duration-200">
      {showSplash && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 z-50 flex items-center justify-center bg-[#090D16] text-white transition-opacity duration-500 ${
            splashFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <CredoraLogo size="lg" layout="stacked" animate />
        </div>
      )}
      <InteractiveDotCanvas />
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#090D16]/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center text-slate-900 dark:text-white transition-opacity hover:opacity-85 cursor-pointer"
            aria-label="Go to Credora Home"
          >
            <CredoraLogo size="sm" layout="compact" animate />
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary navigation"
            className="relative hidden md:grid grid-cols-3 items-center gap-1 rounded-xl border border-slate-200/70 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-[#111827]"
          >
            {/* Sliding active pill indicator */}
            {TABS.some((t) => t.id === activeTab) && (
              <span
                aria-hidden="true"
                style={{
                  transform: `translateX(${TABS.findIndex((t) => t.id === activeTab) * 100}%)`,
                }}
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out dark:bg-slate-800"
              />
            )}

            {TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 overflow-hidden rounded-lg p-[1.5px] transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'active-tab-beam shadow-xs'
                      : 'hover:-translate-y-0.5 hover:shadow-[0_0_12px_rgba(20,184,166,0.18)]'
                  }`}
                >
                  <span
                    className={`relative z-10 flex items-center justify-center gap-2 rounded-[7px] px-3.5 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-white text-teal-800 dark:bg-slate-800 dark:text-teal-300'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Status & Controls */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 whitespace-nowrap rounded-full border border-emerald-200/90 bg-emerald-50/90 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <span>Bank Feed Connected</span>
            </div>

            <button
              type="button"
              onClick={toggleSoundMuted}
              aria-label={soundMuted ? 'Unmute sound alerts' : 'Mute sound alerts'}
              title={soundMuted ? 'Sound alerts muted' : 'Sound alerts active'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {soundMuted ? (
                <VolumeX className="h-4 w-4 text-rose-500" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-[#111827] dark:text-amber-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        key={activeTab}
        className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-32 sm:px-6 md:pb-24 animate-fade-slide"
      >
        {activeTab === 'home' && <HomeView isSplashDone={splashFading} />}
        {activeTab === 'cashier' && <CashierView />}
        {activeTab === 'checker' && <ScreenshotCheckerView />}
        {activeTab === 'owner' && <OwnerDashboardView />}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden safe-pb dark:border-slate-800 dark:bg-[#090D16]/95"
      >
        <div className="grid grid-cols-3">
          {TABS.map(({ id, label, shortLabel, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-label={label}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 active:text-slate-800 dark:text-slate-400'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-teal-600 dark:bg-teal-400"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.25 : 1.75} aria-hidden="true" />
                <span className="truncate">{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Judge Demo Sandbox */}
      <JudgeDemoSandbox />

      {/* Global Fraud Alert Popup Modal */}
      <FraudEvidenceModal
        open={fraudModalOpen}
        loading={fraudLoading}
        evidence={fraudEvidence}
        onClose={closeFraudAlert}
      />
    </div>
  );
}

export default function App() {
  return (
    <CredoraProvider>
      <CredoraShell />
    </CredoraProvider>
  );
}
