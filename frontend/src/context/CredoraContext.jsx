import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from 'react';
import {
  createDemoOrder,
  simulateOrderOutcome,
  getFraudEvidence,
  toggleBlacklistEntry,
} from '../services/api.js';

const CredoraContext = createContext(null);

export function CredoraProvider({ children }) {
  const [activeTab, setActiveTab] = useState('cashier');

  // Shared Cashier state (allows Judge Demo Sandbox to override from any tab)
  const [activeOrder, setActiveOrder] = useState(null);
  const [orderStatus, setOrderStatus] = useState(null);
  const [bankDelayWarning, setBankDelayWarning] = useState('');
  const [demoBusy, setDemoBusy] = useState(false);

  // Global Fraud Alert Popup Modal state
  const [fraudModalOpen, setFraudModalOpen] = useState(false);
  const [fraudLoading, setFraudLoading] = useState(false);
  const [fraudEvidence, setFraudEvidence] = useState(null);

  // Global Blacklisted VPA / UTR registry (synced with api.js)
  const [blacklistedSet, setBlacklistedSet] = useState(() => new Set());

  const announcedOrderRef = useRef(null);

  const speakPaymentReceived = useCallback((amount) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        `₹${amount} received on Credora`
      );
      utterance.lang = 'en-IN';
      utterance.rate = 0.95;
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignore speech synthesis restrictions
    }
  }, []);

  const announcePaidOnce = useCallback(
    (orderId, amount) => {
      if (!orderId || announcedOrderRef.current === orderId) return;
      announcedOrderRef.current = orderId;
      speakPaymentReceived(amount);
    },
    [speakPaymentReceived]
  );

  const resetAnnouncement = useCallback(() => {
    announcedOrderRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const openFraudAlert = useCallback(async (orderIdOrEvidence, overrides = {}) => {
    setFraudModalOpen(true);

    if (orderIdOrEvidence && typeof orderIdOrEvidence === 'object') {
      setFraudLoading(false);
      setFraudEvidence({
        credit_received: 0,
        ...orderIdOrEvidence,
        ...overrides,
      });
      return;
    }

    setFraudLoading(true);
    setFraudEvidence(null);
    try {
      const data = await getFraudEvidence(orderIdOrEvidence);
      setFraudEvidence({
        credit_received: 0,
        ...data,
        ...overrides,
      });
    } finally {
      setFraudLoading(false);
    }
  }, []);

  const closeFraudAlert = useCallback(() => {
    setFraudModalOpen(false);
  }, []);

  const isBlacklisted = useCallback(
    (identifier) => {
      const key = String(identifier ?? '').trim().toLowerCase();
      return key ? blacklistedSet.has(key) : false;
    },
    [blacklistedSet]
  );

  const toggleBlacklist = useCallback(async (identifier) => {
    const key = String(identifier ?? '').trim().toLowerCase();
    if (!key) return false;
    const res = await toggleBlacklistEntry(identifier);
    setBlacklistedSet((prev) => {
      const next = new Set(prev);
      if (res.blacklisted) {
        next.add(key);
      } else {
        next.delete(key);
      }
      return next;
    });
    return res.blacklisted;
  }, []);

  const ensureActiveOrder = useCallback(async () => {
    if (activeOrder?.order_id) return activeOrder;
    const created = await createDemoOrder();
    resetAnnouncement();
    setActiveOrder(created);
    setOrderStatus({
      order_id: created.order_id,
      status: created.status,
      utr: null,
      paid_at: null,
    });
    return created;
  }, [activeOrder, resetAnnouncement]);

  // Judge Demo Sandbox actions
  const triggerDemoRealPayment = useCallback(async () => {
    setDemoBusy(true);
    try {
      const target = await ensureActiveOrder();
      setActiveTab('cashier');
      setBankDelayWarning('');
      const updated = await simulateOrderOutcome(target.order_id, 'PAID');
      setOrderStatus(updated);
      announcePaidOnce(target.order_id, target.amount);
    } finally {
      setDemoBusy(false);
    }
  }, [ensureActiveOrder, announcePaidOnce]);

  const triggerDemoDelayedPayment = useCallback(async () => {
    setDemoBusy(true);
    try {
      const target = await ensureActiveOrder();
      setActiveTab('cashier');
      const updated = await simulateOrderOutcome(target.order_id, 'DELAYED');
      resetAnnouncement();
      setOrderStatus(updated);
      setBankDelayWarning(
        'Bank server delay detected — UPI switch response is slow. Keep order in WAITING until real credit settles. Do NOT trust SMS/screenshots.'
      );
    } finally {
      setDemoBusy(false);
    }
  }, [ensureActiveOrder, resetAnnouncement]);

  const triggerDemoFakeScreenshot = useCallback(async () => {
    setDemoBusy(true);
    try {
      const target = await ensureActiveOrder();
      setActiveTab('cashier');
      setBankDelayWarning('');
      const updated = await simulateOrderOutcome(target.order_id, 'FAKE_BLOCKED');
      setOrderStatus(updated);
      const evidence = await getFraudEvidence(target.order_id);
      setFraudEvidence({
        ...evidence,
        title: 'Fraud Alert — Fake / Reused Screenshot',
        banner: 'DO NOT HAND OVER GOODS — Zero bank credit confirmed',
      });
      setFraudModalOpen(true);
    } finally {
      setDemoBusy(false);
    }
  }, [ensureActiveOrder]);

  const value = {
    activeTab,
    setActiveTab,
    activeOrder,
    setActiveOrder,
    orderStatus,
    setOrderStatus,
    bankDelayWarning,
    setBankDelayWarning,
    demoBusy,
    speakPaymentReceived,
    announcePaidOnce,
    resetAnnouncement,
    fraudModalOpen,
    fraudLoading,
    fraudEvidence,
    openFraudAlert,
    closeFraudAlert,
    blacklistedSet,
    isBlacklisted,
    toggleBlacklist,
    triggerDemoRealPayment,
    triggerDemoDelayedPayment,
    triggerDemoFakeScreenshot,
  };

  return (
    <CredoraContext.Provider value={value}>{children}</CredoraContext.Provider>
  );
}

export function useCredora() {
  const ctx = useContext(CredoraContext);
  if (!ctx) {
    throw new Error('useCredora must be used inside <CredoraProvider>');
  }
  return ctx;
}
