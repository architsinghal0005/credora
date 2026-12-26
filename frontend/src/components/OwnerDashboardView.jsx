import { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  RefreshCw,
  RotateCcw,
  Loader2,
  ChevronRight,
  GitCompareArrows,
  Lock,
  LogOut,
} from 'lucide-react';
import { getTransactions, uploadBankCSV, resetDashboard } from '../services/api.js';
import { useCredora } from '../context/CredoraContext.jsx';
import { formatDateTime, formatINR } from '../utils/format.js';
import { exportTransactionsEvidencePdf } from '../utils/pdfExport.js';
import StatusBadge from './StatusBadge.jsx';
import BazaarShieldBanner from './BazaarShieldBanner.jsx';

const FILTER_TABS = [
  { id: 'All', label: 'All' },
  { id: 'Matched', label: 'Matched' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Unmatched / Fraud', label: 'Fraud' },
];

function useCountUp(target, duration = 450) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    const startVal = display;
    const diff = target - startVal;
    if (diff === 0) return;
    let rafId;
    const start = performance.now();
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + diff * eased));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);
  return display;
}

export default function OwnerDashboardView() {
  const { openFraudAlert } = useCredora();
  const csvInputRef = useRef(null);

  const [isAuthed, setIsAuthed] = useState(() => {
    try {
      return localStorage.getItem('credora_owner_authed') === '1';
    } catch {
      return false;
    }
  });
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState('');

  const handleLogin = (event) => {
    event.preventDefault();
    if (loginUser.trim() === 'user1' && loginPass === 'credora1') {
      setIsAuthed(true);
      setLoginError('');
      try {
        localStorage.setItem('credora_owner_authed', '1');
      } catch {
        // Ignore storage errors
      }
    } else {
      setLoginError('Invalid username or password.');
    }
  };

  const handleLogout = () => {
    setIsAuthed(false);
    setLoginUser('');
    setLoginPass('');
    setLoginError('');
    try {
      localStorage.removeItem('credora_owner_authed');
    } catch {
      // Ignore storage errors
    }
  };

  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [csvSummary, setCsvSummary] = useState(() => {
    try {
      const saved = localStorage.getItem('credora_last_csv');
      return saved ? JSON.parse(saved).summary || null : null;
    } catch {
      return null;
    }
  });
  const [csvFileName, setCsvFileName] = useState(() => {
    try {
      const saved = localStorage.getItem('credora_last_csv');
      return saved ? JSON.parse(saved).fileName || '' : '';
    } catch {
      return '';
    }
  });
  const [uploadingCsv, setUploadingCsv] = useState(false);
  const [resetting, setResetting] = useState(false);

  const [error, setError] = useState('');

  const loadTransactions = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getTransactions();
      setTransactions(data);
    } catch (err) {
      setError(err.message || 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTransactions();
  }, []);

  const stats = useMemo(() => {
    const matched = transactions.filter((tx) => tx.status === 'Matched');
    const pending = transactions.filter((tx) => tx.status === 'Pending');
    const fraud = transactions.filter((tx) => tx.status === 'Unmatched / Fraud');

    const totalCollected = matched.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
    const fraudSaved = fraud.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

    return {
      totalCollected,
      matchedCount: matched.length,
      pendingCount: pending.length,
      fraudCount: fraud.length,
      fraudSaved,
      totalCount: transactions.length,
    };
  }, [transactions]);

  const animCollected = useCountUp(stats.totalCollected);
  const animMatched = useCountUp(stats.matchedCount);
  const animPending = useCountUp(stats.pendingCount);
  const animFraudSaved = useCountUp(stats.fraudSaved);

  const filteredTransactions = useMemo(() => {
    if (statusFilter === 'All') return transactions;
    return transactions.filter((tx) => tx.status === statusFilter);
  }, [transactions, statusFilter]);

  const handleCsvChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setCsvFileName(file.name);
    setUploadingCsv(true);
    setError('');
    try {
      const summary = await uploadBankCSV(file);
      setCsvSummary(summary);
      try {
        localStorage.setItem(
          'credora_last_csv',
          JSON.stringify({ fileName: file.name, summary })
        );
      } catch {
        // Ignore storage quota errors
      }
      await loadTransactions();
    } catch (err) {
      setError(err.message || 'Failed to reconcile CSV.');
    } finally {
      setUploadingCsv(false);
      event.target.value = '';
    }
  };

  const handleReset = async () => {
    setResetting(true);
    setError('');
    try {
      await resetDashboard();
      localStorage.removeItem('credora_last_csv');
      setCsvFileName('');
      setCsvSummary(null);
      await loadTransactions();
    } catch (err) {
      setError(err.message || 'Failed to reset dashboard.');
    } finally {
      setResetting(false);
    }
  };

  const activeFilterIdx = Math.max(
    0,
    FILTER_TABS.findIndex((t) => t.id === statusFilter)
  );

  const matchedPct =
    csvSummary && csvSummary.total_rows > 0
      ? Math.round((csvSummary.matched / csvSummary.total_rows) * 100)
      : 0;

  if (!isAuthed) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200/90 bg-white/90 p-6 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-400">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Owner Admin Login
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Sign in to access the Owner Dashboard &amp; reconciliation ledger.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="owner-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Username
              </label>
              <input
                id="owner-username"
                type="text"
                autoComplete="username"
                value={loginUser}
                onChange={(e) => setLoginUser(e.target.value)}
                placeholder="Enter username"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="owner-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Password
              </label>
              <input
                id="owner-password"
                type="password"
                autoComplete="current-password"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                placeholder="Enter password"
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-white/10 dark:bg-black/40 dark:text-white"
              />
            </div>

            {loginError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-600 cursor-pointer"
            >
              Sign In
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <BazaarShieldBanner />
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Owner Dashboard
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time POS ledger, day-end 3-way bank reconciliation, and dispute exports
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#0B111B]/80 dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/10 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => exportTransactionsEvidencePdf(transactions)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-teal-600 cursor-pointer"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#0B111B]/80 dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/10 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards with Count-Up & Hover Lift */}
      <section className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-400 dark:border-white/10 dark:bg-[#0B111B]/80 dark:hover:border-emerald-500/40">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Collected
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatINR(animCollected)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 dark:border-white/10 dark:bg-[#0B111B]/80 dark:hover:border-teal-500/40">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Matched
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {animMatched}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 dark:border-white/10 dark:bg-[#0B111B]/80 dark:hover:border-amber-500/40">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {animPending}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white/90 p-4 shadow-xs backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-rose-400 dark:border-rose-500/25 dark:bg-[#0B111B]/80 dark:hover:border-rose-500/50">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600 dark:text-rose-300/80">
            Blocked Frauds
          </p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {formatINR(animFraudSaved)}
          </p>
        </div>
      </section>

      {/* Day-End 3-Way Reconciliation Card */}
      <section className="rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-400">
              <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Day-End 3-Way Reconciliation
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload your bank statement CSV to match UTRs against POS orders
              </p>
            </div>
          </div>

          <div>
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              disabled={uploadingCsv}
              className="inline-flex items-center gap-2 rounded-xl border border-teal-500/35 bg-teal-500/15 px-4 py-2 text-xs font-semibold text-teal-300 transition hover:bg-teal-500/25 disabled:opacity-55 cursor-pointer"
            >
              {uploadingCsv ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{uploadingCsv ? 'Reconciling...' : 'Upload Bank CSV'}</span>
            </button>
          </div>
        </div>

        {csvSummary && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-[#070B12]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-300">
                Reconciled <span className="font-mono text-white">{csvFileName}</span>
              </span>
              <span className="font-mono font-bold text-emerald-400">
                {matchedPct}% Matched ({csvSummary.matched}/{csvSummary.total_rows})
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${matchedPct}%` }}
              />
            </div>
            <div className="flex flex-wrap gap-4 pt-1 font-mono text-[11px] text-slate-400">
              <span>Matched: <strong className="text-emerald-400">{csvSummary.matched}</strong></span>
              <span>Pending: <strong className="text-amber-400">{csvSummary.pending}</strong></span>
              <span>Fraud / Unmatched: <strong className="text-rose-400">{csvSummary.fraud_or_unmatched}</strong></span>
            </div>
          </div>
        )}
      </section>

      {error && (
        <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
          {error}
        </p>
      )}

      {/* Transactions Ledger Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Transactions Ledger</h3>

          {/* Sliding Pill Filter Tabs */}
          <div className="relative grid grid-cols-4 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#070B12]">
            <span
              aria-hidden="true"
              style={{ transform: `translateX(${activeFilterIdx * 100}%)` }}
              className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out dark:bg-white/10"
            />
            {FILTER_TABS.map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`relative z-10 px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:bg-[#070B12]/70 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Order ID</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">UTR</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Timestamp</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500 dark:text-slate-400">
                    Loading transactions...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500 dark:text-slate-400">
                    No transactions match this filter.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr
                    key={tx.order_id}
                    className="transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                  >
                    <td className="px-5 py-3.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                      {tx.order_id}
                    </td>
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatINR(tx.amount)}
                    </td>
                    <td className="px-5 py-3.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {tx.utr}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={tx.status} />
                    </td>
                    <td className="px-5 py-3.5 text-slate-500 dark:text-slate-400">
                      {formatDateTime(tx.timestamp)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {tx.status === 'Unmatched / Fraud' ? (
                        <button
                          type="button"
                          onClick={() => openFraudAlert(tx.order_id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300 dark:hover:bg-rose-500/25 cursor-pointer"
                        >
                          <span>Inspect</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-600">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
