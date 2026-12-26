/**
 * Credora Mock API Service
 * Strictly aligned with /docs/api_contract.json.
 *
 * Flip USE_MOCK to false and set API_BASE_URL when connecting to the live backend.
 */

const USE_MOCK = false;
const API_BASE_URL = 'https://credora-kgj2.onrender.com/api';

// =============================================================================
// Mock Merchant & Ledger Data (ALL mock data lives exclusively in this file)
// =============================================================================

const MOCK_MERCHANT = {
  vpa: 'neil.ahuja@ptaxis',
  name: 'CredoraMart',
};

const INITIAL_TRANSACTIONS = [
  {
    order_id: 'ORD-8821',
    amount: 450,
    utr: '435612987654',
    status: 'Matched',
    timestamp: '2026-12-21T10:15:42Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8822',
    amount: 1280,
    utr: '435619042817',
    status: 'Matched',
    timestamp: '2026-12-21T10:22:18Z',
    duplicate_credit: true,
  },
  {
    order_id: 'ORD-8823',
    amount: 2450,
    utr: '435624881039',
    status: 'Unmatched / Fraud',
    timestamp: '2026-12-21T10:31:05Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8824',
    amount: 185,
    utr: '435630119482',
    status: 'Matched',
    timestamp: '2026-12-21T10:44:51Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8825',
    amount: 3200,
    utr: '435637552910',
    status: 'Pending',
    timestamp: '2026-12-21T10:53:29Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8826',
    amount: 640,
    utr: '435641783204',
    status: 'Matched',
    timestamp: '2026-12-21T11:04:12Z',
    duplicate_credit: true,
  },
  {
    order_id: 'ORD-8827',
    amount: 79,
    utr: '435648920311',
    status: 'Matched',
    timestamp: '2026-12-21T11:12:47Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8828',
    amount: 5499,
    utr: '435652108746',
    status: 'Unmatched / Fraud',
    timestamp: '2026-12-21T11:25:33Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8829',
    amount: 920,
    utr: '435659440128',
    status: 'Matched',
    timestamp: '2026-12-21T11:41:09Z',
    duplicate_credit: false,
  },
  {
    order_id: 'ORD-8830',
    amount: 1650,
    utr: '435663817295',
    status: 'Pending',
    timestamp: '2026-12-21T11:58:24Z',
    duplicate_credit: false,
  },
];

const MOCK_ORDERS = new Map([
  [
    'ORD-8821',
    {
      order_id: 'ORD-8821',
      amount: 450,
      upi_qr_string: 'upi://pay?pa=credora.shop@okaxis&pn=CredoraMart&am=450&tr=ORD-8821',
      status: 'PAID',
      utr: '435612987654',
      created_at: '2026-12-21T10:15:00Z',
      paid_at: '2026-12-21T10:15:42Z',
      pollCount: 2,
    },
  ],
  [
    'ORD-8823',
    {
      order_id: 'ORD-8823',
      amount: 2450,
      upi_qr_string: 'upi://pay?pa=credora.shop@okaxis&pn=CredoraMart&am=2450&tr=ORD-8823',
      status: 'FAKE_BLOCKED',
      utr: '435624881039',
      created_at: '2026-12-21T10:30:10Z',
      paid_at: null,
      pollCount: 1,
    },
  ],
]);

const MOCK_SCREENSHOT_SCENARIOS = [
  {
    extracted_utr: '435624881039',
    extracted_amount: 2450,
    verdict: 'FAKE',
    forensics_flags: [
      'Font mismatch detected on amount field',
      'UTR not found in bank credit ledger',
      'Compression artifacts around timestamp area',
    ],
    ledger_match: false,
  },
  {
    extracted_utr: '435612987654',
    extracted_amount: 450,
    verdict: 'REUSED',
    forensics_flags: [
      'UTR already redeemed against ORD-8821',
      'Screenshot timestamp is older than current order window',
    ],
    ledger_match: true,
  },
  {
    extracted_utr: '435659440128',
    extracted_amount: 1920,
    verdict: 'MISMATCHED',
    forensics_flags: [
      'Screenshot amount (₹1,920) differs from bank credit (₹920)',
      'Order reference mismatch with active queue',
    ],
    ledger_match: false,
  },
  {
    extracted_utr: '435671239804',
    extracted_amount: 1150,
    verdict: 'SAFE',
    forensics_flags: [],
    ledger_match: true,
  },
];

let transactionsStore = INITIAL_TRANSACTIONS.map((tx) => ({ ...tx }));
let orderSequence = 8831;
let screenshotCursor = 0;
const blacklistedIdentifiers = new Set();
const DEMO_DEFAULT_AMOUNT = 450;

// =============================================================================
// Internal Helpers
// =============================================================================

function delay(ms = 420) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function generateOrderId() {
  const id = `ORD-${orderSequence}`;
  orderSequence += 1;
  return id;
}

function generateUtr() {
  const prefix = '4356';
  const suffix = String(Math.floor(10000000 + Math.random() * 89999999));
  return `${prefix}${suffix}`;
}

function buildUpiQrString(amount, orderId) {
  return `upi://pay?pa=${MOCK_MERCHANT.vpa}&pn=${encodeURIComponent(
    MOCK_MERCHANT.name
  )}&am=${amount}&tr=${orderId}`;
}

function extractFileFromInput(input) {
  if (input instanceof FormData) {
    return input.get('file');
  }
  return input;
}

// =============================================================================
// Public API Functions (matching /docs/api_contract.json)
// =============================================================================

/**
 * POST /api/orders
 * Accepts either a numeric amount (`createOrder(450)`) or `{ amount, customer_note }`.
 * @param {number | { amount: number, customer_note?: string }} input
 * @returns {Promise<{ order_id: string, amount: number, upi_qr_string: string, status: string, created_at: string }>}
 */
export async function createOrder(input) {
  const isObject = input !== null && typeof input === 'object';
  const amount = Number(isObject ? input.amount : input);
  const customerNote = isObject ? String(input.customer_note ?? '').trim() : '';

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Please enter a valid positive amount in ₹.');
  }

  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, customer_note: customerNote }),
    });
    if (!res.ok) throw new Error('Failed to create order.');
    return res.json();
  }

  await delay(400);

  const roundedAmount = Math.round(amount * 100) / 100;
  const order_id = generateOrderId();
  const created_at = new Date().toISOString();
  const upi_qr_string = buildUpiQrString(roundedAmount, order_id);

  const orderRecord = {
    order_id,
    amount: roundedAmount,
    customer_note: customerNote,
    upi_qr_string,
    status: 'WAITING',
    utr: null,
    created_at,
    paid_at: null,
    pollCount: 0,
  };

  MOCK_ORDERS.set(order_id, orderRecord);

  transactionsStore = [
    {
      order_id,
      amount: roundedAmount,
      utr: 'Pending UTR',
      status: 'Pending',
      timestamp: created_at,
      duplicate_credit: false,
    },
    ...transactionsStore,
  ];

  return {
    order_id: orderRecord.order_id,
    amount: orderRecord.amount,
    upi_qr_string: orderRecord.upi_qr_string,
    status: orderRecord.status,
    created_at: orderRecord.created_at,
  };
}

/**
 * GET /api/orders/:order_id/status
 * @param {string} orderId
 * @returns {Promise<{ order_id: string, status: 'PAID' | 'WAITING' | 'FAKE_BLOCKED', utr: string | null, paid_at: string | null }>}
 */
export async function checkOrderStatus(orderId) {
  if (!orderId) {
    throw new Error('Order ID is required.');
  }

  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}/status`);
    if (!res.ok) throw new Error('Failed to fetch order status.');
    return res.json();
  }

  await delay(320);

  const existing = MOCK_ORDERS.get(orderId);
  if (!existing) {
    return {
      order_id: orderId,
      status: 'WAITING',
      utr: null,
      paid_at: null,
    };
  }

  existing.pollCount += 1;

  // Simulate customer completing payment on the second poll check
  if (existing.status === 'WAITING' && existing.pollCount >= 2) {
    existing.status = 'PAID';
    existing.utr = generateUtr();
    existing.paid_at = new Date().toISOString();

    transactionsStore = transactionsStore.map((tx) =>
      tx.order_id === orderId
        ? {
            ...tx,
            utr: existing.utr,
            status: 'Matched',
            timestamp: existing.paid_at,
          }
        : tx
    );
  }

  return {
    order_id: existing.order_id,
    status: existing.status,
    utr: existing.utr,
    paid_at: existing.paid_at,
  };
}

/**
 * POST /api/verify-screenshot
 * @param {File | FormData} input - Image file or FormData containing key "file"
 * @returns {Promise<{ extracted_utr: string, extracted_amount: number, verdict: 'SAFE' | 'FAKE' | 'REUSED' | 'MISMATCHED', forensics_flags: string[], ledger_match: boolean }>}
 */
export async function verifyScreenshot(input) {
  const file = extractFileFromInput(input);
  if (!file) {
    throw new Error('Please upload a payment screenshot image to verify.');
  }

  if (!USE_MOCK) {
    const formData = input instanceof FormData ? input : new FormData();
    if (!(input instanceof FormData)) {
      formData.append('file', file);
    }
    const res = await fetch(`${API_BASE_URL}/verify-screenshot`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Screenshot verification failed.');
    return res.json();
  }

  await delay(650);

  const fileName = String(file.name ?? '').toLowerCase();
  let scenario;

  if (fileName.includes('fake') || fileName.includes('edit') || fileName.includes('tamper')) {
    scenario = MOCK_SCREENSHOT_SCENARIOS[0];
  } else if (fileName.includes('reuse') || fileName.includes('dup') || fileName.includes('old')) {
    scenario = MOCK_SCREENSHOT_SCENARIOS[1];
  } else if (fileName.includes('mismatch') || fileName.includes('wrong') || fileName.includes('diff')) {
    scenario = MOCK_SCREENSHOT_SCENARIOS[2];
  } else if (fileName.includes('safe') || fileName.includes('valid') || fileName.includes('ok')) {
    scenario = MOCK_SCREENSHOT_SCENARIOS[3];
  } else {
    scenario = MOCK_SCREENSHOT_SCENARIOS[screenshotCursor % MOCK_SCREENSHOT_SCENARIOS.length];
    screenshotCursor += 1;
  }

  return {
    extracted_utr: scenario.extracted_utr,
    extracted_amount: scenario.extracted_amount,
    verdict: scenario.verdict,
    forensics_flags: [...scenario.forensics_flags],
    ledger_match: scenario.ledger_match,
  };
}

/**
 * GET /api/transactions
 * @returns {Promise<Array<{ order_id: string, amount: number, utr: string, status: 'Matched' | 'Pending' | 'Unmatched / Fraud', timestamp: string, duplicate_credit: boolean }>>}
 */
export async function getTransactions() {
  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/transactions`);
    if (!res.ok) throw new Error('Failed to load transactions.');
    return res.json();
  }

  await delay(300);
  return transactionsStore.map((tx) => ({ ...tx }));
}

/**
 * POST /api/reconcile-csv
 * @param {File | FormData} input - CSV file or FormData containing key "file"
 * @returns {Promise<{ total_rows: number, matched: number, pending: number, fraud_or_unmatched: number }>}
 */
export async function uploadBankCSV(input) {
  const file = extractFileFromInput(input);
  if (!file) {
    throw new Error('Please select a bank statement CSV file.');
  }

  if (!USE_MOCK) {
    const formData = input instanceof FormData ? input : new FormData();
    if (!(input instanceof FormData)) {
      formData.append('file', file);
    }
    const res = await fetch(`${API_BASE_URL}/reconcile-csv`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('CSV reconciliation failed.');
    return res.json();
  }

  await delay(700);

  let detectedRows = 42;
  if (typeof file.text === 'function') {
    try {
      const content = await file.text();
      const lines = content
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
      if (lines.length > 1) {
        detectedRows = lines.length - 1;
      }
    } catch {
      detectedRows = 42;
    }
  }

  if (detectedRows === 42) {
    return {
      total_rows: 42,
      matched: 38,
      pending: 2,
      fraud_or_unmatched: 2,
    };
  }

  const fraud_or_unmatched = detectedRows >= 10 ? 2 : detectedRows >= 4 ? 1 : 0;
  const pending = detectedRows >= 6 ? 2 : detectedRows >= 2 ? 1 : 0;
  const matched = Math.max(0, detectedRows - pending - fraud_or_unmatched);

  return {
    total_rows: detectedRows,
    matched,
    pending,
    fraud_or_unmatched,
  };
}

/**
 * Check refund eligibility against the ledger using a 12-digit UTR or order ID.
 * Useful when a customer reports a duplicate debit or claims a double payment.
 *
 * @param {string} identifier - 12-digit UTR or Order ID (e.g., ORD-8822)
 * @returns {Promise<{
 *   found: boolean,
 *   eligible: boolean,
 *   reason: string,
 *   refund_amount: number,
 *   transaction: { order_id: string, amount: number, utr: string, status: string, timestamp: string, duplicate_credit: boolean } | null
 * }>}
 */
export async function checkRefundEligibility(identifier) {
  const query = String(identifier ?? '').trim();
  if (!query) {
    throw new Error('Enter a 12-digit UTR number or Order ID.');
  }

  if (!USE_MOCK) {
    const res = await fetch(
      `${API_BASE_URL}/refund-check?identifier=${encodeURIComponent(query)}`
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to check refund eligibility.');
    }
    return res.json();
  }

  await delay(360);

  const normalized = query.toUpperCase();
  const tx = transactionsStore.find(
    (row) => row.utr === query || row.order_id.toUpperCase() === normalized
  );

  if (!tx) {
    return {
      found: false,
      eligible: false,
      reason: 'No matching UTR or Order ID found in the bank credit ledger. Do not issue a refund.',
      refund_amount: 0,
      transaction: null,
    };
  }

  if (tx.duplicate_credit) {
    return {
      found: true,
      eligible: true,
      reason: 'Duplicate credit confirmed in bank ledger for this transaction. Safe to refund 1× extra payment.',
      refund_amount: tx.amount,
      transaction: { ...tx },
    };
  }

  if (tx.status === 'Unmatched / Fraud') {
    return {
      found: true,
      eligible: false,
      reason: 'Flagged as Unmatched / Fraud. No verified bank credit received — block refund.',
      refund_amount: 0,
      transaction: { ...tx },
    };
  }

  if (tx.status === 'Pending') {
    return {
      found: true,
      eligible: false,
      reason: 'Settlement is still pending. Wait for bank CSV confirmation before issuing a refund.',
      refund_amount: 0,
      transaction: { ...tx },
    };
  }

  return {
    found: true,
    eligible: false,
    reason: 'Single credit matched against the order. No duplicate payment detected.',
    refund_amount: 0,
    transaction: { ...tx },
  };
}

/**
 * Retrieve mock forensic fraud evidence for a blocked order (used by Fraud Evidence Popup).
 * @param {string} orderId
 */
export async function getFraudEvidence(orderId) {
  await delay(180);
  const order = MOCK_ORDERS.get(orderId);
  const tx = transactionsStore.find((row) => row.order_id === orderId);
  const utr = order?.utr ?? tx?.utr ?? '435624881039';

  return {
    order_id: orderId,
    amount: order?.amount ?? tx?.amount ?? DEMO_DEFAULT_AMOUNT,
    utr,
    scammer_vpa: order?.scammer_vpa ?? 'quickpay.help@ybl',
    credit_received: 0,
    detected_at: order?.flagged_at ?? tx?.timestamp ?? new Date().toISOString(),
    status: 'FAKE_BLOCKED',
    risk_score: 96,
    summary:
      'Payment claim failed real-time bank credit verification. No matching inward credit was settled in the merchant account.',
    forensics_flags: order?.forensics_flags ?? [
      'UTR not found in bank credit ledger',
      'Font inconsistency detected on payment amount field',
      'Suspicious edit artifacts around settlement timestamp',
      'Duplicate or replayed notification pattern detected',
    ],
  };
}

/**
 * Toggle blacklist status for a scammer VPA or 12-digit UTR in the mock registry.
 * @param {string} identifier
 * @returns {Promise<{ identifier: string, blacklisted: boolean, total_blacklisted: number }>}
 */
export async function toggleBlacklistEntry(identifier) {
  const normalized = String(identifier ?? '').trim().toLowerCase();
  if (!normalized) {
    throw new Error('Valid VPA or UTR is required to update the blacklist.');
  }
  await delay(150);
  if (blacklistedIdentifiers.has(normalized)) {
    blacklistedIdentifiers.delete(normalized);
  } else {
    blacklistedIdentifiers.add(normalized);
  }
  return {
    identifier,
    blacklisted: blacklistedIdentifiers.has(normalized),
    total_blacklisted: blacklistedIdentifiers.size,
  };
}

/**
 * Create a sample order for Judge Demo Sandbox when no active Cashier order exists.
 */
export async function createDemoOrder() {
  return createOrder({
    amount: DEMO_DEFAULT_AMOUNT,
    customer_note: 'Judge Demo Order',
  });
}

/**
 * Demo helper: transition a mock order directly to PAID, DELAYED (WAITING), or FAKE_BLOCKED
 * so all Cashier and Fraud Alert states can be verified without altering API contract shapes.
 * @param {string} orderId
 * @param {'PAID' | 'DELAYED' | 'FAKE_BLOCKED'} outcome
 */
export async function simulateOrderOutcome(orderId, outcome) {
  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ outcome }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to simulate order outcome.');
    }
    return res.json();
  }

  await delay(220);
  const existing = MOCK_ORDERS.get(orderId);
  if (!existing) {
    throw new Error('Order not found.');
  }

  const now = new Date().toISOString();
  const utr = existing.utr || generateUtr();

  if (outcome === 'PAID') {
    existing.status = 'PAID';
    existing.utr = utr;
    existing.paid_at = now;
    existing.flagged_at = null;
    existing.forensics_flags = [];

    transactionsStore = transactionsStore.map((tx) =>
      tx.order_id === orderId
        ? { ...tx, utr, status: 'Matched', timestamp: now }
        : tx
    );
  } else if (outcome === 'DELAYED') {
    existing.status = 'WAITING';
    existing.utr = null;
    existing.paid_at = null;
    existing.flagged_at = null;
    existing.pollCount = 0;

    transactionsStore = transactionsStore.map((tx) =>
      tx.order_id === orderId
        ? { ...tx, utr: 'Pending UTR', status: 'Pending', timestamp: now }
        : tx
    );
  } else if (outcome === 'FAKE_BLOCKED') {
    existing.status = 'FAKE_BLOCKED';
    existing.utr = utr;
    existing.scammer_vpa = 'refund.desk88@okicici';
    existing.paid_at = null;
    existing.flagged_at = now;
    existing.forensics_flags = [
      'UTR not found in real-time bank credit feed (₹0 received)',
      'Screenshot metadata indicates post-capture pixel editing',
      'Order amount mismatch against incoming webhook payload',
    ];

    transactionsStore = transactionsStore.map((tx) =>
      tx.order_id === orderId
        ? { ...tx, utr, status: 'Unmatched / Fraud', timestamp: now }
        : tx
    );
  }

  return {
    order_id: existing.order_id,
    status: existing.status,
    utr: existing.utr,
    paid_at: existing.paid_at,
  };
}


export async function resetDashboard() {
  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/reset`, { method: 'POST' });
    if (!res.ok) {
      throw new Error('Failed to reset dashboard.');
    }
    return res.json();
  }

  transactionsStore = [...INITIAL_TRANSACTIONS];
  MOCK_ORDERS.clear();
  return { status: 'ok' };
}

export async function reportBazaarShield({ utr, vpa, reason, pincode = '110001' }) {
  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/bazaar-shield/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ utr, vpa, reason, pincode }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to broadcast Bazaar Shield alert.');
    }
    return res.json();
  }

  return {
    id: Date.now(),
    utr: utr || null,
    vpa: vpa || null,
    reason: reason || 'Suspected fake UPI screenshot',
    pincode,
    report_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

export async function getBazaarShieldAlerts(pincode = '110001') {
  if (!USE_MOCK) {
    const res = await fetch(
      `${API_BASE_URL}/bazaar-shield/alerts?pincode=${encodeURIComponent(pincode)}`
    );
    if (!res.ok) {
      throw new Error('Failed to load Bazaar Shield alerts.');
    }
    return res.json();
  }

  return [];
}

export async function draftFraudClaim({ order_id, utr, amount }) {
  if (!USE_MOCK) {
    const res = await fetch(`${API_BASE_URL}/fraud-claim/draft`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id, utr, amount }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to draft fraud claim.');
    }
    return res.json();
  }

  const now = new Date();
  const deadline = new Date(now.getTime() + 60 * 60 * 1000);
  const utrText = utr || 'N/A';
  const email_subject = `URGENT: UPI Fraud Report – Order ${order_id} | UTR ${utrText} | ₹${amount}`;
  return {
    order_id,
    utr: utrText,
    amount,
    golden_hour_deadline: deadline.toISOString(),
    email_subject,
    complaint_body: `Order ID: ${order_id}\nClaimed Amount: ₹${amount}\nReported UTR: ${utrText}\nBank Ledger Log: ₹0 Credit Received`,
  };
}
