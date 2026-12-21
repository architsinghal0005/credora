import { useState, useEffect, useMemo } from 'react';
import {
  FileSpreadsheet,
  FileDown,
  RefreshCw,
  Loader2,
  IndianRupee,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ChevronRight,
  GitCompareArrows,
} from 'lucide-react';
import { getTransactions, uploadBankCSV } from '../services/api.js';
import { useCredora } from '../context/CredoraContext.jsx';
import { formatDateTime, formatINR } from '../utils/format.js';
import { exportTransactionsEvidencePdf } from '../utils/pdfExport.js';
import StatusBadge from './StatusBadge.jsx';

const FILTER_TABS = [
  { id: 'All', label: 'All' },
  { id: 'Matched', label: 'Matched' },
  { id: 'Pending', label: 'Pending' },
  { id: 'Unmatched / Fraud', label: 'Fraud' },
];

export default function OwnerDashboardView() {
  const { openFraudAlert } = useCredora();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('All');

  const [csvSummary, setCsvSummary] = useState(null);
  const [csvFileName, setCsvFileName] = useState('');
  const [uploadingCsv, setUploadingCsv] = useState(false);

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

    const totalCollected = matched.reduce(
      (sum, tx) => sum + Number(tx.amount || 0),
      0
    );
    const fraudSaved = fraud.reduce(
      (sum, tx) => sum + Number(tx.amount || 0),
      0
    );

    return {
      totalCollected,
      matchedCount: matched.length,
      pendingCount: pending.length,
      fraudCount: fraud.length,
      fraudSaved,
      totalCount: transactions.length,
    };
  }, [transactions]);

  const tabCounts = useMemo(
    () => ({
      All: stats.totalCount,
      Matched: stats.matchedCount,
      Pending: stats.pendingCount,
      'Unmatched / Fraud': stats.fraudCount,
    }),
    [stats]
  );

  const filteredTransactions = useMemo(() => {
    if (statusFilter === 'All') return transactions;
    return transactions.filter((tx) => tx.status === statusFilter);
  }, [transactions, statusFilter]);

  const handleCsvChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingCsv(true);
    setCsvFileName(file.name);
    setError('');
    try {
      const summary = await uploadBankCSV(file);
      setCsvSummary(summary);
    } catch (err) {
      setError(err.message || 'Failed to reconcile bank CSV.');
    } finally {
      setUploadingCsv(false);
      event.target.value = '';
    }
  };

  const handleOpenFraudRow = (tx) => {
    if (tx.status !== 'Unmatched / Fraud') return;
    openFraudAlert(tx.order_id, {
      title: 'Fraud Alert Details',
      banner: 'Unmatched / Fraudulent transaction blocked from settlement',
    });
  };

  const reconciliationTotal = csvSummary?.total_rows || 0;
  const matchedPct =
    reconciliationTotal > 0 ? (csvSummary.matched / reconciliationTotal) * 100 : 0;
  const pendingPct =
    reconciliationTotal > 0 ? (csvSummary.pending / reconciliationTotal) * 100 : 0;
  const fraudPct =
    reconciliationTotal > 0
      ? (csvSummary.fraud_or_unmatched / reconciliationTotal) * 100
      : 0;

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Owner Dashboard
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Monitor today&apos;s UPI collections, reconcile bank statements, and review blocked fraud alerts.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadTransactions}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => exportTransactionsEvidencePdf(filteredTransactions)}
            disabled={filteredTransactions.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 cursor-pointer disabled:opacity-50"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Top Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Total Collected Today</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <IndianRupee className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums text-slate-900">
            {formatINR(stats.totalCollected)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Matched Orders</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums text-emerald-700">
            {stats.matchedCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Pending Orders</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums text-amber-600">
            {stats.pendingCount}
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-rose-700">Blocked Frauds</p>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-extrabold tracking-tight tabular-nums text-rose-700">
            {stats.fraudCount}
          </p>
          <p className="mt-0.5 text-xs font-semibold tabular-nums text-rose-800/80">
            {formatINR(stats.fraudSaved)} saved
          </p>
        </div>
      </div>

      {/* Day-End 3-Way Reconciliation Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <GitCompareArrows className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Day-End 3-Way Reconciliation
              </h3>
              <p className="text-xs text-slate-600">
                Match Cashier Orders, UPI App Alerts, and your Bank Statement CSV in one click.
              </p>
            </div>
          </div>

          <label className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 cursor-pointer">
            {uploadingCsv ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Reconciling...</span>
              </>
            ) : (
              <>
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                <span>Upload Bank CSV</span>
              </>
            )}
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvChange}
              disabled={uploadingCsv}
              className="sr-only"
            />
          </label>
        </div>

        {csvSummary ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-800">
                Reconciliation Summary
                {csvFileName && (
                  <span className="ml-1.5 font-mono font-normal text-slate-500">
                    ({csvFileName})
                  </span>
                )}
              </span>
              <span className="font-semibold tabular-nums text-slate-700">
                {csvSummary.total_rows} total rows checked
              </span>
            </div>

            {/* Proportional 3-way bar */}
            <div
              className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200"
              role="img"
              aria-label={`Matched ${csvSummary.matched}, Pending ${csvSummary.pending}, Unmatched or Fraud ${csvSummary.fraud_or_unmatched}`}
            >
              <div
                className="h-full bg-emerald-500 transition-all"
                style={{ width: `${matchedPct}%` }}
              />
              <div
                className="h-full bg-amber-400 transition-all"
                style={{ width: `${pendingPct}%` }}
              />
              <div
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${fraudPct}%` }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center sm:gap-4">
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <p className="text-[11px] font-medium text-emerald-700">Matched</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-800">
                  {csvSummary.matched}
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white p-3">
                <p className="text-[11px] font-medium text-amber-700">Pending</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-amber-800">
                  {csvSummary.pending}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-white p-3">
                <p className="text-[11px] font-medium text-rose-700">Unmatched / Fraud</p>
                <p className="mt-0.5 text-lg font-extrabold tabular-nums text-rose-800">
                  {csvSummary.fraud_or_unmatched}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-3 text-xs text-slate-500">
            No bank statement uploaded yet today. Upload a <span className="font-mono font-medium text-slate-700">.csv</span> file to compare Matched vs. Pending vs. Unmatched/Fraud entries.
          </p>
        )}
      </div>

      {/* Filterable Transactions Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">Transactions</h3>
            <p className="text-xs text-slate-500">
              Tap any Fraud row to inspect forensic details and export evidence.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter transactions by status"
            className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1"
          >
            {FILTER_TABS.map((tab) => {
              const isActive = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isActive
                        ? tab.id === 'Unmatched / Fraud'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-slate-100 text-slate-700'
                        : 'bg-slate-200/70 text-slate-600'
                    }`}
                  >
                    {tabCounts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Loading transactions...</span>
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No transactions found in this category.
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <ul className="divide-y divide-slate-100 md:hidden">
              {filteredTransactions.map((tx) => {
                const isFraud = tx.status === 'Unmatched / Fraud';
                return (
                  <li
                    key={tx.order_id}
                    onClick={isFraud ? () => handleOpenFraudRow(tx) : undefined}
                    onKeyDown={
                      isFraud
                        ? (e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleOpenFraudRow(tx);
                            }
                          }
                        : undefined
                    }
                    role={isFraud ? 'button' : undefined}
                    tabIndex={isFraud ? 0 : undefined}
                    className={`px-4 py-3.5 space-y-1.5 ${
                      isFraud
                        ? 'bg-rose-50/50 active:bg-rose-100/70 cursor-pointer'
                        : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900">
                        {tx.order_id}
                      </span>
                      <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-slate-900">
                        {formatINR(tx.amount)}
                        {isFraud && (
                          <ChevronRight className="h-4 w-4 text-rose-600" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-slate-500">
                        UTR: {tx.utr}
                      </span>
                      <StatusBadge status={tx.status} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{formatDateTime(tx.timestamp)}</span>
                      {isFraud && (
                        <span className="font-semibold text-rose-700">
                          Tap for Fraud Alert
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Order ID</th>
                    <th className="px-5 py-3">Time</th>
                    <th className="px-5 py-3 text-right">Amount (₹)</th>
                    <th className="px-5 py-3">UTR</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTransactions.map((tx) => {
                    const isFraud = tx.status === 'Unmatched / Fraud';
                    return (
                      <tr
                        key={tx.order_id}
                        onClick={isFraud ? () => handleOpenFraudRow(tx) : undefined}
                        onKeyDown={
                          isFraud
                            ? (e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  handleOpenFraudRow(tx);
                                }
                              }
                            : undefined
                        }
                        role={isFraud ? 'button' : undefined}
                        tabIndex={isFraud ? 0 : undefined}
                        className={
                          isFraud
                            ? 'bg-rose-50/40 transition hover:bg-rose-100/60 cursor-pointer focus:outline-none focus:ring-2 focus:ring-inset focus:ring-rose-500'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-5 py-3 font-mono text-xs font-bold text-slate-900">
                          {tx.order_id}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {formatDateTime(tx.timestamp)}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-slate-900">
                          {formatINR(tx.amount)}
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-600">
                          {tx.utr}
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge status={tx.status} />
                            {isFraud && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-rose-700">
                                View Alert
                                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
