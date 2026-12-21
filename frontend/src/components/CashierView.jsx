import { useState, useEffect, useCallback } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  IndianRupee,
  QrCode,
  RefreshCw,
  CheckCircle2,
  ShieldAlert,
  Volume2,
  Loader2,
  FileWarning,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { createOrder, checkOrderStatus } from '../services/api.js';
import { useCredora } from '../context/CredoraContext.jsx';
import { formatDateTime, formatINR } from '../utils/format.js';

const QUICK_ADD_AMOUNTS = [50, 100, 200, 500];

export default function CashierView() {
  const {
    activeOrder: order,
    setActiveOrder: setOrder,
    orderStatus: statusInfo,
    setOrderStatus: setStatusInfo,
    bankDelayWarning,
    setBankDelayWarning,
    speakPaymentReceived,
    announcePaidOnce,
    resetAnnouncement,
    openFraudAlert,
  } = useCredora();

  const [amountInput, setAmountInput] = useState('');
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);
  const [error, setError] = useState('');

  const currentStatus = statusInfo?.status || order?.status;

  useEffect(() => {
    if (order?.order_id && currentStatus === 'PAID') {
      announcePaidOnce(order.order_id, order.amount);
    }
  }, [order?.order_id, order?.amount, currentStatus, announcePaidOnce]);

  const handleQuickAdd = (delta) => {
    setError('');
    const current = Number(amountInput);
    const next = (Number.isFinite(current) && current > 0 ? current : 0) + delta;
    setAmountInput(String(next));
  };

  const handleGenerateQR = async (event) => {
    event.preventDefault();
    setError('');

    const numericAmount = Number(amountInput);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount greater than ₹0.');
      return;
    }

    setCreating(true);
    try {
      const created = await createOrder(numericAmount);
      resetAnnouncement();
      setBankDelayWarning('');
      setOrder(created);
      setStatusInfo({
        order_id: created.order_id,
        status: created.status,
        utr: null,
        paid_at: null,
      });
    } catch (err) {
      setError(err.message || 'Unable to generate dynamic QR right now.');
    } finally {
      setCreating(false);
    }
  };

  const handleCheckStatus = useCallback(async () => {
    if (!order?.order_id) return;
    setChecking(true);
    setError('');
    try {
      const latest = await checkOrderStatus(order.order_id);
      setStatusInfo(latest);
      if (latest.status === 'PAID') {
        setBankDelayWarning('');
      }
    } catch (err) {
      setError(err.message || 'Unable to check order status.');
    } finally {
      setChecking(false);
    }
  }, [order?.order_id, setStatusInfo, setBankDelayWarning]);

  useEffect(() => {
    if (
      !order?.order_id ||
      !autoPoll ||
      currentStatus !== 'WAITING' ||
      bankDelayWarning
    ) {
      return undefined;
    }
    const timer = setInterval(() => {
      handleCheckStatus();
    }, 4500);
    return () => clearInterval(timer);
  }, [order?.order_id, autoPoll, currentStatus, bankDelayWarning, handleCheckStatus]);

  const handleOpenFraudEvidence = () => {
    if (!order?.order_id) return;
    openFraudAlert(order.order_id, {
      title: 'Fraud Alert Popup',
      banner: 'DO NOT HAND OVER GOODS — Zero bank credit confirmed',
    });
  };

  const handleCloseOrder = () => {
    resetAnnouncement();
    setBankDelayWarning('');
    setOrder(null);
    setStatusInfo(null);
    setAmountInput('');
    setError('');
  };

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">Cashier Screen</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Generate a single-use dynamic QR locked to the bill amount and confirm real bank credit.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {!order ? (
        <form
          onSubmit={handleGenerateQR}
          className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 space-y-5"
        >
          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="cashier-amount"
                className="text-sm font-semibold text-slate-800"
              >
                Bill Amount (₹)
              </label>
              {amountInput && (
                <button
                  type="button"
                  onClick={() => setAmountInput('')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              )}
            </div>

            <div className="relative mt-2">
              <IndianRupee
                className="pointer-events-none absolute left-4 top-1/2 h-6 w-6 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="cashier-amount"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                required
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="0"
                className="w-full rounded-2xl border border-slate-300 bg-slate-50/40 py-4 pl-12 pr-4 text-3xl font-bold tabular-nums text-slate-900 placeholder:text-slate-300 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          {/* Quick-add chips */}
          <div>
            <p className="text-xs font-medium text-slate-500">Quick-add amount</p>
            <div className="mt-2 grid grid-cols-4 gap-2">
              {QUICK_ADD_AMOUNTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleQuickAdd(chip)}
                  className="rounded-xl border border-slate-200 bg-slate-50 py-2.5 text-sm font-semibold tabular-nums text-slate-800 transition hover:border-teal-600 hover:bg-teal-50 hover:text-teal-800 active:scale-[0.98] cursor-pointer"
                >
                  +₹{chip}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-4 text-base font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
          >
            {creating ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                <span>Generating Dynamic QR...</span>
              </>
            ) : (
              <>
                <QrCode className="h-5 w-5" aria-hidden="true" />
                <span>Generate Dynamic QR</span>
              </>
            )}
          </button>
        </form>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {/* Single-Use Dynamic QR Card */}
          <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold text-slate-800">
                {order.order_id}
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                Single-Use QR
              </span>
            </div>

            <p className="mt-4 text-4xl font-extrabold tracking-tight tabular-nums text-slate-900">
              {formatINR(order.amount)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Order created {formatDateTime(order.created_at)}
            </p>

            <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <QRCodeSVG
                value={order.upi_qr_string}
                size={212}
                level="M"
                includeMargin={false}
              />
            </div>

            <p className="mt-4 max-w-xs break-all rounded-lg bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-500">
              {order.upi_qr_string}
            </p>
          </div>

          {/* 3-State Payment Card */}
          {currentStatus === 'WAITING' && (
            <div className="flex flex-col justify-between rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-6 shadow-xs space-y-5">
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-100 px-3.5 py-1.5 text-xs font-bold text-amber-900">
                  <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-500 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-600" />
                  </span>
                  <span>Waiting for real bank credit...</span>
                </div>

                {bankDelayWarning && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl border border-amber-400 bg-amber-100/90 px-3.5 py-3 text-xs font-semibold text-amber-950"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>{bankDelayWarning}</span>
                  </div>
                )}

                <div>
                  <h3 className="text-xl font-bold text-amber-950">
                    {bankDelayWarning ? 'Bank Delay — Still Pending' : 'Pending Settlement'}
                  </h3>
                  <p className="mt-1 text-sm text-amber-900/80">
                    Do not rely on customer screenshots. Wait for this card to turn green after bank credit confirmation.
                  </p>
                </div>

                <dl className="divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white/80 px-4 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Order ID</dt>
                    <dd className="font-mono font-semibold text-slate-900">{order.order_id}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Expected Credit</dt>
                    <dd className="font-bold tabular-nums text-slate-900">
                      {formatINR(order.amount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-semibold text-amber-700">WAITING</dd>
                  </div>
                </dl>

                {!bankDelayWarning && (
                  <label className="flex items-center gap-2 text-xs font-medium text-amber-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoPoll}
                      onChange={(e) => setAutoPoll(e.target.checked)}
                      className="h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                    />
                    Auto-verify with bank ledger every 4.5s
                  </label>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCheckStatus}
                  disabled={checking}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{checking ? 'Checking...' : 'Check Status'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseOrder}
                  className="rounded-xl border border-amber-300 bg-white px-4 py-3 text-sm font-semibold text-amber-950 transition hover:bg-amber-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {currentStatus === 'PAID' && (
            <div className="flex flex-col justify-between rounded-2xl border-2 border-emerald-600 bg-emerald-600 p-6 text-white shadow-md space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20">
                    <CheckCircle2 className="h-7 w-7 text-white" aria-hidden="true" />
                  </div>
                  <button
                    type="button"
                    onClick={() => speakPaymentReceived(order.amount)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                    <span>Replay Voice</span>
                  </button>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
                    Payment Verified in Bank Ledger
                  </p>
                  <h3 className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
                    {formatINR(order.amount)} Received
                  </h3>
                  <p className="mt-1.5 text-sm text-emerald-50">
                    Credora confirmed real bank credit. Safe to hand over goods.
                  </p>
                </div>

                <dl className="divide-y divide-white/15 rounded-xl bg-emerald-700/60 px-4 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-emerald-100">Order ID</dt>
                    <dd className="font-mono font-semibold">{order.order_id}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-emerald-100">12-Digit UTR</dt>
                    <dd className="font-mono font-semibold">{statusInfo?.utr || '—'}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-emerald-100">Paid At</dt>
                    <dd className="font-medium">
                      {statusInfo?.paid_at ? formatDateTime(statusInfo.paid_at) : '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              <button
                type="button"
                onClick={handleCloseOrder}
                className="w-full rounded-xl bg-white px-5 py-3.5 text-sm font-bold text-emerald-800 shadow-xs transition hover:bg-emerald-50 cursor-pointer"
              >
                Close Order
              </button>
            </div>
          )}

          {currentStatus === 'FAKE_BLOCKED' && (
            <div className="flex flex-col justify-between rounded-2xl border-2 border-rose-600 bg-rose-50 p-6 shadow-md space-y-5">
              <div className="space-y-4">
                <div className="flex items-center gap-3 rounded-xl bg-rose-700 px-4 py-3 text-white shadow-xs">
                  <ShieldAlert className="h-6 w-6 shrink-0" aria-hidden="true" />
                  <p className="text-sm font-extrabold uppercase tracking-wide">
                    DO NOT HAND OVER GOODS
                  </p>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-rose-950">
                    Fake or Blocked Payment Detected
                  </h3>
                  <p className="mt-1 text-sm text-rose-900/85">
                    This payment failed bank ledger verification (₹0 credit received). Hold all items and open the Fraud Evidence Popup.
                  </p>
                </div>

                <dl className="divide-y divide-rose-200/80 rounded-xl border border-rose-200 bg-white px-4 text-sm">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Order ID</dt>
                    <dd className="font-mono font-semibold text-slate-900">{order.order_id}</dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Claimed Amount</dt>
                    <dd className="font-bold tabular-nums text-rose-700">
                      {formatINR(order.amount)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-500">Flagged UTR</dt>
                    <dd className="font-mono font-semibold text-slate-900">
                      {statusInfo?.utr || '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handleOpenFraudEvidence}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 py-3.5 text-sm font-bold text-white shadow-xs transition hover:bg-rose-800 cursor-pointer"
                >
                  <FileWarning className="h-4 w-4" aria-hidden="true" />
                  <span>Open Fraud Evidence</span>
                </button>
                <button
                  type="button"
                  onClick={handleCloseOrder}
                  className="w-full rounded-xl border border-rose-300 bg-white px-5 py-3 text-sm font-semibold text-rose-900 transition hover:bg-rose-100 cursor-pointer"
                >
                  Close Order
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
