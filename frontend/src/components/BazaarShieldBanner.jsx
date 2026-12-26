import { Radio, ShieldAlert, X } from 'lucide-react';
import { useState } from 'react';
import { useCredora } from '../context/CredoraContext.jsx';

export default function BazaarShieldBanner() {
  const { bazaarAlerts } = useCredora();
  const [dismissedId, setDismissedId] = useState(null);

  const latest = bazaarAlerts?.[0];
  if (!latest || latest.id === dismissedId) return null;

  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 shadow-xs dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-200"
    >
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
          <Radio className="h-4 w-4 animate-pulse" aria-hidden="true" />
        </div>
        <div>
          <p className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bazaar Shield Alert · Pincode {latest.pincode}</span>
          </p>
          <p className="mt-0.5 text-[11px] opacity-90">
            {latest.reason}
            {latest.utr ? ` · UTR ${latest.utr}` : ''}
            {latest.vpa ? ` · VPA ${latest.vpa}` : ''}
            {latest.report_count > 1 ? ` · Reported ${latest.report_count}×` : ''}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setDismissedId(latest.id)}
        aria-label="Dismiss Bazaar Shield alert"
        className="rounded-lg p-1 text-amber-700/70 transition hover:bg-amber-500/15 hover:text-amber-900 dark:text-amber-300/70 dark:hover:text-amber-100 cursor-pointer"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
