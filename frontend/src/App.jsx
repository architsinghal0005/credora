import { ShieldCheck, QrCode, ScanSearch, LayoutDashboard } from 'lucide-react';
import { CredoraProvider, useCredora } from './context/CredoraContext.jsx';
import CashierView from './components/CashierView.jsx';
import ScreenshotCheckerView from './components/ScreenshotCheckerView.jsx';
import OwnerDashboardView from './components/OwnerDashboardView.jsx';
import FraudEvidenceModal from './components/FraudEvidenceModal.jsx';
import JudgeDemoSandbox from './components/JudgeDemoSandbox.jsx';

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
  } = useCredora();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="leading-tight">
              <h1 className="text-base font-bold tracking-tight text-slate-900">Credora</h1>
              <p className="text-[11px] font-medium text-slate-500">
                UPI Reconciliation &amp; Fraud Shield
              </p>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-xl bg-slate-100 p-1"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Active</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-32 sm:px-6 md:pb-24">
        {activeTab === 'cashier' && <CashierView />}
        {activeTab === 'checker' && <ScreenshotCheckerView />}
        {activeTab === 'owner' && <OwnerDashboardView />}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden safe-pb"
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
                  isActive ? 'text-teal-700' : 'text-slate-500 active:text-slate-800'
                }`}
              >
                {isActive && (
                  <span
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-teal-700"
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
