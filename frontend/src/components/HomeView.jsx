import { useState, useEffect } from 'react';
import { QrCode, ScanSearch, LayoutDashboard, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useCredora } from '../context/CredoraContext.jsx';

const HEADLINE_TEXT = 'Every payment verified before goods leave the counter.';

const STEPS = [
  { num: '01', label: 'Lock Amount & QR' },
  { num: '02', label: 'Verify Real Credit' },
  { num: '03', label: 'Reconcile & Protect' },
];

function BentoRowCard({ children, onClick }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const ry = (x - 0.5) * 5;
    const rx = (0.5 - y) * 5;
    setTilt({ rx, ry, mx: x * 100, my: y * 100, hovering: true });
  };

  const handleMouseLeave = () => {
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, hovering: false }));
  };

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
      className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 p-5 text-left shadow-sm backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:shadow-lg dark:border-white/10 dark:bg-[#0B111B]/80 dark:hover:border-emerald-500/40 cursor-pointer"
    >
      <span
        aria-hidden="true"
        style={{
          opacity: tilt.hovering ? 1 : 0,
          background: `radial-gradient(280px circle at ${tilt.mx}% ${tilt.my}%, rgba(16, 185, 129, 0.12), transparent 60%)`,
        }}
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
      />
      {children}
    </button>
  );
}

export default function HomeView({ isSplashDone = true }) {
  const { setActiveTab } = useCredora();
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    if (!isSplashDone) {
      setTypedCount(0);
      return undefined;
    }

    setTypedCount(0);
    const intervalId = setInterval(() => {
      setTypedCount((prev) => {
        if (prev >= HEADLINE_TEXT.length) {
          clearInterval(intervalId);
          return prev;
        }
        return prev + 1;
      });
    }, 35);

    return () => {
      clearInterval(intervalId);
    };
  }, [isSplashDone]);

  const isTypingDone = typedCount >= HEADLINE_TEXT.length;

  return (
    <div className="relative mx-auto flex min-h-[calc(100vh-88px)] max-w-7xl flex-col justify-center px-2 py-4 sm:px-6 lg:py-8 animate-fade-slide">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      {/* Left Column: Editorial Hero + Structured Bullets + Timeline */}
      <section className="lg:col-span-6 space-y-6 text-left">
        <h2 className="relative text-3xl font-bold leading-[1.1] tracking-tight text-slate-900 sm:text-5xl dark:text-white">
          <span aria-hidden="true" className="invisible select-none">
            {HEADLINE_TEXT}
          </span>
          <span className="absolute inset-0">
            {HEADLINE_TEXT.slice(0, typedCount)}
            <span
              aria-hidden="true"
              className={`ml-0.5 inline-block font-light text-emerald-500 transition-opacity duration-700 ${
                isTypingDone ? 'opacity-0' : 'animate-pulse opacity-100'
              }`}
            >
              |
            </span>
          </span>
        </h2>

        <ul className="space-y-2.5 text-sm font-medium text-slate-800 dark:text-slate-200">
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Zero-hardware dynamic QR</span>
          </li>
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Screenshot forensics</span>
          </li>
          <li className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>Tamper-proof payment shield</span>
          </li>
        </ul>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => setActiveTab('cashier')}
            className="group relative overflow-hidden inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-600 active:scale-[0.99] cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 h-full w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent animate-border-beam"
            />
            <span className="relative">Launch Cashier</span>
            <ArrowRight className="relative h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/90 px-5 py-3 text-sm font-semibold text-slate-800 backdrop-blur transition hover:border-slate-400 hover:bg-slate-50 dark:border-white/15 dark:bg-[#0B111B]/80 dark:text-slate-200 dark:hover:border-white/25 dark:hover:bg-white/5 cursor-pointer"
          >
            <span>Check a Screenshot</span>
          </button>
        </div>

        {/* Relocated 3-Step Timeline Strip */}
        <div className="pt-6 border-t border-slate-200/80 dark:border-white/10">
          <div className="relative flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-6 right-6 hidden -translate-y-1/2 sm:block"
            >
              <div className="relative h-[1px] w-full bg-slate-200 dark:bg-white/10">
                <span className="absolute -top-[3px] h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.9)] animate-step-travel" />
              </div>
            </div>

            {STEPS.map((step) => (
              <div
                key={step.num}
                className="relative z-10 inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs shadow-2xs dark:border-white/10 dark:bg-[#0B111B]"
              >
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {step.num}.
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {step.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Right Column: Centered Fintech Label + 3 Stacked Interactive Module Cards */}
      <section aria-label="Core Modules" className="lg:col-span-6 flex flex-col">
        <div className="w-full flex justify-center mb-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-1.5 font-mono text-xs sm:text-[13px] uppercase tracking-[0.18em] text-emerald-700 backdrop-blur dark:border-emerald-500/20 dark:text-emerald-300/90">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <span>UPI Reconciliation &amp; Fraud Shield</span>
          </div>
        </div>

        <div className="flex flex-col gap-4">
        {/* 1. Cashier Mode */}
        <BentoRowCard onClick={() => setActiveTab('cashier')}>
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-emerald-400">
                <QrCode className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cashier Mode
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Generate single-use dynamic QR codes locked to the exact bill amount with instant audio confirmation.
                </p>
              </div>
            </div>

            {/* Compact Animated QR Scan Preview */}
            <div
              aria-hidden="true"
              className="relative hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 dark:border-white/10 dark:bg-[#070B12]"
            >
              <div className="grid grid-cols-3 gap-1 w-full h-full opacity-80">
                {Array.from({ length: 9 }).map((_, i) => (
                  <span
                    key={i}
                    className={`rounded-[1px] ${
                      [0, 1, 3, 4, 6, 8].includes(i)
                        ? 'bg-slate-800 dark:bg-slate-200'
                        : 'bg-slate-200 dark:bg-slate-700'
                    }`}
                  />
                ))}
              </div>
              <span className="absolute inset-x-1.5 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.9)] animate-laser-sweep" />
            </div>
          </div>
        </BentoRowCard>

        {/* 2. Screenshot Checker */}
        <BentoRowCard onClick={() => setActiveTab('checker')}>
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-emerald-400">
                <ScanSearch className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Screenshot Checker
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Extract UTR details and detect edited, reused, or spoofed payment screenshots against the bank ledger.
                </p>
              </div>
            </div>

            {/* Subtle Animated OCR Bracket Pulse */}
            <div
              aria-hidden="true"
              className="relative hidden sm:flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-emerald-500/40 bg-emerald-500/5"
            >
              <span className="h-7 w-7 rounded border-2 border-emerald-400/80 animate-pulse" />
            </div>
          </div>
        </BentoRowCard>

        {/* 3. Owner Dashboard */}
        <BentoRowCard onClick={() => setActiveTab('owner')}>
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-teal-700 dark:border-white/10 dark:bg-white/5 dark:text-emerald-400">
                <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Owner Dashboard
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  Reconcile POS bills against bank statements and export 1-click PDF evidence packs for flagged disputes.
                </p>
              </div>
            </div>

            {/* Subtle Animated Abstract Reconciliation Bars */}
            <div
              aria-hidden="true"
              className="hidden sm:flex h-16 w-16 shrink-0 items-end justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070B12]"
            >
              <span className="w-1.5 h-5 rounded-full bg-teal-500/70 animate-reconcile-bar" />
              <span
                className="w-1.5 h-9 rounded-full bg-emerald-400/85 animate-reconcile-bar"
                style={{ animationDelay: '0.35s' }}
              />
              <span
                className="w-1.5 h-6 rounded-full bg-teal-400/70 animate-reconcile-bar"
                style={{ animationDelay: '0.7s' }}
              />
            </div>
          </div>
        </BentoRowCard>
        </div>
      </section>
      </div>
    </div>
  );
}
