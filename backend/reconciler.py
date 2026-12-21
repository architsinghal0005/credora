import io
from datetime import datetime, timezone
from typing import Dict

import pandas as pd
from sqlalchemy.orm import Session

from models import BankCredit, Order


def reconcile_bank_csv(db: Session, csv_bytes: bytes) -> Dict[str, int]:
    """
    Parse an uploaded bank statement CSV with pandas and reconcile rows
    against orders and bank_credits into Matched / Pending / Unmatched / Duplicate buckets.
    """
    df = pd.read_csv(io.BytesIO(csv_bytes))
    df.columns = [str(c).strip().lower() for c in df.columns]

    utr_col = next((c for c in df.columns if "utr" in c or "ref" in c), None)
    amount_col = next((c for c in df.columns if "amount" in c or "credit" in c), None)

    total_rows = int(len(df))
    matched = 0
    pending = 0
    fraud_or_unmatched = 0
    duplicate = 0

    if utr_col is None or amount_col is None:
        return {
            "total_rows": total_rows,
            "matched": 0,
            "pending": 0,
            "fraud_or_unmatched": total_rows,
            "duplicate": 0,
        }

    for _, row in df.iterrows():
        utr = str(row[utr_col]).strip()
        try:
            amount = float(str(row[amount_col]).replace(",", "").strip())
        except (ValueError, TypeError):
            fraud_or_unmatched += 1
            continue

        if not utr or utr.lower() == "nan":
            fraud_or_unmatched += 1
            continue

        existing_credit = db.query(BankCredit).filter(BankCredit.utr == utr).first()
        if existing_credit and existing_credit.reconciled:
            duplicate += 1
            order = db.query(Order).filter(Order.utr == utr).first()
            if order:
                order.duplicate_credit = True
            continue

        order = db.query(Order).filter(Order.utr == utr).first()
        if not order:
            # Try matching an unpaid WAITING order with the exact amount
            order = (
                db.query(Order)
                .filter(Order.status == "WAITING", Order.amount == amount)
                .order_by(Order.created_at.asc())
                .first()
            )

        if order:
            if abs(order.amount - amount) <= 0.01:
                order.status = "PAID"
                order.utr = utr
                if order.paid_at is None:
                    order.paid_at = datetime.now(timezone.utc)
                matched += 1
            else:
                order.status = "FAKE_BLOCKED"
                fraud_or_unmatched += 1
        else:
            pending += 1

        if not existing_credit:
            db.add(
                BankCredit(
                    utr=utr,
                    amount=amount,
                    order_id=order.order_id if order else None,
                    reconciled=bool(order and order.status == "PAID"),
                )
            )

    db.commit()

    return {
        "total_rows": total_rows,
        "matched": matched,
        "pending": pending,
        "fraud_or_unmatched": fraud_or_unmatched,
        "duplicate": duplicate,
    }
