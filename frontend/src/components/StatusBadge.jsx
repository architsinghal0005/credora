export default function StatusBadge({ status }) {
  if (status === 'Matched') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 dark:shadow-[0_0_10px_rgba(16,185,129,0.12)]">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" aria-hidden="true" />
        <span>Matched</span>
      </span>
    );
  }

  if (status === 'Pending') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300 dark:shadow-[0_0_10px_rgba(245,158,11,0.12)]">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400 animate-pulse" aria-hidden="true" />
        <span>Pending</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300 dark:shadow-[0_0_10px_rgba(244,63,94,0.15)]">
      <span className="h-1.5 w-1.5 rounded-full bg-rose-500 dark:bg-rose-400" aria-hidden="true" />
      <span>Unmatched / Fraud</span>
    </span>
  );
}
