from datetime import datetime
import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.report import ReportPreviewResponse
from app.services.report_generator import (
    build_report_preview,
    render_report_csv,
    render_report_pdf,
)

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/preview", response_model=ReportPreviewResponse)
def preview_report(
    report_type: str = Query(default="FULL"),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    device_ids: list[int] | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReportPreviewResponse:
    return build_report_preview(
        db=db,
        report_type=report_type,
        start_date=start_date,
        end_date=end_date,
        device_ids=device_ids,
    )


@router.get("/export/csv")
def export_report_csv(
    report_type: str = Query(default="FULL"),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    device_ids: list[int] | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    report = build_report_preview(
        db=db,
        report_type=report_type,
        start_date=start_date,
        end_date=end_date,
        device_ids=device_ids,
    )
    csv_bytes = render_report_csv(report)
    filename = f"netguard_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/export/pdf")
def export_report_pdf(
    report_type: str = Query(default="FULL"),
    start_date: datetime | None = Query(default=None),
    end_date: datetime | None = Query(default=None),
    device_ids: list[int] | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    report = build_report_preview(
        db=db,
        report_type=report_type,
        start_date=start_date,
        end_date=end_date,
        device_ids=device_ids,
    )
    pdf_bytes = render_report_pdf(report)
    filename = f"netguard_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
