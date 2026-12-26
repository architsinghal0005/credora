import os
from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    Integer,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = "sqlite:///./credora.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

MERCHANT_VPA = os.getenv("MERCHANT_VPA", "neil.ahuja@ptaxis")
MERCHANT_NAME = os.getenv("MERCHANT_NAME", "CredoraMart")


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String(32), unique=True, index=True, nullable=False)
    amount = Column(Float, nullable=False)
    customer_note = Column(String(255), nullable=True)
    upi_qr_string = Column(Text, nullable=False)
    status = Column(String(32), default="WAITING", nullable=False)  # WAITING | PAID | FAKE_BLOCKED
    utr = Column(String(64), nullable=True, index=True)
    duplicate_credit = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    paid_at = Column(DateTime, nullable=True)


class BankCredit(Base):
    __tablename__ = "bank_credits"

    id = Column(Integer, primary_key=True, index=True)
    utr = Column(String(64), unique=True, index=True, nullable=False)
    amount = Column(Float, nullable=False)
    payer_vpa = Column(String(128), nullable=True)
    order_id = Column(String(32), nullable=True, index=True)
    credit_timestamp = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    reconciled = Column(Boolean, default=False, nullable=False)


class FlaggedIncident(Base):
    __tablename__ = "flagged_incidents"

    id = Column(Integer, primary_key=True, index=True)
    order_id = Column(String(32), index=True, nullable=True)
    utr = Column(String(64), index=True, nullable=True)
    verdict = Column(String(32), nullable=False)  # FAKE | REUSED | MISMATCHED | SAFE
    extracted_amount = Column(Float, nullable=True)
    scammer_vpa = Column(String(128), nullable=True)
    forensics_flags = Column(Text, nullable=True)  # JSON-encoded list of strings
    ela_score = Column(Float, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class Blacklist(Base):
    __tablename__ = "blacklist"

    id = Column(Integer, primary_key=True, index=True)
    identifier = Column(String(128), unique=True, index=True, nullable=False)  # VPA or UTR
    reason = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


class BazaarShieldAlert(Base):
    __tablename__ = "bazaar_shield_alerts"

    id = Column(Integer, primary_key=True, index=True)
    utr = Column(String(64), index=True, nullable=True)
    vpa = Column(String(128), index=True, nullable=True)
    reason = Column(String(255), nullable=False, default="Suspected fake UPI screenshot")
    pincode = Column(String(16), index=True, nullable=False, default="110001")
    report_count = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)


def init_db() -> None:
    Base.metadata.create_all(bind=engine)
    seed_initial_data()


def seed_initial_data() -> None:
    db = SessionLocal()
    try:
        if db.query(Order).count() > 0:
            return

        initial_rows = [
            ("ORD-8821", 450, "435612987654", "PAID", False, "2026-12-21T10:15:42Z"),
            ("ORD-8822", 1280, "435619042817", "PAID", True, "2026-12-21T10:22:18Z"),
            ("ORD-8823", 2450, "435624881039", "FAKE_BLOCKED", False, "2026-12-21T10:31:05Z"),
            ("ORD-8824", 185, "435630119482", "PAID", False, "2026-12-21T10:44:51Z"),
            ("ORD-8825", 3200, "435637552910", "WAITING", False, "2026-12-21T10:53:29Z"),
            ("ORD-8826", 640, "435641783204", "PAID", True, "2026-12-21T11:04:12Z"),
            ("ORD-8827", 79, "435648920311", "PAID", False, "2026-12-21T11:12:47Z"),
            ("ORD-8828", 5499, "435652108746", "FAKE_BLOCKED", False, "2026-12-21T11:25:33Z"),
            ("ORD-8829", 920, "435659440128", "PAID", False, "2026-12-21T11:41:09Z"),
            ("ORD-8830", 1650, "435663817295", "WAITING", False, "2026-12-21T11:58:24Z"),
        ]

        for order_id, amount, utr, status, dup, ts_str in initial_rows:
            ts = datetime.fromisoformat(ts_str.replace("Z", "+00:00"))
            qr = f"upi://pay?pa={MERCHANT_VPA}&pn={MERCHANT_NAME}&am={amount}&tr={order_id}"
            order = Order(
                order_id=order_id,
                amount=amount,
                upi_qr_string=qr,
                status=status,
                utr=utr,
                duplicate_credit=dup,
                created_at=ts,
                paid_at=ts if status == "PAID" else None,
            )
            db.add(order)

            if status == "PAID":
                db.add(
                    BankCredit(
                        utr=utr,
                        amount=amount,
                        payer_vpa="customer@okicici",
                        order_id=order_id,
                        credit_timestamp=ts,
                        reconciled=True,
                    )
                )

        db.commit()
    finally:
        db.close()
