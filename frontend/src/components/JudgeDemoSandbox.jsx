import { useState } from 'react';
import {
  FlaskConical,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Loader2,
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
  } = useCredora();

  return (
    <aside
      aria-label="Judge Demo Controls"
      className="fixed right-3 bottom-20 z-40 sm:right-5 md:bottom-5 max-w-[calc(100vw-1.5rem)]"
    >
      <div className="overflow-hidden rounded-2xl border border-slate-700/90 bg-slate-900 text-white shadow-2xl">
        {/* Collapse Toggle Header */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs font-bold tracking-wide hover:bg-slate-800 transition cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-teal-400" aria-hidden="true" />
            <span>Judge Demo Controls</span>
            {activeOrder?.order_id && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-teal-300">
                {activeOrder.order_id}
              </span>
            )}
          </span>
          {expanded ? (
            <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
        </button>

        {/* Collapsible Actions */}
        {expanded && (
          <div className="w-[300px] sm:w-[320px] border-t border-slate-700/80 p-3 space-y-2">
            <p className="px-1 text-[11px] leading-snug text-slate-400">
              Override the active order state live from any tab (auto-creates a demo order if none is open).
            </p>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoRealPayment}
              className="flex w-full items-center gap-2.5 rounded-xl bg-emerald-600/95 px-3.5 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-55 cursor-pointer"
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
              className="flex w-full items-center gap-2.5 rounded-xl bg-amber-500/95 px-3.5 py-2.5 text-left text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-55 cursor-pointer"
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Simulate Delayed Payment</p>
                <p className="text-[10px] font-normal text-amber-950/90">
                  Keeps QR amber + bank-delay warning
                </p>
              </div>
            </button>

            <button
              type="button"
              disabled={demoBusy}
              onClick={triggerDemoFakeScreenshot}
              className="flex w-full items-center gap-2.5 rounded-xl bg-rose-600/95 px-3.5 py-2.5 text-left text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-55 cursor-pointer"
            >
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-bold">Simulate Fake/Reused Screenshot</p>
                <p className="text-[10px] font-normal text-rose-100">
                  Triggers red alert + opens Fraud Modal
                </p>
              </div>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
