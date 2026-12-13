from datetime import datetime, timedelta, timezone
import io

import numpy as np
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.config import settings
from app.core.database import get_db
from app.models.anomaly import Anomaly
from app.models.device import Device
from app.models.enums import (
    AnomalyType,
    DeviceStatus,
    IncidentSeverity,
    IncidentStatus,
    NotificationType,
)
from app.models.incident import Incident, IncidentHistory
from app.models.notification import Notification
from app.models.simulation import SimulationDataset, TrafficMetric
from app.models.user import User
from app.schemas.analytics import (
    AnomalyResponse,
    BandwidthPointResponse,
    BandwidthSeriesResponse,
    DetectAnomaliesRequest,
    DetectAnomaliesResponse,
    SimulationDatasetResponse,
    UploadSimulationResponse,
)
from app.schemas.auth import MessageResponse
from app.schemas.incident import IncidentResponse
from app.api.routes.incidents import build_incident_response, generate_ticket_code
from app.services.anomaly_detector import (
    get_active_settings,
    process_csv_simulation,
    run_anomaly_detection,
)

router = APIRouter(prefix="/analytics", tags=["Analytics & Simulation"])


@router.get("/template")
def download_csv_template(_: User = Depends(get_current_user)) -> StreamingResponse:
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    rows = [
        "timestamp,device_ip,download_mbps,upload_mbps,latency_ms,packet_loss_pct",
    ]
    sample_points = [
        ("10.10.1.1", 180.5, 65.2, 11.4, 0.1),
        ("10.10.1.1", 195.0, 72.1, 12.0, 0.1),
        ("10.10.1.1", 210.4, 78.3, 13.5, 0.2),
        ("10.10.1.1", 680.8, 220.4, 48.2, 1.8),
        ("10.10.2.14", 120.2, 42.5, 9.1, 0.0),
        ("10.10.2.14", 132.7, 45.8, 9.4, 0.0),
        ("10.10.5.10", 140.0, 52.0, 22.0, 0.4),
        ("10.10.5.10", 155.3, 58.1, 84.5, 6.2),
    ]
    for idx, (ip, dl, ul, lat, loss) in enumerate(sample_points):
        ts = (now - timedelta(hours=len(sample_points) - idx)).isoformat()
        rows.append(f"{ts},{ip},{dl},{ul},{lat},{loss}")

    csv_buffer = io.BytesIO("\n".join(rows).encode("utf-8"))
    return StreamingResponse(
        csv_buffer,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=template_simulasi_netguard.csv"},
    )


@router.get("/datasets", response_model=list[SimulationDatasetResponse])
def list_datasets(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SimulationDatasetResponse]:
    datasets = list(db.scalars(select(SimulationDataset).order_by(SimulationDataset.uploaded_at.desc())))
    return [SimulationDatasetResponse.model_validate(item) for item in datasets]


@router.post("/upload", response_model=UploadSimulationResponse, status_code=status.HTTP_201_CREATED)
async def upload_simulation_csv(
    file: UploadFile = File(...),
    cluster_name: str = Form(default="Lab-Net-UNHAS"),
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UploadSimulationResponse:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berkas harus berformat .csv",
        )
    raw_bytes = await file.read()
    max_bytes = settings.upload_max_size_mb * 1024 * 1024
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Ukuran berkas melebihi batas maksimal {settings.upload_max_size_mb} MB",
        )

    dataset, rows_processed, anomalies_detected, unknown_ips = process_csv_simulation(
        db=db,
        filename=file.filename,
        raw_bytes=raw_bytes,
        uploaded_by=admin_user.id,
        cluster_name=cluster_name,
    )
    return UploadSimulationResponse(
        dataset=SimulationDatasetResponse.model_validate(dataset),
        rows_processed=rows_processed,
        anomalies_detected=anomalies_detected,
        skipped_unknown_ips=unknown_ips,
        message=f"Dataset {dataset.filename} berhasil diproses ({rows_processed} baris, {anomalies_detected} anomali).",
    )


@router.post("/datasets/{dataset_id}/activate", response_model=SimulationDatasetResponse)
def activate_dataset(
    dataset_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SimulationDatasetResponse:
    dataset = db.get(SimulationDataset, dataset_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset simulasi tidak ditemukan",
        )
    db.execute(update(SimulationDataset).values(is_active=False))
    dataset.is_active = True
    setting = get_active_settings(db)
    run_anomaly_detection(
        db=db,
        dataset_id=dataset.id,
        z_score_threshold=setting.z_score_threshold,
        utilization_warning_pct=setting.utilization_warning_pct,
        packet_loss_critical_pct=setting.packet_loss_critical_pct,
        emit_notifications=False,
    )
    db.commit()
    db.refresh(dataset)
    return SimulationDatasetResponse.model_validate(dataset)


@router.delete("/datasets/{dataset_id}", response_model=MessageResponse)
def delete_dataset(
    dataset_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    dataset = db.get(SimulationDataset, dataset_id)
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset simulasi tidak ditemukan",
        )
    filename = dataset.filename
    was_active = dataset.is_active
    db.delete(dataset)
    db.flush()

    if was_active:
        latest = db.scalar(select(SimulationDataset).order_by(SimulationDataset.uploaded_at.desc()))
        if latest:
            latest.is_active = True

    db.commit()
    return MessageResponse(message=f"Dataset {filename} berhasil dihapus")


@router.post("/reset", response_model=MessageResponse)
def reset_active_simulation(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    active_dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))
    if active_dataset:
        db.delete(active_dataset)
    db.execute(
        update(Device).values(
            current_bandwidth_mbps=0.0,
            current_utilization_pct=0.0,
            latency_ms=0.0,
            packet_loss_pct=0.0,
            status=DeviceStatus.AKTIF,
        )
    )
    db.commit()
    return MessageResponse(message="Data simulasi aktif berhasil direset")


@router.post("/detect", response_model=DetectAnomaliesResponse)
def rerun_detection(
    payload: DetectAnomaliesRequest,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DetectAnomaliesResponse:
    active_dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))
    if not active_dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Belum ada dataset simulasi aktif untuk dijalankan deteksi",
        )

    setting = get_active_settings(db)
    if payload.save_threshold:
        setting.z_score_threshold = payload.z_score_threshold
        setting.updated_by = admin_user.id

    metrics_evaluated, anomalies_detected = run_anomaly_detection(
        db=db,
        dataset_id=active_dataset.id,
        z_score_threshold=payload.z_score_threshold,
        utilization_warning_pct=setting.utilization_warning_pct,
        packet_loss_critical_pct=setting.packet_loss_critical_pct,
        device_id=payload.device_id,
        emit_notifications=True,
    )
    db.commit()
    return DetectAnomaliesResponse(
        dataset_id=active_dataset.id,
        z_score_threshold=payload.z_score_threshold,
        metrics_evaluated=metrics_evaluated,
        anomalies_detected=anomalies_detected,
        message=f"Deteksi selesai: {anomalies_detected} anomali ditemukan dari {metrics_evaluated} titik data.",
    )


@router.get("/bandwidth", response_model=BandwidthSeriesResponse)
def get_bandwidth_series(
    device_id: int | None = Query(default=None),
    dataset_id: int | None = Query(default=None),
    time_range: str = Query(default="ALL", alias="range"),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> BandwidthSeriesResponse:
    setting = get_active_settings(db)
    if dataset_id is not None:
        dataset = db.get(SimulationDataset, dataset_id)
    else:
        dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))

    if not dataset:
        return BandwidthSeriesResponse(
            dataset=None,
            normal_threshold_mbps=0.0,
            mean_mbps=0.0,
            std_mbps=0.0,
            z_score_threshold=setting.z_score_threshold,
            points=[],
        )

    stmt = select(TrafficMetric).where(TrafficMetric.dataset_id == dataset.id)
    if device_id is not None:
        stmt = stmt.where(TrafficMetric.device_id == device_id)

    all_metrics = list(db.scalars(stmt.order_by(TrafficMetric.recorded_at.asc())))
    if not all_metrics:
        return BandwidthSeriesResponse(
            dataset=SimulationDatasetResponse.model_validate(dataset),
            normal_threshold_mbps=0.0,
            mean_mbps=0.0,
            std_mbps=0.0,
            z_score_threshold=setting.z_score_threshold,
            points=[],
        )

    range_key = time_range.upper()
    latest_ts = all_metrics[-1].recorded_at
    delta_map = {
        "1H": timedelta(hours=1),
        "24H": timedelta(hours=24),
        "7D": timedelta(days=7),
        "30D": timedelta(days=30),
    }
    if range_key in delta_map:
        cutoff = latest_ts - delta_map[range_key]
        filtered = [m for m in all_metrics if m.recorded_at >= cutoff]
    else:
        filtered = all_metrics

    devices = {d.id: d for d in db.scalars(select(Device))}
    totals = np.array([m.download_mbps + m.upload_mbps for m in filtered], dtype=float)
    mean_mbps = float(np.mean(totals)) if len(totals) else 0.0
    std_mbps = float(np.std(totals)) if len(totals) else 0.0
    threshold_mbps = mean_mbps + setting.z_score_threshold * std_mbps

    points: list[BandwidthPointResponse] = []
    for metric in filtered:
        dev = devices.get(metric.device_id)
        points.append(
            BandwidthPointResponse(
                id=metric.id,
                device_id=metric.device_id,
                device_name=dev.name if dev else "Unknown",
                device_ip=dev.ip_address if dev else "-",
                recorded_at=metric.recorded_at,
                download_mbps=metric.download_mbps,
                upload_mbps=metric.upload_mbps,
                total_mbps=round(metric.download_mbps + metric.upload_mbps, 2),
                latency_ms=metric.latency_ms,
                packet_loss_pct=metric.packet_loss_pct,
                utilization_pct=metric.utilization_pct,
                z_score=metric.z_score,
                is_anomaly=metric.is_anomaly,
            )
        )

    return BandwidthSeriesResponse(
        dataset=SimulationDatasetResponse.model_validate(dataset),
        normal_threshold_mbps=round(threshold_mbps, 2),
        mean_mbps=round(mean_mbps, 2),
        std_mbps=round(std_mbps, 2),
        z_score_threshold=setting.z_score_threshold,
        points=points,
    )


@router.get("/anomalies", response_model=list[AnomalyResponse])
def list_anomalies(
    device_id: int | None = Query(default=None),
    dataset_id: int | None = Query(default=None),
    anomaly_type: AnomalyType | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AnomalyResponse]:
    if dataset_id is None:
        active_dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))
        dataset_id = active_dataset.id if active_dataset else None

    if dataset_id is None:
        return []

    stmt = select(Anomaly).where(Anomaly.dataset_id == dataset_id)
    if device_id is not None:
        stmt = stmt.where(Anomaly.device_id == device_id)
    if anomaly_type is not None:
        stmt = stmt.where(Anomaly.anomaly_type == anomaly_type)

    anomalies = list(db.scalars(stmt.order_by(Anomaly.detected_at.desc())))
    devices = {d.id: d for d in db.scalars(select(Device))}

    return [
        AnomalyResponse(
            id=item.id,
            code=item.code,
            dataset_id=item.dataset_id,
            device_id=item.device_id,
            device_name=devices[item.device_id].name if item.device_id in devices else "Unknown",
            device_ip=devices[item.device_id].ip_address if item.device_id in devices else "-",
            traffic_metric_id=item.traffic_metric_id,
            anomaly_type=item.anomaly_type,
            observed_value=item.observed_value,
            threshold_value=item.threshold_value,
            z_score=item.z_score,
            detected_at=item.detected_at,
            is_converted_to_incident=item.is_converted_to_incident,
        )
        for item in anomalies
    ]


@router.post("/anomalies/{anomaly_id}/create-incident", response_model=IncidentResponse, status_code=status.HTTP_201_CREATED)
def convert_anomaly_to_incident(
    anomaly_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentResponse:
    anomaly = db.get(Anomaly, anomaly_id)
    if not anomaly:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Data anomali tidak ditemukan",
        )
    device = db.get(Device, anomaly.device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat terkait anomali tidak ditemukan",
        )

    severity = IncidentSeverity.KRITIS if anomaly.z_score >= 3.0 else IncidentSeverity.SEDANG
    ticket_code = generate_ticket_code(db)
    incident = Incident(
        ticket_code=ticket_code,
        device_id=device.id,
        anomaly_id=anomaly.id,
        title=f"Anomali {anomaly.anomaly_type.value} pada {device.name}",
        description=(
            f"Tiket dibuat otomatis dari temuan {anomaly.code}. "
            f"Nilai teramati: {anomaly.observed_value} (ambang batas: {anomaly.threshold_value}, "
            f"Z-Score: {anomaly.z_score:.2f})."
        ),
        severity=severity,
        status=IncidentStatus.TERBUKA,
        reported_by=current_user.id,
    )
    anomaly.is_converted_to_incident = True
    db.add(incident)
    db.flush()

    db.add(
        IncidentHistory(
            incident_id=incident.id,
            from_status=None,
            to_status=IncidentStatus.TERBUKA,
            note=f"Dikonversi dari anomali {anomaly.code}",
            changed_by=current_user.id,
        )
    )
    db.add(
        Notification(
            device_id=device.id,
            anomaly_id=anomaly.id,
            incident_id=incident.id,
            notification_type=NotificationType.INCIDENT_CREATED,
            title=f"Tiket Gangguan dari Anomali: {ticket_code}",
            message=f"Anomali {anomaly.code} pada {device.name} dikonversi menjadi tiket {ticket_code}.",
        )
    )
    db.commit()
    db.refresh(incident)
    return build_incident_response(db, incident)
