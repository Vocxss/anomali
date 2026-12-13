from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import IncidentSeverity, IncidentStatus


class IncidentCreate(BaseModel):
    device_id: int
    anomaly_id: int | None = None
    title: str = Field(..., min_length=3, max_length=180)
    description: str = Field(..., min_length=5)
    severity: IncidentSeverity = IncidentSeverity.SEDANG
    assigned_to: int | None = None


class IncidentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=180)
    description: str | None = Field(default=None, min_length=5)
    severity: IncidentSeverity | None = None
    status: IncidentStatus | None = None
    assigned_to: int | None = None
    resolution_notes: str | None = None
    history_note: str | None = None


class IncidentHistoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    from_status: IncidentStatus | None
    to_status: IncidentStatus
    note: str | None
    changed_by: int | None
    changed_by_name: str | None = None
    changed_at: datetime


class IncidentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    ticket_code: str
    device_id: int
    device_name: str
    device_ip: str
    anomaly_id: int | None
    title: str
    description: str
    severity: IncidentSeverity
    status: IncidentStatus
    reported_by: int | None
    reported_by_name: str | None
    assigned_to: int | None
    assigned_to_name: str | None
    resolution_notes: str | None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None


class IncidentDetailResponse(IncidentResponse):
    histories: list[IncidentHistoryResponse]


class IncidentSummaryCounts(BaseModel):
    terbuka: int
    dalam_penanganan: int
    selesai_bulan_ini: int


class IncidentListResponse(BaseModel):
    items: list[IncidentResponse]
    counts: IncidentSummaryCounts
