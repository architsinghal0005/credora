import io
from datetime import datetime, timezone
from typing import Any, Dict, List

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas


def build_evidence_pdf(
    title: str,
    summary_fields: Dict[str, Any],
    flags: List[str],
) -> bytes:
    """
    Generate a downloadable Credora evidence PDF bundle using ReportLab.
    """
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4

    y = height - 56
    c.setFont("Helvetica-Bold", 16)
    c.drawString(48, y, f"Credora — {title}")

    y -= 20
    c.setFont("Helvetica", 9)
    c.drawString(48, y, f"Generated: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M:%S UTC')}")

    y -= 28
    c.setFont("Helvetica-Bold", 11)
    c.drawString(48, y, "Transaction & Forensic Summary")
    y -= 16

    c.setFont("Helvetica", 10)
    for key, value in summary_fields.items():
        if y < 72:
            c.showPage()
            y = height - 56
            c.setFont("Helvetica", 10)
        c.drawString(56, y, f"{key}: {value}")
        y -= 16

    if flags:
        y -= 10
        c.setFont("Helvetica-Bold", 11)
        c.drawString(48, y, "Forensic Flags")
        y -= 16
        c.setFont("Helvetica", 10)
        for flag in flags:
            if y < 72:
                c.showPage()
                y = height - 56
                c.setFont("Helvetica", 10)
            c.drawString(56, y, f"• {flag}")
            y -= 15

    c.save()
    buffer.seek(0)
    return buffer.read()
