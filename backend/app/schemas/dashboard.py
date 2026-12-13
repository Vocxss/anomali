from datetime import datetime
from pydantic import BaseModel

from app.models.enums import DeviceStatus, DeviceType, IncidentSeverity, IncidentStatus
from app.schemas.analytics import SimulationDatasetResponse


class DashboardKpiSummary(BaseModel):
    total_devices: int
    aktif_devices: int
    peringatan_devices: int
    terputus_devices: int
    aggregate_bandwidth_mbps: float
    bandwidth_change_mbps: float
    bandwidth_change_pct: float
    anomalies_24h: int
    z_score_threshold: float
    open_incidents: int
    critical_incidents: int
    medium_incidents: int
    low_incidents: int


class ThroughputPoint(BaseModel):
    recorded_at: datetime
    total_mbps: float
    download_mbps: float
    upload_mbps: float
    is_anomaly: bool


class DeviceWatchlistItem(BaseModel):
    id: int
    name: str
    device_type: DeviceType
    ip_address: str
    location: str
    max_bandwidth_mbps: float
    current_bandwidth_mbps: float
    current_utilization_pct: float
    latency_ms: float
    packet_loss_pct: float
    status: DeviceStatus
    has_anomaly: bool
    peak_mbps: float
    sparkline: list[float]


class DashboardSummaryResponse(BaseModel):
    kpi: DashboardKpiSummary
    throughput_series: list[ThroughputPoint]
    critical_watchlist: list[DeviceWatchlistItem]
    secondary_devices: list[DeviceWatchlistItem]
    active_dataset: SimulationDatasetResponse | None
    uptime_pct: float
    unread_notifications: int
    clusters: list[str]


class GlobalSearchDevice(BaseModel):
    id: int
    name: str
    ip_address: str
    status: DeviceStatus


class GlobalSearchIncident(BaseModel):
    id: int
    ticket_code: str
    title: str
    severity: IncidentSeverity
    status: IncidentStatus


class GlobalSearchResponse(BaseModel):
    devices: list[GlobalSearchDevice]
    incidents: list[GlobalSearchIncident]
