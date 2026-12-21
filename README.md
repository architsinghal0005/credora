# Credora — UPI Reconciliation & Fraud Detection

**Credora** is a mobile-first UPI payment verification, fraud detection, and day-end reconciliation web application built for Indian shopkeepers and merchants. It eliminates fake payment screenshot scams, blocks fraudulent "I paid twice" refund claims, and automates 3-way reconciliation between cashier bills, live payment alerts, and bank statements.

---

## The Problem
Small and medium merchants across India increasingly face UPI payment fraud:
- **Fake & Edited Screenshots:** Scammers show doctored payment success screens without actual money hitting the merchant's bank account.
- **Reused Screenshots:** Fraudsters reuse an older valid UTR/receipt for a new purchase.
- **Fake Duplicate Refund Claims:** Customers claim *"money was deducted twice"* to pressure shopkeepers into issuing instant cash/UPI refunds.
- **Manual Day-End Tallying:** Shopkeepers spend hours manually matching daily bills against bank statements, often missing unpaid orders.

---

## Core Features

- **Zero-Hardware Dynamic QR:** Enter the bill amount to generate a single-use dynamic UPI QR (`ORD-XXXX`). The screen waits in **Amber**, and switches to **Green + Voice Alert** only when a real credit is verified.
- **Hybrid Screenshot Checker:** Upload or drop a customer's UPI screenshot to extract the 12-digit UTR and amount via OCR, cross-check against the credit ledger (*missing, reused, or mismatched*), and run lightweight tampering forensics.
- **Refund Guardrail:** Verifies any UTR or Order ID against settled credits before a shopkeeper issues a refund—automatically blocking fake *"I paid twice"* claims.
- **3-Way Auto-Reconciliation:** Upload a day-end Bank Statement CSV to automatically match **Cashier Bills ↔ Live Alerts ↔ Bank Credits** into `Matched`, `Pending`, and `Unmatched / Fraud`.
- **1-Click Fraud Response:** Blocks goods handover with a Red Alert, exports a formatted **PDF Evidence Pack** (Order ID, screenshot, UTR, ₹0 credit log), provides direct links to **`1930`** and **`cybercrime.gov.in`**, and blacklists repeat scammers.
- **Judge Demo Sandbox:** Built-in floating control bar to simulate a **Real Payment**, **Delayed Payment**, and **Fake/Reused Screenshot** live during demos.

---

## App Workflow

1. **Create Bill:** Shopkeeper enters amount → Dynamic QR generated (`WAITING`).
2. **Verify:** Real webhook/bank credit arrives → **Green** confirmation + voice announcement → close order.
3. **Dispute (Screenshot Shown):** Upload customer screenshot → OCR extracts UTR & amount → cross-checked against ledger.
4. **Act (Fraud Detected):** **Red Alert** → block handover → 1-click **PDF Evidence Pack** export & cybercrime reporting.
5. **Day-End Reconciliation:** Upload bank statement `.csv` → auto-reconcile all daily transactions.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite), Tailwind CSS, `lucide-react`, `qrcode.react`, `jspdf`, Web Speech API |
| **Backend** | Python, FastAPI, OCR & Image Forensics Engine, CSV Reconciliation Engine |
| **Contract** | Shared REST specification in `/docs/api_contract.json` |

---

## Repository Structure

```text
credora/
├── frontend/                  # React + Vite mobile-first web application
│   └── src/
│       └── services/
│           └── api.js         # Single API service layer (matches api_contract.json)
├── backend/                   # FastAPI backend, OCR, forensics, and reconciliation engine
└── docs/
    └── api_contract.json      # Shared API schema between frontend and backend
```

---

## Getting Started (Frontend)

### Prerequisites
- Node.js (v18+ recommended)
- npm

### Installation & Local Run
```bash
# 1. Clone the repository
git clone https://github.com/architsinghal0005/credora.git
cd credora/frontend

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open the local URL shown in your terminal (typically `http://localhost:5173`). For the best shopkeeper experience, preview in mobile viewport or open on a phone.

### Production Build
```bash
npm run build
```

---

## Team Workflow & Branching

- `main` — Production-ready integrated codebase.
- `feat/frontend-ui` — Frontend UI, mock API layer, PDF export, and Judge Demo Sandbox (`/frontend`).
- `feat/backend-engine` — FastAPI routes, OCR/forensics, database, and live API integration (`/backend`).

> **Integration Note:** All frontend data calls are isolated in `frontend/src/services/api.js` adhering to `/docs/api_contract.json`, allowing seamless backend swap-in without modifying UI components.