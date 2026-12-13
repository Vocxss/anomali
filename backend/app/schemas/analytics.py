from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import AnomalyType


class SimulationDatasetResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    filename: str
    cluster_name: str
    row_count: int
    file_size_bytes: int
    is_active: bool
    uploaded_by: int | None
    uploaded_at: datetime


class UploadSimulationResponse(BaseModel):
    dataset: SimulationDatasetResponse
    rows_processed: int
    anomalies_detected: int
    skipped_unknown_ips: list[str]
    message: str


class DetectAnomaliesRequest(BaseModel):
    z_score_threshold: float = Field(..., ge=1.0, le=5.0)
    device_id: int | None = None
    save_threshold: bool = False


class DetectAnomaliesResponse(BaseModel):
    dataset_id: int
    z_score_threshold: float
    metrics_evaluated: int
    anomalies_detected: int
    message: str


class BandwidthPointResponse(BaseModel):
    id: int
    device_id: int
    device_name: str
    device_ip: str
    recorded_at: datetime
    download_mbps: float
    upload_mbps: float
    total_mbps: float
    latency_ms: float
    packet_loss_pct: float
    utilization_pct: float
    z_score: float | None
    is_anomaly: bool


class BandwidthSeriesResponse(BaseModel):
    dataset: SimulationDatasetResponse | None
    normal_threshold_mbps: float
    mean_mbps: float
    std_mbps: float
    z_score_threshold: float
    points: list[BandwidthPointResponse]


class AnomalyResponse(BaseModel):
    id: int
    code: str
    dataset_id: int
    device_id: int
    device_name: str
    device_ip: str
    traffic_metric_id: int | None
    anomaly_type: AnomalyType
    observed_value: float
    threshold_value: float
    z_score: float
    detected_at: datetime
    is_converted_to_incident: bool
