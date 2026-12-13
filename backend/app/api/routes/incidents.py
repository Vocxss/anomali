from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.database import get_db
from app.models.anomaly import Anomaly
from app.models.device import Device
from app.models.enums import IncidentSeverity, IncidentStatus, NotificationType
from app.models.incident import Incident, IncidentHistory
from app.models.notification import Notification
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.incident import (
    IncidentCreate,
    IncidentDetailResponse,
    IncidentHistoryResponse,
    IncidentListResponse,
    IncidentResponse,
    IncidentSummaryCounts,
    IncidentUpdate,
)

router = APIRouter(prefix="/incidents", tags=["Incidents"])


def generate_ticket_code(db: Session) -> str:
    max_id = db.scalar(select(func.max(Incident.id))) or 0
    return f"INC-{max_id + 1:03d}"


def build_incident_response(db: Session, incident: Incident) -> IncidentResponse:
    device = db.get(Device, incident.device_id)
    reporter = db.get(User, incident.reported_by) if incident.reported_by else None
    assignee = db.get(User, incident.assigned_to) if incident.assigned_to else None
    return IncidentResponse(
        id=incident.id,
        ticket_code=incident.ticket_code,
        device_id=incident.device_id,
        device_name=device.name if device else "Unknown",
        device_ip=device.ip_address if device else "-",
        anomaly_id=incident.anomaly_id,
        title=incident.title,
        description=incident.description,
        severity=incident.severity,
        status=incident.status,
        reported_by=incident.reported_by,
        reported_by_name=reporter.full_name if reporter else None,
        assigned_to=incident.assigned_to,
        assigned_to_name=assignee.full_name if assignee else None,
        resolution_notes=incident.resolution_notes,
        created_at=incident.created_at,
        updated_at=incident.updated_at,
        resolved_at=incident.resolved_at,
    )


@router.get("", response_model=IncidentListResponse)
def list_incidents(
    incident_status: IncidentStatus | None = Query(default=None, alias="status"),
    severity: IncidentSeverity | None = Query(default=None),
    device_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentListResponse:
    stmt = select(Incident)
    if incident_status:
        stmt = stmt.where(Incident.status == incident_status)
    if severity:
        stmt = stmt.where(Incident.severity == severity)
    if device_id:
        stmt = stmt.where(Incident.device_id == device_id)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Incident.ticket_code.ilike(pattern),
                Incident.title.ilike(pattern),
                Incident.description.ilike(pattern),
            )
        )

    incidents = list(db.scalars(stmt.order_by(Incident.created_at.desc())))
    all_incidents = list(db.scalars(select(Incident)))
    now = datetime.now(timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    counts = IncidentSummaryCounts(
        terbuka=sum(1 for item in all_incidents if item.status == IncidentStatus.TERBUKA),
        dalam_penanganan=sum(
            1 for item in all_incidents if item.status == IncidentStatus.DALAM_PENANGANAN
        ),
        selesai_bulan_ini=sum(
            1
            for item in all_incidents
            if item.status == IncidentStatus.SELESAI
            and item.resolved_at is not None
            and item.resolved_at.replace(tzinfo=timezone.utc) >= month_start
        ),
    )

    return IncidentListResponse(
        items=[build_incident_response(db, item) for item in incidents],
        counts=counts,
    )


@router.get("/{incident_id}", response_model=IncidentDetailResponse)
def get_incident(
    incident_id: int,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentDetailResponse:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tiket gangguan tidak ditemukan",
        )
    base = build_incident_response(db, incident)
    histories = list(
        db.scalars(
            select(IncidentHistory)
            .where(IncidentHistory.incident_id == incident_id)
            .order_by(IncidentHistory.changed_at.asc())
        )
    )
    history_responses: list[IncidentHistoryResponse] = []
    for item in histories:
        changer = db.get(User, item.changed_by) if item.changed_by else None
        history_responses.append(
            IncidentHistoryResponse(
                id=item.id,
                incident_id=item.incident_id,
                from_status=item.from_status,
                to_status=item.to_status,
                note=item.note,
                changed_by=item.changed_by,
                changed_by_name=changer.full_name if changer else None,
                changed_at=item.changed_at,
            )
        )
    return IncidentDetailResponse(**base.model_dump(), histories=history_responses)


@router.post("", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    device = db.get(Device, payload.device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat terdampak tidak ditemukan",
        )
    if payload.anomaly_id is not None:
        anomaly = db.get(Anomaly, payload.anomaly_id)
        if not anomaly:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Data anomali tidak ditemukan",
            )
        anomaly.is_converted_to_incident = True

    ticket_code = generate_ticket_code(db)
    incident = Incident(
        ticket_code=ticket_code,
        device_id=payload.device_id,
        anomaly_id=payload.anomaly_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status=IncidentStatus.TERBUKA,
        reported_by=current_user.id,
        assigned_to=payload.assigned_to,
    )
    db.add(incident)
    db.flush()

    db.add(
        IncidentHistory(
            incident_id=incident.id,
            from_status=None,
            to_status=IncidentStatus.TERBUKA,
            note="Tiket gangguan dibuat",
            changed_by=current_user.id,
        )
    )
    db.add(
        Notification(
            device_id=device.id,
            incident_id=incident.id,
            anomaly_id=payload.anomaly_id,
            notification_type=NotificationType.INCIDENT_CREATED,
            title=f"Tiket Gangguan Baru: {ticket_code}",
            message=f"{incident.title} pada {device.name} ({device.ip_address}).",
        )
    )
    db.commit()
    db.refresh(incident)
    return build_incident_response(db, incident)


@router.patch("/{incident_id}", response_model=IncidentResponse)
def update_incident(
    incident_id: int,
    payload: IncidentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tiket gangguan tidak ditemukan",
        )

    previous_status = incident.status
    update_data = payload.model_dump(exclude_unset=True)
    history_note = update_data.pop("history_note", None)

    for field, value in update_data.items():
        setattr(incident, field, value.strip() if isinstance(value, str) else value)

    if payload.status is not None and payload.status != previous_status:
        if payload.status == IncidentStatus.SELESAI:
            incident.resolved_at = datetime.now(timezone.utc)
        elif previous_status == IncidentStatus.SELESAI:
            incident.resolved_at = None

        db.add(
            IncidentHistory(
                incident_id=incident.id,
                from_status=previous_status,
                to_status=payload.status,
                note=history_note or payload.resolution_notes or f"Status diubah ke {payload.status.value}",
                changed_by=current_user.id,
            )
        )
    elif history_note:
        db.add(
            IncidentHistory(
                incident_id=incident.id,
                from_status=previous_status,
                to_status=incident.status,
                note=history_note,
                changed_by=current_user.id,
            )
        )

    db.commit()
    db.refresh(incident)
    return build_incident_response(db, incident)


@router.delete("/{incident_id}", response_model=MessageResponse)
def delete_incident(
    incident_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tiket gangguan tidak ditemukan",
        )
    code = incident.ticket_code
    db.delete(incident)
    db.commit()
    return MessageResponse(message=f"Tiket {code} berhasil dihapus")
