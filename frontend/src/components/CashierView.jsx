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
  Copy,
  Check,
  Clock,
  Activity,
  Sparkles,
} from 'lucide-react';
import { createOrder, checkOrderStatus, getTransactions } from '../services/api.js';
import { useCredora } from '../context/CredoraContext.jsx';
import BazaarShieldBanner from './BazaarShieldBanner.jsx';
import { formatDateTime, formatINR } from '../utils/format.js';

const QUICK_ADD_AMOUNTS = [50, 100, 200, 500];
const ORDER_TTL_SECONDS = 120; // 2-minute countdown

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
    activityFeed,
    pushActivity,
    voiceLang,
    setVoiceLang,
  } = useCredora();

  const [amountInput, setAmountInput] = useState('');
  const [creating, setCreating] = useState(false);
  const [checking, setChecking] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);
  const [error, setError] = useState('');

  // Countdown & Copy Toast
  const [secondsLeft, setSecondsLeft] = useState(ORDER_TTL_SECONDS);
  const [copiedUri, setCopiedUri] = useState(false);

  // KPI metrics
  const [kpis, setKpis] = useState({
    verifiedAmount: 0,
    blockedAmount: 0,
    pendingCount: 0,
    activeCount: 0,
  });

  const currentStatus = statusInfo?.status || order?.status;

  // Load KPIs from transactions
  useEffect(() => {
    let mounted = true;
    getTransactions()
      .then((txs) => {
        if (!mounted) return;
        const verifiedAmount = txs
          .filter((t) => t.status === 'Matched')
          .reduce((s, t) => s + Number(t.amount || 0), 0);
        const blockedAmount = txs
          .filter((t) => t.status === 'Unmatched / Fraud')
          .reduce((s, t) => s + Number(t.amount || 0), 0);
        const pendingCount = txs.filter((t) => t.status === 'Pending').length;
        setKpis({
          verifiedAmount,
          blockedAmount,
          pendingCount,
          activeCount: pendingCount + (order && currentStatus === 'WAITING' ? 1 : 0),
        });
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [order, currentStatus]);

  const animVerified = useCountUp(kpis.verifiedAmount);
  const animBlocked = useCountUp(kpis.blockedAmount);
  const animPending = useCountUp(kpis.pendingCount);
  const animActive = useCountUp(kpis.activeCount);

  // Reset 2-min countdown when a new order is created
  useEffect(() => {
    if (order?.order_id) {
      setSecondsLeft(ORDER_TTL_SECONDS);
    }
  }, [order?.order_id]);

  // Tick countdown while WAITING
  useEffect(() => {
    if (!order?.order_id || currentStatus !== 'WAITING' || secondsLeft === 0) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [order?.order_id, currentStatus, secondsLeft]);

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
      pushActivity({
        type: 'pending',
        text: `${created.order_id} QR generated`,
        amount: created.amount,
      });
    } catch (err) {
      setError(err.message || 'Unable to generate dynamic QR right now.');
    } finally {
      setCreating(false);
    }
  };

  const handleCheckStatus = useCallback(async () => {
    if (!order?.order_id || checking) return;
    setChecking(true);
    setError('');
    try {
      const next = await checkOrderStatus(order.order_id);
      setStatusInfo(next);
      if (next.status === 'PAID') {
        setBankDelayWarning('');
        announcePaidOnce(order.order_id, order.amount);
        pushActivity({
          type: 'verified',
          text: `${order.order_id} verified`,
          amount: order.amount,
          utr: next.utr,
        });
      } else if (next.status === 'FAKE_BLOCKED') {
        pushActivity({
          type: 'fraud',
          text: `${order.order_id} flagged FAKE`,
          amount: order.amount,
          utr: next.utr,
        });
        openFraudAlert(order.order_id, {
          amount: order.amount,
          utr: next.utr || undefined,
        });
      }
    } catch (err) {
      const msg = err.message || 'Failed to check order status.';
      if (/not found/i.test(msg)) {
        setAutoPoll(false);
        setError('This order is no longer active on the server. Generate a new QR code.');
      } else {
        setError(msg);
      }
    } finally {
      setChecking(false);
    }
  }, [
    order?.order_id,
    order?.amount,
    checking,
    setStatusInfo,
    setBankDelayWarning,
    announcePaidOnce,
    openFraudAlert,
    pushActivity,
  ]);

  useEffect(() => {
    if (!order?.order_id || !autoPoll || currentStatus !== 'WAITING') return undefined;
    const id = setInterval(() => {
      handleCheckStatus();
    }, 3500);
    return () => clearInterval(id);
  }, [order?.order_id, autoPoll, currentStatus, handleCheckStatus]);

  const handleCopyUri = async () => {
    if (!order?.upi_qr_string) return;
    try {
      await navigator.clipboard.writeText(order.upi_qr_string);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleCloseOrder = () => {
    resetAnnouncement();
    setBankDelayWarning('');
    setOrder(null);
    setStatusInfo(null);
    setAmountInput('');
    setError('');
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-5">
      <BazaarShieldBanner />

      {/* Voice Alert Language Toggle */}
      <div className="flex items-center justify-end gap-2">
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          Voice Alert:
        </span>
        <div
          role="group"
          aria-label="Voice alert language"
          className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] font-semibold dark:border-white/10 dark:bg-[#0B111B]/80"
        >
          <button
            type="button"
            aria-pressed={voiceLang === 'en'}
            onClick={() => setVoiceLang('en')}
            className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
              voiceLang === 'en'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            English
          </button>
          <button
            type="button"
            aria-pressed={voiceLang === 'hi'}
            onClick={() => setVoiceLang('hi')}
            className={`rounded-lg px-2.5 py-1 transition cursor-pointer ${
              voiceLang === 'hi'
                ? 'bg-teal-700 text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            हिंदी
          </button>
        </div>
      </div>

      {/* Compact KPI Strip */}
      <section aria-label="Today's Metrics" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-[#0B111B]/80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Today&apos;s Verified
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatINR(animVerified)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-[#0B111B]/80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Blocked Fraud
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
            {formatINR(animBlocked)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-[#0B111B]/80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Pending
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            {animPending}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/10 dark:bg-[#0B111B]/80">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Active Orders
          </p>
          <p className="mt-1 font-mono text-lg font-bold tabular-nums text-teal-700 dark:text-teal-400">
            {animActive}
          </p>
        </div>
      </section>

      {/* Main 2-Column Cashier Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Amount Entry & Quick Add */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-[#0B111B]/80">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                New Dynamic QR
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lock amount &amp; order ID to prevent tampering
              </p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-500/10 dark:text-teal-400">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleGenerateQR} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="cashier-amount"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Bill Amount (INR)
              </label>
              <div className="relative mt-1.5">
                <IndianRupee
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="cashier-amount"
                  type="number"
                  min="1"
                  step="any"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amountInput}
                  onChange={(e) => {
                    setError('');
                    setAmountInput(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-3 pr-4 pl-10 font-mono text-2xl font-bold tabular-nums text-slate-900 outline-none transition focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-900/70 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {QUICK_ADD_AMOUNTS.map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleQuickAdd(amt)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-teal-500/60 dark:hover:bg-teal-500/10 cursor-pointer"
                >
                  +₹{amt}
                </button>
              ))}
            </div>

            {error && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-600 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
            >
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Generating QR...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Generate Dynamic QR</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right: Dynamic QR & Live Status Card */}
        <section
          className={`lg:col-span-7 rounded-2xl border bg-white p-5 shadow-sm transition-all dark:bg-[#0B111B]/80 ${
            currentStatus === 'WAITING'
              ? 'border-teal-400/70 animate-qr-scan dark:border-teal-500/50'
              : currentStatus === 'PAID'
              ? 'border-emerald-400 shadow-emerald-500/10 dark:border-emerald-500/60'
              : currentStatus === 'FAKE_BLOCKED'
              ? 'border-rose-500 animate-crimson-pulse dark:border-rose-500/80'
              : 'border-slate-200/90 dark:border-slate-800'
          }`}
        >
          {!order ? (
            <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
                <QrCode className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-800 dark:text-slate-200">
                No Active QR Order
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Enter an amount on the left to generate a tamper-proof dynamic UPI QR code.
              </p>
            </div>
          ) : (
            <div className="space-y-4 animate-fade-slide">
              {/* Order Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                    {order.order_id}
                  </span>
                  <span className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatINR(order.amount)}
                  </span>
                </div>

                {currentStatus === 'WAITING' && secondsLeft > 0 && (
                  <div className="flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
                    <Clock className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" />
                    <span>Listening · {mins}:{secs}</span>
                  </div>
                )}

                {currentStatus === 'WAITING' && secondsLeft === 0 && (
                  <div className="flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>QR Expired</span>
                  </div>
                )}

                {currentStatus === 'PAID' && (
                  <div className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>VERIFIED PAID</span>
                  </div>
                )}

                {currentStatus === 'FAKE_BLOCKED' && (
                  <div className="flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700 animate-pulse dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>DO NOT HAND OVER GOODS</span>
                  </div>
                )}
              </div>

              {/* Expired QR Message */}
              {currentStatus === 'WAITING' && secondsLeft === 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Payment was not completed within the 2-minute time duration. Please regenerate the QR and try again.
                  </span>
                </div>
              )}

              {/* Bank Delay Warning */}
              {bankDelayWarning && currentStatus === 'WAITING' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{bankDelayWarning}</span>
                </div>
              )}

              {/* Center Status / QR */}
              <div className="flex flex-col items-center justify-center py-2">
                {currentStatus === 'PAID' ? (
                  <div className="flex flex-col items-center text-center animate-check-burst">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50 dark:bg-emerald-500/20 dark:text-emerald-400 dark:ring-emerald-500/10">
                      <CheckCircle2 className="h-11 w-11" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-emerald-700 dark:text-emerald-400">
                      Payment Verified
                    </h3>
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100/80 px-3.5 py-1.5 font-mono text-sm font-bold tracking-wider text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200">
                      <span>
                        CODE:{' '}
                        {statusInfo?.order_code_suffix ||
                          String(order?.order_id || '').replace(/\D/g, '').slice(-2)}
                      </span>
                    </div>
                    {statusInfo?.utr && (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                        <span>Bank UTR: {statusInfo.utr}</span>
                      </div>
                    )}
                    {statusInfo?.paid_at && (
                      <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Settled at {formatDateTime(statusInfo.paid_at)}
                      </p>
                    )}
                  </div>
                ) : currentStatus === 'FAKE_BLOCKED' ? (
                  <div className="flex flex-col items-center text-center">
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 text-rose-600 ring-8 ring-rose-50 dark:bg-rose-500/20 dark:text-rose-400 dark:ring-rose-500/10">
                      <XCircle className="h-11 w-11" aria-hidden="true" />
                    </div>
                    <h3 className="mt-3 text-lg font-bold text-rose-700 dark:text-rose-400">
                      Fake / Unmatched Payment Blocked
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      No matching credit found in bank feed. Hold merchandise immediately.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                    <QRCodeSVG value={order.upi_qr_string} size={176} level="M" includeMargin />
                  </div>
                )}
              </div>

              {/* Direct Payment / UPI App Deep-Link Buttons */}
              {currentStatus === 'WAITING' && secondsLeft > 0 && order?.upi_qr_string && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {/^https?:\/\//i.test(order.upi_qr_string) ? (
                    <a
                      href={order.upi_qr_string}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-4 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/20"
                    >
                      Open Razorpay Checkout (UPI / GPay / Paytm)
                    </a>
                  ) : (
                    <>
                      <a
                        href={order.upi_qr_string.replace(/^upi:\/\/pay/i, 'tez://upi/pay')}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        Open in GPay
                      </a>
                      <a
                        href={order.upi_qr_string.replace(/^upi:\/\/pay/i, 'paytmmp://pay')}
                        className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        Open in Paytm
                      </a>
                      <a
                        href={order.upi_qr_string}
                        className="inline-flex items-center justify-center rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 transition hover:bg-teal-100 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300 dark:hover:bg-teal-500/20"
                      >
                        Any UPI App
                      </a>
                    </>
                  )}
                </div>
              )}

              {/* UPI URI Copy Box */}
              <div className="relative flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-800 dark:bg-slate-900/70">
                <code className="truncate font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {order.upi_qr_string}
                </code>
                <button
                  type="button"
                  onClick={handleCopyUri}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                >
                  {copiedUri ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                      <span className="text-emerald-600 dark:text-emerald-400">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {currentStatus === 'WAITING' && (
                    <>
                      <button
                        type="button"
                        onClick={handleCheckStatus}
                        disabled={checking}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Check Now</span>
                      </button>
                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={autoPoll}
                          onChange={(e) => setAutoPoll(e.target.checked)}
                          className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                        />
                        <span>Auto-poll</span>
                      </label>
                    </>
                  )}

                  {currentStatus === 'PAID' && (
                    <button
                      type="button"
                      onClick={() => speakPaymentReceived(order.amount)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replay Voice</span>
                    </button>
                  )}

                  {currentStatus === 'FAKE_BLOCKED' && (
                    <button
                      type="button"
                      onClick={() =>
                        openFraudAlert(order.order_id, {
                          amount: order.amount,
                          utr: statusInfo?.utr || undefined,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
                    >
                      <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Open Fraud Evidence</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleCloseOrder}
                  className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Close Order
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Live Activity Feed Strip */}
      <section
        aria-label="Live Activity Feed"
        className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-white/10 dark:bg-[#0B111B]/80"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Activity className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          <span>Live Activity Feed</span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {activityFeed.slice(0, 4).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-slate-800 dark:text-slate-200">
                  {item.text}
                </p>
                <p className="font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                  {item.utr ? `UTR ${item.utr}` : item.time}
                </p>
              </div>
              <span
                className={`shrink-0 font-mono text-xs font-bold tabular-nums ${
                  item.type === 'verified'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : item.type === 'fraud' || item.type === 'reused'
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {formatINR(item.amount)}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
