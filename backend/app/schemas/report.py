from datetime import datetime
from pydantic import BaseModel

from app.models.enums import DeviceStatus, DeviceType


class ReportSummaryStats(BaseModel):
    avg_download_mbps: float
    avg_upload_mbps: float
    peak_utilization_pct: float
    total_anomalies: int
    total_incidents: int
    resolved_incidents: int
    mttr_hours: float


class DevicePerformanceRow(BaseModel):
    device_id: int
    device_name: str
    device_type: DeviceType
    ip_address: str
    location: str
    status: DeviceStatus
    avg_download_mbps: float
    avg_upload_mbps: float
    avg_total_mbps: float
    peak_utilization_pct: float
    avg_latency_ms: float
    avg_packet_loss_pct: float
    anomaly_count: int
    incident_count: int


class ReportPreviewResponse(BaseModel):
    generated_at: datetime
    report_type: str
    start_date: datetime | None
    end_date: datetime | None
    stats: ReportSummaryStats
    device_rows: list[DevicePerformanceRow]
