const VARIANT_STYLES = {
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Matched: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  SAFE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  WAITING: 'bg-amber-50 text-amber-700 border-amber-200',
  Pending: 'bg-amber-50 text-amber-700 border-amber-200',
  MISMATCHED: 'bg-amber-50 text-amber-700 border-amber-200',
  REUSED: 'bg-orange-50 text-orange-700 border-orange-200',
  FAKE: 'bg-rose-50 text-rose-700 border-rose-200',
  FAKE_BLOCKED: 'bg-rose-50 text-rose-700 border-rose-200',
  'Unmatched / Fraud': 'bg-rose-50 text-rose-700 border-rose-200',
};

const LABEL_MAP = {
  FAKE_BLOCKED: 'Fake Blocked',
};

export default function StatusBadge({ status }) {
  const styles =
    VARIANT_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const label = LABEL_MAP[status] || status;

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styles}`}
    >
      {label}
    </span>
  );
}
