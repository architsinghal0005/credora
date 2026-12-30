import { useEffect, useState } from 'react';
import {
  X,
  ShieldAlert,
  AlertTriangle,
  FileDown,
  Loader2,
  Phone,
  ExternalLink,
  Ban,
  ShieldOff,
  CheckCircle2,
  Radio,
  Clock,
  Copy,
  Mail,
} from 'lucide-react';
import { formatDateTime, formatINR } from '../utils/format.js';
import { exportOrderFraudEvidencePdf } from '../utils/pdfExport.js';
import { useCredora } from '../context/CredoraContext.jsx';
import { draftFraudClaim } from '../services/api.js';

export default function FraudEvidenceModal({ open, loading, evidence, onClose }) {
  const { isBlacklisted, toggleBlacklist, broadcastBazaarAlert } = useCredora();
  const [toggling, setToggling] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcasted, setBroadcasted] = useState(false);
  const [claimDraft, setClaimDraft] = useState(null);
  const [copiedClaim, setCopiedClaim] = useState(false);
  const [goldenLeft, setGoldenLeft] = useState(3600);

  useEffect(() => {
    if (!open || !evidence?.order_id) return undefined;
    setGoldenLeft(3600);
    setCopiedClaim(false);
    setBroadcasted(false);

    let cancelled = false;
    draftFraudClaim({
      order_id: evidence.order_id,
      utr: evidence.utr || '',
      amount: Number(evidence.amount || 0),
    })
      .then((draft) => {
        if (!cancelled) setClaimDraft(draft);
      })
      .catch(() => {
        // Fallback text is computed inline below
      });

    const timer = setInterval(() => {
      setGoldenLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open, evidence?.order_id, evidence?.utr, evidence?.amount]);

  const gMins = String(Math.floor(goldenLeft / 60)).padStart(2, '0');
  const gSecs = String(goldenLeft % 60).padStart(2, '0');

  const fallbackSubject = `URGENT: UPI Fraud Report – Order ${evidence?.order_id || 'N/A'} | UTR ${evidence?.utr || 'N/A'} | ₹${Number(evidence?.amount || 0).toFixed(2)}`;
  const fallbackBody = `To: Cybercrime Helpline (1930) / Bank Nodal Officer\n\nOrder ID: ${evidence?.order_id || 'N/A'}\nClaimed Amount: ₹${Number(evidence?.amount || 0).toFixed(2)}\nReported UTR: ${evidence?.utr || 'N/A'}\nBank Ledger Log: ₹0 Credit Received (Unverified / Not Credited)`;
  const claimSubject = claimDraft?.email_subject || fallbackSubject;
  const claimBody = claimDraft?.complaint_body || fallbackBody;

  const handleCopyClaim = async () => {
    try {
      await navigator.clipboard.writeText(claimBody);
      setCopiedClaim(true);
      setTimeout(() => setCopiedClaim(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const mailtoHref = `mailto:?subject=${encodeURIComponent(claimSubject)}&body=${encodeURIComponent(claimBody)}`;

  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const blacklistTarget = evidence?.scammer_vpa || evidence?.utr || '';
  const currentlyBlacklisted = blacklistTarget ? isBlacklisted(blacklistTarget) : false;

  const handleToggleBlacklist = async () => {
    if (!blacklistTarget || toggling) return;
    setToggling(true);
    try {
      await toggleBlacklist(blacklistTarget);
    } finally {
      setToggling(false);
    }
  };

  const handleDownloadPdf = () => {
    if (!evidence) return;
    exportOrderFraudEvidencePdf({
      ...evidence,
      credit_received: evidence.credit_received ?? 0,
      blacklisted: currentlyBlacklisted,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fraud-evidence-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border border-slate-200 bg-white text-slate-900 shadow-2xl backdrop-blur-md dark:border-white/10 dark:bg-[#0B111B]/95 dark:text-white sm:rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 bg-rose-700 px-5 py-3.5 text-white">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-6 w-6 shrink-0" aria-hidden="true" />
            <div>
              <h3 id="fraud-evidence-title" className="text-base font-bold">
                {evidence?.title || 'Fraud Alert Popup'}
              </h3>
              <p className="text-xs font-medium text-rose-100">
                {evidence?.banner || 'DO NOT HAND OVER GOODS — Keep for dispute record'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close fraud alert modal"
            className="rounded-lg p-1.5 text-rose-100 transition hover:bg-rose-600 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {loading || !evidence ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-rose-600" aria-hidden="true" />
              <span>Loading forensic evidence...</span>
            </div>
          ) : (
            <>
              {/* Prominent ₹0 Credit Received Log */}
              <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <ShieldOff className="h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700">
                      Bank Ledger Log
                    </p>
                    <p className="text-sm font-extrabold text-rose-950">
                      {formatINR(evidence.credit_received ?? 0)} Credit Received
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-rose-700 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                  Unverified
                </span>
              </div>

              {/* Metadata */}
              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm">
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Order ID</dt>
                  <dd className="font-mono font-bold text-slate-900 truncate">
                    {evidence.order_id}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Disputed Amount</dt>
                  <dd className="font-bold tabular-nums text-rose-700">
                    {formatINR(evidence.amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Extracted UTR</dt>
                  <dd className="font-mono text-xs font-semibold text-slate-900">
                    {evidence.utr || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium text-slate-500">Detected At</dt>
                  <dd className="text-xs font-medium text-slate-800">
                    {formatDateTime(evidence.detected_at)}
                  </dd>
                </div>
                {evidence.scammer_vpa && (
                  <div className="col-span-2 border-t border-slate-200/80 pt-2">
                    <dt className="text-[11px] font-medium text-slate-500">Suspect VPA</dt>
                    <dd className="flex items-center justify-between gap-2 font-mono text-xs font-semibold text-slate-900">
                      <span className="truncate">{evidence.scammer_vpa}</span>
                      {currentlyBlacklisted && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Blacklisted
                        </span>
                      )}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Forensics Flags */}
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Forensics Flags
                </h4>
                <ul className="mt-2 space-y-1.5">
                  {(evidence.forensics_flags || []).map((flag, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-medium text-rose-900"
                    >
                      <AlertTriangle
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                      <span>{flag}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Blacklist Scammer VPA/UTR Toggle */}
              {blacklistTarget && (
                <button
                  type="button"
                  onClick={handleToggleBlacklist}
                  disabled={toggling}
                  aria-pressed={currentlyBlacklisted}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60 ${
                    currentlyBlacklisted
                      ? 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  <Ban className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {currentlyBlacklisted
                      ? `Blacklisted: ${blacklistTarget} (Tap to Undo)`
                      : 'Blacklist Scammer VPA/UTR'}
                  </span>
                </button>
              )}

              {/* Bazaar Shield Broadcast Button */}
              <button
                type="button"
                disabled={broadcasting || broadcasted}
                onClick={async () => {
                  setBroadcasting(true);
                  try {
                    await broadcastBazaarAlert({
                      utr: evidence?.utr || null,
                      vpa: evidence?.scammer_vpa || null,
                      reason:
                        evidence?.forensics_flags?.[0] ||
                        'Suspected fake UPI screenshot',
                      pincode: '110001',
                    });
                    setBroadcasted(true);
                  } finally {
                    setBroadcasting(false);
                  }
                }}
                className={`flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer disabled:opacity-70 ${
                  broadcasted
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-amber-500/50 bg-amber-500 text-white hover:bg-amber-600'
                }`}
              >
                <Radio className="h-4 w-4" aria-hidden="true" />
                <span>
                  {broadcasted
                    ? 'Broadcasted to Nearby Shops'
                    : broadcasting
                      ? 'Broadcasting...'
                      : 'Flag & Broadcast to Nearby Shops'}
                </span>
              </button>

              {/* Cybercrime Direct Action Links */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <a
                  href="tel:1930"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 transition hover:bg-rose-100"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Dial 1930 (Helpline)</span>
                </a>
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                >
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Report on cybercrime.gov.in</span>
                </a>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="space-y-3 border-t border-slate-100 bg-slate-50 px-5 py-4">
          {evidence && !loading && (
            <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                Golden Hour Window (1930 / Bank Freeze)
              </span>
              <span className="font-mono font-bold tabular-nums text-amber-800">
                {gMins}:{gSecs} left
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              disabled={!evidence || loading}
              onClick={handleCopyClaim}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 disabled:opacity-50 cursor-pointer"
            >
              {copiedClaim ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copiedClaim ? 'Copied!' : 'Copy 1930 Complaint Text'}</span>
            </button>
            <a
              href={mailtoHref}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2.5 text-xs font-semibold text-sky-800 transition hover:bg-sky-100"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              <span>Open Pre-Filled Bank Email</span>
            </a>
            <button
              type="button"
              disabled={!evidence || loading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
            >
              <FileDown className="h-4 w-4" aria-hidden="true" />
              <span>Download Evidence PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
