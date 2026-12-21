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
import { formatINR } from '../utils/format.js';
import { exportScreenshotEvidencePdf } from '../utils/pdfExport.js';

export default function ScreenshotCheckerView() {
  const { openFraudAlert } = useCredora();
  const fileInputRef = useRef(null);

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [verifying, setVerifying] = useState(false);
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
    if (file) {
      runVerification(file);
    }
    event.target.value = '';
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isDragging) setIsDragging(true);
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
    if (file) {
      runVerification(file);
    }
  };

  const handleResetChecker = () => {
    setSelectedFile(null);
    setResult(null);
    setError('');
  };

  const handleRefundCheck = async (event) => {
    event.preventDefault();
    const query = refundQuery.trim();
    if (!query) {
      setRefundError('Enter a 12-digit UTR number or Order ID.');
      return;
    }

    setRefundError('');
    setRefundResult(null);
    setCheckingRefund(true);
    try {
      const response = await checkRefundEligibility(query);
      setRefundResult(response);
    } catch (err) {
      setRefundError(err.message || 'Unable to verify refund eligibility.');
    } finally {
      setCheckingRefund(false);
    }
  };

  const isSevereFraud = result?.verdict === 'FAKE' || result?.verdict === 'REUSED';
  const isSafe = result?.verdict === 'SAFE';

  const handleOpenFraudResponse = () => {
    if (!result) return;
    openFraudAlert({
      title: 'Fraud Response & Evidence',
      banner:
        result.verdict === 'REUSED'
          ? 'REUSED SCREENSHOT — DO NOT HAND OVER GOODS'
          : 'FAKE SCREENSHOT DETECTED — DO NOT HAND OVER GOODS',
      order_id: selectedFile?.name || 'Uploaded Screenshot',
      amount: result.extracted_amount,
      utr: result.extracted_utr,
      credit_received: 0,
      detected_at: new Date().toISOString(),
      status: result.verdict,
      risk_score: result.verdict === 'FAKE' ? 97 : 91,
      summary:
        result.verdict === 'REUSED'
          ? 'This payment screenshot reuses an already-settled UTR. Do not fulfill the current order based on this image.'
          : 'OCR and image forensics flagged this screenshot as tampered or unverified against the bank credit ledger.',
      forensics_flags: result.forensics_flags,
    });
  };

  const getVerdictBadge = (verdict) => {
    if (verdict === 'SAFE') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-xs font-extrabold tracking-wide text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          SAFE
        </span>
      );
    }
    if (verdict === 'FAKE' || verdict === 'REUSED') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-300 bg-rose-600 px-3 py-1 text-xs font-extrabold tracking-wide text-white">
          <ShieldX className="h-3.5 w-3.5" aria-hidden="true" />
          {verdict}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-xs font-extrabold tracking-wide text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        {verdict}
      </span>
    );
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Screenshot Checker
        </h2>
        <p className="mt-0.5 text-sm text-slate-600">
          Drop or upload a customer&apos;s UPI payment screenshot to run OCR, tampering forensics, and bank ledger matching.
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

      {/* Main Checker Grid */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Drag-and-Drop Upload Zone */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            aria-label="Upload or drop UPI payment screenshot"
            className={`relative flex min-h-[250px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition cursor-pointer ${
              isDragging
                ? 'border-teal-600 bg-teal-50/70'
                : previewUrl
                  ? 'border-slate-300 bg-slate-50/60 hover:border-teal-600'
                  : 'border-slate-300 bg-slate-50/70 hover:border-teal-600 hover:bg-teal-50/30'
            }`}
          >
            {previewUrl ? (
              <div className="flex flex-col items-center gap-3">
                <img
                  src={previewUrl}
                  alt="Uploaded UPI screenshot preview"
                  className="max-h-56 rounded-xl border border-slate-200 bg-white object-contain shadow-xs"
                />
                <span className="text-xs font-medium text-teal-700">
                  Click or drop another image to replace
                </span>
              </div>
            ) : (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-teal-700 shadow-xs">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="mt-4 text-sm font-bold text-slate-900">
                  Drag &amp; drop payment screenshot here
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  or tap to browse PNG, JPG, or WEBP from device
                </p>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          {selectedFile && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
              <span className="truncate font-mono font-medium text-slate-700">
                {selectedFile.name}
              </span>
              <button
                type="button"
                onClick={handleResetChecker}
                className="inline-flex shrink-0 items-center gap-1 font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          )}
        </div>

        {/* Loader / Result Card */}
        <div
          className={`flex flex-col justify-between rounded-2xl border-2 p-5 shadow-xs transition ${
            verifying
              ? 'border-teal-200 bg-teal-50/40'
              : isSafe
                ? 'border-emerald-300 bg-emerald-50/50'
                : isSevereFraud
                  ? 'border-rose-400 bg-rose-50/60'
                  : result
                    ? 'border-amber-300 bg-amber-50/50'
                    : 'border-slate-200 bg-white'
          }`}
        >
          {verifying ? (
            <div className="flex min-h-[250px] flex-col items-center justify-center text-center px-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
                <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900">
                Running OCR &amp; Forensics...
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-600">
                Extracting 12-digit UTR, checking pixel artifacts, and matching against the settled bank ledger.
              </p>
            </div>
          ) : !result ? (
            <div className="flex min-h-[250px] flex-col items-center justify-center text-center px-4">
              <ScanSearch className="h-10 w-10 text-slate-300" aria-hidden="true" />
              <h3 className="mt-3 text-sm font-semibold text-slate-800">
                Awaiting screenshot upload
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Verification runs automatically as soon as you drop or choose a UPI payment screenshot.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Verdict Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Verification Verdict
                  </p>
                  <h3
                    className={`mt-0.5 text-lg font-extrabold ${
                      isSafe
                        ? 'text-emerald-900'
                        : isSevereFraud
                          ? 'text-rose-900'
                          : 'text-amber-950'
                    }`}
                  >
                    {isSafe
                      ? 'Authentic Payment Screenshot'
                      : result.verdict === 'REUSED'
                        ? 'Reused Screenshot Detected'
                        : result.verdict === 'FAKE'
                          ? 'Fake / Tampered Screenshot'
                          : 'Amount or Reference Mismatch'}
                  </h3>
                </div>
                {getVerdictBadge(result.verdict)}
              </div>

              {/* Extracted Data */}
              <dl className="divide-y divide-slate-200/70 rounded-xl border border-slate-200/80 bg-white px-4 text-sm">
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Extracted UTR</dt>
                  <dd className="font-mono font-bold text-slate-900">
                    {result.extracted_utr || '—'}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Extracted Amount</dt>
                  <dd className="font-bold tabular-nums text-slate-900">
                    {formatINR(result.extracted_amount)}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <dt className="text-slate-500">Ledger Match</dt>
                  <dd
                    className={`inline-flex items-center gap-1 text-xs font-bold ${
                      result.ledger_match ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {result.ledger_match ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Matched in Ledger
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Not Matched
                      </>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Forensics Flags */}
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Forensics Flags
                </h4>
                {result.forensics_flags.length === 0 ? (
                  <p className="mt-2 flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    No edited pixels, font mismatches, or reuse flags detected.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {result.forensics_flags.map((flag, idx) => (
                      <li
                        key={idx}
                        className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                          isSevereFraud
                            ? 'border-rose-200 bg-white text-rose-900'
                            : 'border-amber-200 bg-white text-amber-950'
                        }`}
                      >
                        <AlertTriangle
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isSevereFraud ? 'text-rose-600' : 'text-amber-600'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{flag}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2.5 pt-1">
                {isSevereFraud && (
                  <button
                    type="button"
                    onClick={handleOpenFraudResponse}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-3 text-sm font-bold text-white shadow-xs transition hover:bg-rose-800 cursor-pointer"
                  >
                    <FileWarning className="h-4 w-4" aria-hidden="true" />
                    <span>Open Fraud Response</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => exportScreenshotEvidencePdf(result, selectedFile?.name)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 cursor-pointer"
                >
                  <FileDown className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <span>Export PDF Evidence</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Refund Guardrail Widget */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <SearchCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Refund Guardrail</h3>
            <p className="text-xs text-slate-600">
              When a customer claims &ldquo;I paid twice,&rdquo; verify the 12-digit UTR or Order ID against settled credits before issuing any refund.
            </p>
          </div>
        </div>

        <form onSubmit={handleRefundCheck} className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={refundQuery}
            onChange={(e) => {
              setRefundQuery(e.target.value);
              if (refundError) setRefundError('');
            }}
            placeholder="Enter 12-digit UTR or Order ID"
            aria-label="UTR or Order ID for refund guardrail check"
            className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm font-mono text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <button
            type="submit"
            disabled={checkingRefund || !refundQuery.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
          >
            {checkingRefund ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <SearchCheck className="h-4 w-4" aria-hidden="true" />
                <span>Check Duplicate Credit</span>
              </>
            )}
          </button>
        </form>

        {refundError && (
          <p role="alert" className="text-xs font-medium text-rose-700">
            {refundError}
          </p>
        )}

        {refundResult && (
          <div
            role="status"
            className={`rounded-xl border-2 p-4 ${
              refundResult.eligible
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-rose-300 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="flex items-start gap-3">
              {refundResult.eligible ? (
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <Ban
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-extrabold">
                  {refundResult.eligible
                    ? `Duplicate Credit Confirmed — Approve Refund of ${formatINR(
                        refundResult.refund_amount
                      )}`
                    : 'No duplicate settled credit found — DO NOT REFUND'}
                </p>
                <p className="text-xs leading-relaxed opacity-90">
                  {refundResult.reason}
                </p>
                {refundResult.transaction && (
                  <p className="pt-1 font-mono text-[11px] opacity-75">
                    {refundResult.transaction.order_id} · UTR {refundResult.transaction.utr} ·{' '}
                    {formatINR(refundResult.transaction.amount)} ({refundResult.transaction.status})
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
