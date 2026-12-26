import base64
import hashlib
import hmac
import json
import os
import random
import urllib.error
import urllib.request
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Generator, List, Optional

from fastapi import Depends, FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from models import (
    MERCHANT_NAME,
    MERCHANT_VPA,
    BankCredit,
    BazaarShieldAlert,
    Blacklist,
    FlaggedIncident,
    Order,
    SessionLocal,
    init_db,
)
from ocr_forensics import analyze_screenshot
from pdf_export import build_evidence_pdf
from reconciler import reconcile_bank_csv


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Credora API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


class CreateOrderRequest(BaseModel):
    amount: float = Field(..., gt=0)
    customer_note: Optional[str] = None


class SimulateOrderRequest(BaseModel):
    outcome: str  # "PAID" | "DELAYED" | "FAKE_BLOCKED"


class BlacklistToggleRequest(BaseModel):
    identifier: str
    reason: Optional[str] = "Flagged by merchant"


def _iso(dt: Optional[datetime]) -> Optional[str]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat().replace("+00:00", "Z")


def _next_order_id(db: Session) -> str:
    count = db.query(Order).count()
    return f"ORD-{8821 + count}"


def _generate_utr() -> str:
    return f"4356{random.randint(10000000, 99999999)}"


def _map_order_status_to_ledger(status: str) -> str:
    if status == "PAID":
        return "Matched"
    if status == "FAKE_BLOCKED":
        return "Unmatched / Fraud"
    return "Pending"


def _create_razorpay_payment_link(order_id: str, amount: float, description: Optional[str] = None) -> Optional[str]:
    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not key_id or not key_secret:
        return None

    auth = base64.b64encode(f"{key_id}:{key_secret}".encode("utf-8")).decode("ascii")
    body = json.dumps(
        {
            "amount": int(round(amount * 100)),
            "currency": "INR",
            "reference_id": f"{order_id}-{random.randint(1000, 9999)}",
            "description": description or f"Credora order {order_id}",
            "notes": {"order_id": order_id},
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        "https://api.razorpay.com/v1/payment_links",
        data=body,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data.get("short_url")
    except (urllib.error.URLError, json.JSONDecodeError, OSError) as exc:
        print(f"[Razorpay] Failed to create payment link for {order_id}: {exc}")
        return None


@app.post("/api/orders")
def create_order(payload: CreateOrderRequest, db: Session = Depends(get_db)):
    order_id = _next_order_id(db)
    rzp_url = _create_razorpay_payment_link(order_id, payload.amount, payload.customer_note)
    upi_qr = (
        rzp_url
        or f"upi://pay?pa={MERCHANT_VPA}&pn={MERCHANT_NAME}&am={int(payload.amount) if payload.amount.is_integer() else payload.amount}&tr={order_id}"
    )
    order = Order(
        order_id=order_id,
        amount=payload.amount,
        customer_note=payload.customer_note,
        upi_qr_string=upi_qr,
        status="WAITING",
    )
    db.add(order)
    db.commit()
    db.refresh(order)

    return {
        "order_id": order.order_id,
        "amount": order.amount,
        "upi_qr_string": order.upi_qr_string,
        "status": order.status,
        "created_at": _iso(order.created_at),
    }


@app.get("/api/orders/{order_id}/status")
def get_order_status(order_id: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    return {
        "order_id": order.order_id,
        "status": order.status,
        "utr": order.utr,
        "paid_at": _iso(order.paid_at),
        "order_code_suffix": order.order_id[-2:] if order.status == "PAID" else None,
    }


@app.post("/api/orders/{order_id}/simulate")
def simulate_order(order_id: str, payload: SimulateOrderRequest, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    outcome = payload.outcome.upper()
    if outcome == "PAID":
        utr = order.utr or _generate_utr()
        now = datetime.now(timezone.utc)
        order.status = "PAID"
        order.utr = utr
        order.paid_at = now
        if not db.query(BankCredit).filter(BankCredit.utr == utr).first():
            db.add(
                BankCredit(
                    utr=utr,
                    amount=order.amount,
                    payer_vpa="demo.customer@okaxis",
                    order_id=order.order_id,
                    credit_timestamp=now,
                    reconciled=True,
                )
            )
    elif outcome == "FAKE_BLOCKED":
        utr = order.utr or _generate_utr()
        order.status = "FAKE_BLOCKED"
        order.utr = utr
        db.add(
            FlaggedIncident(
                order_id=order.order_id,
                utr=utr,
                verdict="FAKE",
                extracted_amount=order.amount,
                scammer_vpa="scammer.demo@ybl",
                forensics_flags=json.dumps(
                    [
                        "Simulated fake screenshot attack",
                        "UTR not found in bank credit ledger",
                    ]
                ),
                ela_score=18.4,
            )
        )
    elif outcome == "DELAYED":
        order.status = "WAITING"
    else:
        raise HTTPException(status_code=400, detail="Invalid simulation outcome")

    db.commit()
    db.refresh(order)

    return {
        "order_id": order.order_id,
        "status": order.status,
        "utr": order.utr,
        "paid_at": _iso(order.paid_at),
        "order_code_suffix": order.order_id[-2:] if order.status == "PAID" else None,
    }


def _sync_recent_razorpay_payments(db: Session) -> int:
    key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()
    key_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not key_id or not key_secret:
        return 0

    auth = base64.b64encode(f"{key_id}:{key_secret}".encode("utf-8")).decode("ascii")
    req = urllib.request.Request(
        "https://api.razorpay.com/v1/payments?count=100",
        headers={"Authorization": f"Basic {auth}"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, json.JSONDecodeError, OSError) as exc:
        print(f"[Razorpay] Failed to sync payments: {exc}")
        return 0

    added = 0
    for item in data.get("items") or []:
        if item.get("status") != "captured":
            continue
        acquirer = item.get("acquirer_data") or {}
        utr = (
            acquirer.get("upi_transaction_id")
            or acquirer.get("rrn")
            or item.get("id")
        )
        if not utr:
            continue
        existing = db.query(BankCredit).filter(BankCredit.utr == utr).first()
        if existing:
            continue
        amount = round(float(item.get("amount") or 0) / 100.0, 2)
        created_ts = item.get("created_at")
        credit_time = (
            datetime.fromtimestamp(created_ts, tz=timezone.utc)
            if isinstance(created_ts, (int, float))
            else datetime.now(timezone.utc)
        )
        notes = item.get("notes") or {}
        db.add(
            BankCredit(
                utr=utr,
                amount=amount,
                payer_vpa=item.get("vpa") or "",
                order_id=notes.get("order_id"),
                reconciled=False,
                credit_timestamp=credit_time,
            )
        )
        added += 1

    if added:
        db.commit()
    return added


@app.post("/api/verify-screenshot")
async def verify_screenshot_endpoint(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    image_bytes = await file.read()
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image file")
    _sync_recent_razorpay_payments(db)
    result = analyze_screenshot(db, image_bytes, filename=file.filename or "screenshot.png")
    extracted_utr = (result.get("extracted_utr") or "").strip()
    if extracted_utr:
        cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
        nearby = (
            db.query(BazaarShieldAlert)
            .filter(
                BazaarShieldAlert.utr == extracted_utr,
                BazaarShieldAlert.updated_at >= cutoff,
            )
            .first()
        )
        if nearby:
            flags = list(result.get("forensics_flags") or [])
            flags.append(
                f"Bazaar Shield Alert: Reported {nearby.report_count}x near pincode {nearby.pincode} ({nearby.reason})"
            )
            result["forensics_flags"] = flags
    return result


@app.get("/api/transactions")
def list_transactions(db: Session = Depends(get_db)) -> List[dict]:
    orders = db.query(Order).order_by(Order.created_at.desc()).all()
    return [
        {
            "order_id": o.order_id,
            "amount": o.amount,
            "utr": o.utr or "—",
            "status": _map_order_status_to_ledger(o.status),
            "timestamp": _iso(o.paid_at or o.created_at),
            "duplicate_credit": o.duplicate_credit,
        }
        for o in orders
    ]


@app.post("/api/reconcile-csv")
async def reconcile_csv_endpoint(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    csv_bytes = await file.read()
    if not csv_bytes:
        raise HTTPException(status_code=400, detail="Empty CSV file")
    return reconcile_bank_csv(db, csv_bytes)


@app.get("/api/fraud-evidence/{order_id}")
def get_fraud_evidence(order_id: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    incident = (
        db.query(FlaggedIncident)
        .filter(FlaggedIncident.order_id == order_id)
        .order_by(FlaggedIncident.created_at.desc())
        .first()
    )

    flags = []
    scammer_vpa = "unknown@upi"
    if incident:
        scammer_vpa = incident.scammer_vpa or scammer_vpa
        if incident.forensics_flags:
            try:
                flags = json.loads(incident.forensics_flags)
            except json.JSONDecodeError:
                flags = [incident.forensics_flags]

    return {
        "order_id": order.order_id,
        "amount": order.amount,
        "utr": order.utr or "N/A",
        "status": order.status,
        "scammer_vpa": scammer_vpa,
        "credit_received": 0 if order.status == "FAKE_BLOCKED" else order.amount,
        "forensics_flags": flags or ["UTR not found in bank credit ledger"],
        "timestamp": _iso(order.created_at),
    }


@app.get("/api/refund-check")
def check_refund_eligibility(identifier: str, db: Session = Depends(get_db)):
    query = identifier.strip()
    order = (
        db.query(Order)
        .filter((Order.order_id == query) | (Order.utr == query))
        .first()
    )
    if not order:
        return {
            "eligible": False,
            "reason": "No matching order or UTR found in ledger",
            "status": "NOT_FOUND",
        }

    if order.status == "FAKE_BLOCKED":
        return {
            "eligible": False,
            "reason": "Order is flagged as FAKE_BLOCKED — do not issue refund",
            "status": order.status,
            "order_id": order.order_id,
        }

    return {
        "eligible": order.status == "PAID",
        "reason": "Verified bank credit found" if order.status == "PAID" else "Payment still pending",
        "status": order.status,
        "order_id": order.order_id,
        "amount": order.amount,
    }


@app.post("/api/blacklist/toggle")
def toggle_blacklist(payload: BlacklistToggleRequest, db: Session = Depends(get_db)):
    entry = db.query(Blacklist).filter(Blacklist.identifier == payload.identifier).first()
    if entry:
        db.delete(entry)
        db.commit()
        return {"identifier": payload.identifier, "blacklisted": False}

    db.add(Blacklist(identifier=payload.identifier, reason=payload.reason))
    db.commit()
    return {"identifier": payload.identifier, "blacklisted": True}


@app.get("/api/export-pdf/{order_id}")
def export_order_pdf(order_id: str, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    incident = (
        db.query(FlaggedIncident)
        .filter(FlaggedIncident.order_id == order_id)
        .order_by(FlaggedIncident.created_at.desc())
        .first()
    )
    flags: List[str] = []
    if incident and incident.forensics_flags:
        try:
            flags = json.loads(incident.forensics_flags)
        except json.JSONDecodeError:
            flags = [incident.forensics_flags]

    pdf_bytes = build_evidence_pdf(
        title=f"Fraud & Reconciliation Evidence ({order.order_id})",
        summary_fields={
            "Order ID": order.order_id,
            "Amount (INR)": f"Rs. {order.amount:,.2f}",
            "UTR": order.utr or "N/A",
            "Status": order.status,
            "Duplicate Credit": "Yes" if order.duplicate_credit else "No",
            "Created At": _iso(order.created_at) or "N/A",
        },
        flags=flags,
    )

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="credora-{order.order_id}.pdf"'},
    )


@app.post("/api/reset")
def reset_demo_data(db: Session = Depends(get_db)):
    db.query(FlaggedIncident).delete()
    db.query(Blacklist).delete()
    db.query(BankCredit).delete()
    db.query(Order).delete()
    db.commit()
    init_db()
    return {"status": "ok", "message": "Dashboard reset to initial state"}


class BazaarShieldReportRequest(BaseModel):
    utr: Optional[str] = None
    vpa: Optional[str] = None
    reason: str = "Suspected fake UPI screenshot"
    pincode: str = "110001"


@app.post("/api/bazaar-shield/report")
def report_bazaar_shield(
    payload: BazaarShieldReportRequest,
    db: Session = Depends(get_db),
):
    utr = (payload.utr or "").strip() or None
    vpa = (payload.vpa or "").strip() or None
    pincode = (payload.pincode or "110001").strip() or "110001"
    reason = (payload.reason or "Suspected fake UPI screenshot").strip()

    if not utr and not vpa:
        raise HTTPException(status_code=400, detail="Provide either a UTR or VPA to report.")

    query = db.query(BazaarShieldAlert).filter(BazaarShieldAlert.pincode == pincode)
    if utr:
        query = query.filter(BazaarShieldAlert.utr == utr)
    else:
        query = query.filter(BazaarShieldAlert.vpa == vpa)

    existing = query.first()
    now = datetime.now(timezone.utc)
    if existing:
        existing.report_count += 1
        existing.reason = reason
        existing.updated_at = now
        alert = existing
    else:
        alert = BazaarShieldAlert(
            utr=utr,
            vpa=vpa,
            reason=reason,
            pincode=pincode,
            report_count=1,
            created_at=now,
            updated_at=now,
        )
        db.add(alert)

    db.commit()
    db.refresh(alert)
    return {
        "id": alert.id,
        "utr": alert.utr,
        "vpa": alert.vpa,
        "reason": alert.reason,
        "pincode": alert.pincode,
        "report_count": alert.report_count,
        "created_at": _iso(alert.created_at),
        "updated_at": _iso(alert.updated_at),
    }


@app.get("/api/bazaar-shield/alerts")
def get_bazaar_shield_alerts(
    pincode: str = "110001",
    db: Session = Depends(get_db),
):
    cutoff = datetime.now(timezone.utc) - timedelta(hours=24)
    pin = (pincode or "").strip()
    query = db.query(BazaarShieldAlert).filter(BazaarShieldAlert.updated_at >= cutoff)
    if pin:
        query = query.filter(BazaarShieldAlert.pincode == pin)
    alerts = query.order_by(BazaarShieldAlert.updated_at.desc()).limit(20).all()
    return [
        {
            "id": a.id,
            "utr": a.utr,
            "vpa": a.vpa,
            "reason": a.reason,
            "pincode": a.pincode,
            "report_count": a.report_count,
            "created_at": _iso(a.created_at),
            "updated_at": _iso(a.updated_at),
        }
        for a in alerts
    ]


class FraudClaimDraftRequest(BaseModel):
    order_id: str
    utr: Optional[str] = None
    amount: float = 0.0


@app.post("/api/fraud-claim/draft")
def draft_fraud_claim(payload: FraudClaimDraftRequest):
    now = datetime.now(timezone.utc)
    deadline = now + timedelta(minutes=60)
    utr_text = (payload.utr or "N/A").strip() or "N/A"
    amt_text = f"₹{payload.amount:,.2f}"

    email_subject = (
        f"URGENT: UPI Fraud Report – Order {payload.order_id} | UTR {utr_text} | {amt_text}"
    )
    complaint_body = (
        f"To: Cybercrime Helpline (1930) / Bank Nodal Officer\n\n"
        f"Subject: {email_subject}\n\n"
        f"I am reporting a suspected fake/fraudulent UPI payment attempt detected via Credora.\n\n"
        f"Order ID: {payload.order_id}\n"
        f"Claimed Amount: {amt_text}\n"
        f"Reported UTR: {utr_text}\n"
        f"Bank Ledger Log: ₹0 Credit Received (Unverified / Not Credited)\n"
        f"Incident Timestamp (UTC): {_iso(now)}\n"
        f"Golden Hour Deadline (UTC): {_iso(deadline)}\n\n"
        f"Kindly freeze/flag the suspect UTR and assist with further investigation.\n\n"
        f"Regards,\nCredora Merchant ({MERCHANT_NAME} / {MERCHANT_VPA})"
    )

    return {
        "order_id": payload.order_id,
        "utr": utr_text,
        "amount": payload.amount,
        "golden_hour_deadline": _iso(deadline),
        "email_subject": email_subject,
        "complaint_body": complaint_body,
    }


@app.post("/api/webhooks/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    raw_body = await request.body()
    webhook_secret = os.getenv("RAZORPAY_WEBHOOK_SECRET", "").strip()
    signature = request.headers.get("X-Razorpay-Signature", "")

    if webhook_secret:
        expected = hmac.new(
            webhook_secret.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(expected, signature):
            raise HTTPException(status_code=400, detail="Invalid Razorpay webhook signature")

    try:
        event = json.loads(raw_body.decode("utf-8"))
    except json.JSONDecodeError:
        raise HTTPException(status_code=400, detail="Invalid JSON payload")

    event_type = event.get("event", "")
    if event_type not in {"payment.captured", "order.paid", "qr_code.credited"}:
        return {"status": "ignored", "event": event_type}

    payment_entity = (
        event.get("payload", {}).get("payment", {}).get("entity", {}) or {}
    )
    payment_link_entity = (
        event.get("payload", {}).get("payment_link", {}).get("entity", {}) or {}
    )
    notes = payment_entity.get("notes") or payment_link_entity.get("notes") or {}
    order_id = notes.get("order_id") or payment_link_entity.get("reference_id")
    amount_paise = payment_entity.get("amount") or 0
    amount = round(float(amount_paise) / 100.0, 2)

    acquirer = payment_entity.get("acquirer_data") or {}
    utr = (
        acquirer.get("upi_transaction_id")
        or acquirer.get("rrn")
        or payment_entity.get("id")
        or f"RZP{random.randint(100000000, 999999999)}"
    )

    order = None
    if order_id:
        order = db.query(Order).filter(Order.order_id == order_id).first()
    if not order and amount > 0:
        order = (
            db.query(Order)
            .filter(Order.status == "WAITING", Order.amount == amount)
            .order_by(Order.created_at.desc())
            .first()
        )

    now = datetime.now(timezone.utc)

    existing_credit = db.query(BankCredit).filter(BankCredit.utr == utr).first()
    if not existing_credit:
        db.add(
            BankCredit(
                utr=utr,
                amount=amount if amount > 0 else (order.amount if order else 0.0),
                payer_vpa=payment_entity.get("vpa") or "",
                order_id=order.order_id if order else None,
                reconciled=bool(order),
                credit_timestamp=now,
            )
        )
    elif order:
        existing_credit.reconciled = True
        existing_credit.order_id = order.order_id

    if order:
        order.status = "PAID"
        order.utr = utr
        order.paid_at = now

    db.commit()
    return {
        "status": "ok",
        "event": event_type,
        "order_id": order.order_id if order else None,
        "utr": utr,
        "amount": amount,
    }
