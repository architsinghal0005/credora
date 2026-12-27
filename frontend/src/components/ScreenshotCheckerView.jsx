import { useState, useEffect, useRef } from 'react';
import {
  Upload,
  ScanSearch,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  ShieldX,
  ShieldAlert,
  Loader2,
  SearchCheck,
  Ban,
  RotateCcw,
  FileWarning,
} from 'lucide-react';
import { verifyScreenshot, checkRefundEligibility } from '../services/api.js';
import { useCredora } from '../context/CredoraContext.jsx';
import BazaarShieldBanner from './BazaarShieldBanner.jsx';
import { formatINR } from '../utils/format.js';
import { exportScreenshotEvidencePdf } from '../utils/pdfExport.js';

const SCAN_STEPS = [
  'Extracting UTR...',
  'Checking Bank Ledger...',
  'Running ELA Forensics...',
];

export default function ScreenshotCheckerView() {
  const { openFraudAlert } = useCredora();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [scanStepIdx, setScanStepIdx] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Refund Guardrail state
  const [refundQuery, setRefundQuery] = useState('');
  const [checkingRefund, setCheckingRefund] = useState(false);
  const [refundResult, setRefundResult] = useState(null);
  const [refundError, setRefundError] = useState('');

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  // Step-by-step live status indicator while verifying
  useEffect(() => {
    if (!verifying) {
      setScanStepIdx(0);
      return undefined;
    }
    const id = setInterval(() => {
      setScanStepIdx((prev) => Math.min(prev + 1, SCAN_STEPS.length - 1));
    }, 650);
    return () => clearInterval(id);
  }, [verifying]);

  const runVerification = async (file) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith('image/')) {
      setError('Please upload a valid image file (PNG, JPG, or WEBP).');
      return;
    }

    setSelectedFile(file);
    setResult(null);
    setError('');
    setVerifying(true);

    try {
      const response = await verifyScreenshot(file);
      setResult(response);
    } catch (err) {
      setError(err.message || 'Verification failed. Please try another screenshot.');
    } finally {
      setVerifying(false);
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (file) runVerification(file);
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) runVerification(file);
  };

  const handleCheckRefund = async (e) => {
    e.preventDefault();
    if (!refundQuery.trim()) return;
    setCheckingRefund(true);
    setRefundError('');
    setRefundResult(null);
    try {
      const res = await checkRefundEligibility(refundQuery.trim());
      setRefundResult(res);
    } catch (err) {
      setRefundError(err.message || 'Unable to check refund eligibility.');
    } finally {
      setCheckingRefund(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl('');
    setResult(null);
    setError('');
  };

  const verdictStyles = {
    SAFE: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
    FAKE: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
    REUSED: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
    MISMATCHED: 'border-rose-500/45 bg-rose-500/15 text-rose-300',
  };

  return (
    <div className="space-y-6">
      <BazaarShieldBanner />
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Screenshot Checker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            OCR UTR extraction, bank ledger cross-check, and OpenCV ELA tampering forensics
          </p>
        </div>
        {selectedFile && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-2 text-xs font-semibold text-slate-700 backdrop-blur-md transition hover:bg-slate-50 dark:border-white/10 dark:bg-[#0B111B]/80 dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Dropzone & Preview */}
        <section className="lg:col-span-6 rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
            className={`relative flex min-h-[260px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 cursor-pointer ${
              isDragging
                ? 'scale-[1.01] border-emerald-500 bg-emerald-50/80 shadow-[0_0_24px_rgba(16,185,129,0.2)] dark:border-emerald-400 dark:bg-emerald-500/10'
                : 'border-slate-300 bg-slate-50/80 hover:border-teal-500 hover:bg-slate-50 dark:border-white/15 dark:bg-[#070B12]/70 dark:hover:border-teal-400/50 dark:hover:bg-[#070B12]'
            }`}
          >
            {previewUrl ? (
              <div className="relative w-full max-w-xs overflow-hidden rounded-xl border border-white/10 bg-black/40">
                <img
                  src={previewUrl}
                  alt="Uploaded payment screenshot"
                  className="mx-auto max-h-64 w-auto object-contain"
                />
                {verifying && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.95)] animate-laser-sweep"
                  />
                )}
              </div>
            ) : (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-teal-600 dark:border-white/10 dark:bg-white/5 dark:text-teal-400">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Drop payment screenshot here, or click to browse
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Supports PNG, JPG, WEBP
                </p>
              </>
            )}
          </div>

          {verifying && (
            <div className="mt-4 flex items-center justify-between rounded-xl border border-teal-500/30 bg-teal-500/10 px-4 py-2.5 text-xs font-semibold text-teal-300">
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>{SCAN_STEPS[scanStepIdx]}</span>
              </span>
              <span className="font-mono text-[11px] text-teal-400/80">
                Step {scanStepIdx + 1}/{SCAN_STEPS.length}
              </span>
            </div>
          )}

          {error && (
            <p className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300">
              {error}
            </p>
          )}
        </section>

        {/* Right: Forensic Verdict & Refund Guardrail */}
        <div className="lg:col-span-6 space-y-5">
          {/* Forensic Result Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Forensic Verdict</h3>
              <ScanSearch className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            </div>

            {!result ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Upload a UPI payment screenshot to inspect its UTR, amount, and ELA tampering score.
              </p>
            ) : (
              <div className="mt-4 space-y-4 animate-fade-slide">
                <div
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 ${
                    verdictStyles[result.verdict] || verdictStyles.FAKE
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {result.verdict === 'SAFE' ? (
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <ShieldX className="h-5 w-5" aria-hidden="true" />
                    )}
                    <span className="text-sm font-bold tracking-wide">
                      VERDICT:{' '}
                      {result.verdict === 'REUSED'
                        ? 'ALREADY REDEEMED (GENUINE)'
                        : result.verdict}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-bold tabular-nums">
                    {formatINR(result.extracted_amount)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070B12]/80">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Extracted UTR</p>
                    <p className="mt-1 font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                      {result.extracted_utr}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#070B12]/80">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Bank Ledger Match</p>
                    <p
                      className={`mt-1 text-xs font-bold ${
                        result.ledger_match ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {result.ledger_match ? 'Matched in Ledger' : 'Not Found / Mismatch'}
                    </p>
                  </div>
                </div>

                {result.forensics_flags?.length > 0 && (
                  <div className="space-y-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                      Forensic Flags
                    </p>
                    <ul className="space-y-1 text-xs text-rose-200">
                      {result.forensics_flags.map((flag, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => exportScreenshotEvidencePdf(result)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/10 cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
                    <span>Export PDF Evidence</span>
                  </button>
                  {result.verdict !== 'SAFE' && (
                    <button
                      type="button"
                      onClick={() =>
                        openFraudAlert({
                          order_id: 'SCREENSHOT-CHECK',
                          amount: result.extracted_amount,
                          utr: result.extracted_utr,
                          forensics_flags: result.forensics_flags,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 cursor-pointer"
                    >
                      <FileWarning className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>View Alert</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Refund Guardrail Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white/90 p-5 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/80 dark:shadow-lg">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Refund Guardrail</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify Order ID or UTR before issuing any customer refund
                </p>
              </div>
              <SearchCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            </div>

            <form onSubmit={handleCheckRefund} className="mt-4 flex gap-2">
              <input
                type="text"
                placeholder="Enter ORD-8821 or 12-digit UTR..."
                value={refundQuery}
                onChange={(e) => setRefundQuery(e.target.value)}
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-teal-600 focus:bg-white focus:ring-4 focus:ring-teal-500/20 dark:border-white/10 dark:bg-[#070B12] dark:text-white dark:placeholder-slate-500 dark:focus:border-teal-500 dark:focus:bg-[#070B12]"
              />
              <button
                type="submit"
                disabled={checkingRefund}
                className="rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-teal-600 disabled:opacity-55 cursor-pointer"
              >
                {checkingRefund ? 'Checking...' : 'Check'}
              </button>
            </form>

            {refundError && (
              <p className="mt-3 text-xs text-rose-400">{refundError}</p>
            )}

            {refundResult && (
              <div
                className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                  refundResult.eligible
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/15 text-rose-300'
                }`}
              >
                {refundResult.eligible ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                ) : (
                  <Ban className="mt-0.5 h-4 w-4 shrink-0" />
                )}
                <div>
                  <p className="font-bold">
                    {refundResult.eligible ? 'Refund Eligible' : 'Do Not Refund'}
                  </p>
                  <p className="mt-0.5 opacity-90">{refundResult.reason}</p>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
