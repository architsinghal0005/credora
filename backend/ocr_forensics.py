import io
import json
import re
from typing import Any, Dict, List, Optional

import cv2
import numpy as np
from PIL import Image
from sqlalchemy.orm import Session

from models import BankCredit, Blacklist, FlaggedIncident

try:
    import pytesseract
except ImportError:  # pragma: no cover
    pytesseract = None

UTR_PATTERN = re.compile(r"\b(\d{12})\b")
AMOUNT_PATTERN = re.compile(r"(?:₹|Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]{1,2})?)", re.IGNORECASE)
UPI_PATTERN = re.compile(r"\b([a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,})\b")
TIMESTAMP_PATTERN = re.compile(
    r"\b(\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}(?:,?\s+\d{1,2}:\d{2}(?:\s*[APap][Mm])?)?|\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?)\b"
)


def compute_ela_score(image_bytes: bytes, quality: int = 90) -> float:
    """
    Lightweight OpenCV Error Level Analysis (ELA).
    Re-encodes the image at a known JPEG quality and measures mean absolute
    pixel difference. Elevated ELA scores can indicate local tampering.
    """
    np_arr = np.frombuffer(image_bytes, np.uint8)
    original = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
    if original is None:
        return 0.0

    ok, encoded = cv2.imencode(".jpg", original, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        return 0.0

    recompressed = cv2.imdecode(encoded, cv2.IMREAD_COLOR)
    if recompressed is None:
        return 0.0

    diff = cv2.absdiff(original, recompressed)
    return round(float(np.mean(diff)), 2)


def extract_fields_from_text(text: str) -> Dict[str, Any]:
    utr_match = UTR_PATTERN.search(text)
    amount_match = AMOUNT_PATTERN.search(text)
    upi_matches = UPI_PATTERN.findall(text)
    ts_match = TIMESTAMP_PATTERN.search(text)

    extracted_amount: Optional[float] = None
    if amount_match:
        raw = amount_match.group(1).replace(",", "")
        try:
            extracted_amount = float(raw)
        except ValueError:
            extracted_amount = None

    payer_upi = None
    for vpa in upi_matches:
        if "credora" not in vpa.lower():
            payer_upi = vpa
            break

    return {
        "extracted_utr": utr_match.group(1) if utr_match else None,
        "extracted_amount": extracted_amount,
        "payer_upi": payer_upi,
        "extracted_timestamp": ts_match.group(1) if ts_match else None,
    }


def run_ocr(image_bytes: bytes) -> str:
    if pytesseract is None:
        return ""
    try:
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        return pytesseract.image_to_string(pil_img)
    except Exception:
        # Graceful fallback if Tesseract binary is not installed on host
        return ""


def analyze_screenshot(
    db: Session,
    image_bytes: bytes,
    filename: str = "screenshot.png",
) -> Dict[str, Any]:
    ocr_text = run_ocr(image_bytes)
    fields = extract_fields_from_text(ocr_text)
    ela_score = compute_ela_score(image_bytes)

    extracted_utr = fields["extracted_utr"]
    extracted_amount = fields["extracted_amount"]
    payer_upi = fields["payer_upi"]

    flags: List[str] = []
    ledger_match = False
    verdict = "SAFE"

    if ela_score > 12.0:
        flags.append(f"Elevated OpenCV ELA score ({ela_score}) suggests possible image manipulation")

    if payer_upi:
        blacklisted = db.query(Blacklist).filter(Blacklist.identifier == payer_upi).first()
        if blacklisted:
            flags.append(f"Payer UPI {payer_upi} is on the merchant blacklist")
            verdict = "FAKE"

    if not extracted_utr:
        flags.append("No valid 12-digit UTR detected in screenshot")
        verdict = "FAKE"
    else:
        credit = db.query(BankCredit).filter(BankCredit.utr == extracted_utr).first()
        if not credit:
            flags.append("UTR not found in bank credit ledger")
            verdict = "FAKE"
        else:
            ledger_match = True
            if extracted_amount is not None and abs(credit.amount - extracted_amount) > 0.01:
                flags.append(
                    f"Screenshot amount (₹{extracted_amount:,.0f}) differs from bank credit (₹{credit.amount:,.0f})"
                )
                verdict = "MISMATCHED"
            elif credit.reconciled:
                flags.append(f"UTR {extracted_utr} already redeemed against {credit.order_id or 'an earlier order'}")
                verdict = "REUSED"

    if verdict != "SAFE" or flags:
        db.add(
            FlaggedIncident(
                order_id=None,
                utr=extracted_utr,
                verdict=verdict,
                extracted_amount=extracted_amount,
                scammer_vpa=payer_upi,
                forensics_flags=json.dumps(flags),
                ela_score=ela_score,
            )
        )
        db.commit()

    return {
        "extracted_utr": extracted_utr or "UNREADABLE",
        "extracted_amount": extracted_amount if extracted_amount is not None else 0,
        "verdict": verdict,
        "forensics_flags": flags,
        "ledger_match": ledger_match,
        "payer_upi": payer_upi,
        "extracted_timestamp": fields["extracted_timestamp"],
        "ela_score": ela_score,
    }
