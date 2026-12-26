import { useState } from 'react';
import {
  Zap,
  ChevronDown,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Loader2,
  Radio,
} from 'lucide-react';
import { useCredora } from '../context/CredoraContext.jsx';

export default function JudgeDemoSandbox() {
  const [expanded, setExpanded] = useState(false);
  const {
    activeOrder,
    demoBusy,
    triggerDemoRealPayment,
    triggerDemoDelayedPayment,
    triggerDemoFakeScreenshot,
    triggerDemoBazaarAlert,
  } = useCredora();

  return (
    <aside
      aria-label="Judge Demo Controls"
      className="fixed right-3 bottom-20 z-40 sm:right-5 md:bottom-5"
    >
      {!expanded ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-expanded={false}
          className="inline-flex items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-slate-900/25 backdrop-blur transition-all hover:scale-[1.03] hover:bg-slate-800 dark:border-slate-700 dark:bg-[#111827]/95 cursor-pointer"
        >
          <Zap className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          <span>Demo Controls</span>
          {activeOrder?.order_id && (
            <span className="rounded-full bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
              {activeOrder.order_id}
            </span>
          )}
        </button>
      ) : (
        <div className="w-[290px] sm:w-[310px] overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900/95 text-white shadow-2xl backdrop-blur-md animate-fade-slide">
          <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-bold tracking-wide">
              <Zap className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Demo Controls</span>
              {activeOrder?.order_id && (
                <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
                  {activeOrder.order_id}
                </span>
              )}
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="Collapse Demo Controls"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
            >
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3 space-y-2">
            <p className="px-1 text-[11px] leading-snug text-slate-400">
              Override active order state live (auto-creates a demo order if none is open).
            </p>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoRealPayment}
              className="flex w-full items-center gap-2.5 rounded-xl bg-emerald-600/95 px-3 py-2 text-left text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-55 cursor-pointer"
            >
              {demoBusy ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-bold">Simulate Real Payment</p>
                <p className="text-[10px] font-normal text-emerald-100">
                  Turns QR green + plays voice alert
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoDelayedPayment}
              className="flex w-full items-center gap-2.5 rounded-xl bg-amber-600/95 px-3 py-2 text-left text-xs font-semibold text-white transition hover:bg-amber-500 disabled:opacity-55 cursor-pointer"
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Simulate Delayed Payment</p>
                <p className="text-[10px] font-normal text-amber-100">
                  Shows bank delay warning
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoFakeScreenshot}
              className="flex w-full items-center gap-2.5 rounded-xl bg-rose-600/95 px-3 py-2 text-left text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-55 cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Simulate Fake Screenshot</p>
                <p className="text-[10px] font-normal text-rose-100">
                  Triggers FAKE_BLOCKED + Fraud Modal
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoBazaarAlert}
              className="flex w-full items-center gap-2.5 rounded-xl bg-violet-600/95 px-3 py-2 text-left text-xs font-semibold text-white transition hover:bg-violet-500 disabled:opacity-55 cursor-pointer"
            >
              <Radio className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Simulate Nearby Alert</p>
                <p className="text-[10px] font-normal text-violet-100">
                  Broadcasts Bazaar Shield warning
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
