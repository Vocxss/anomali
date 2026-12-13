from collections import defaultdict
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.anomaly import Anomaly
from app.models.device import Device
from app.models.enums import DeviceStatus, IncidentSeverity, IncidentStatus
from app.models.incident import Incident
from app.models.notification import Notification
from app.models.simulation import SimulationDataset, TrafficMetric
from app.models.user import User
from app.schemas.analytics import SimulationDatasetResponse
from app.schemas.dashboard import (
    DashboardKpiSummary,
    DashboardSummaryResponse,
    DeviceWatchlistItem,
    GlobalSearchDevice,
    GlobalSearchIncident,
    GlobalSearchResponse,
    ThroughputPoint,
)
from app.services.anomaly_detector import get_active_settings

router = APIRouter(tags=["Dashboard & Search"])


@router.get("/dashboard/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    cluster_name: str | None = Query(default=None),
    time_range: str = Query(default="24H", alias="range"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    setting = get_active_settings(db)
    all_devices = list(db.scalars(select(Device).order_by(Device.current_utilization_pct.desc(), Device.id.asc())))
    clusters = sorted({d.cluster_name for d in all_devices}) or ["Lab-Net-UNHAS", "Core-Campus-Sim"]

    devices = (
        [d for d in all_devices if d.cluster_name == cluster_name]
        if cluster_name
        else all_devices
    )
    device_ids = {d.id for d in devices}

    aktif_count = sum(1 for d in devices if d.status == DeviceStatus.AKTIF)
    peringatan_count = sum(1 for d in devices if d.status == DeviceStatus.PERINGATAN)
    terputus_count = sum(1 for d in devices if d.status == DeviceStatus.TERPUTUS)
    total_devices = len(devices)
    uptime_pct = round(((total_devices - terputus_count) / total_devices) * 100.0, 1) if total_devices else 100.0

    active_dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))

    throughput_series: list[ThroughputPoint] = []
    metrics_by_device: dict[int, list[TrafficMetric]] = defaultdict(list)

    if active_dataset and device_ids:
        raw_metrics = list(
            db.scalars(
                select(TrafficMetric)
                .where(
                    TrafficMetric.dataset_id == active_dataset.id,
                    TrafficMetric.device_id.in_(device_ids),
                )
                .order_by(TrafficMetric.recorded_at.asc())
            )
        )
        if raw_metrics:
            latest_ts = raw_metrics[-1].recorded_at
            delta_map = {
                "1H": timedelta(hours=1),
                "24H": timedelta(hours=24),
                "7D": timedelta(days=7),
            }
            range_key = time_range.upper()
            if range_key in delta_map:
                cutoff = latest_ts - delta_map[range_key]
                filtered_metrics = [m for m in raw_metrics if m.recorded_at >= cutoff]
            else:
                filtered_metrics = raw_metrics

            grouped: dict[datetime, dict[str, float | bool]] = {}
            for metric in filtered_metrics:
                metrics_by_device[metric.device_id].append(metric)
                bucket = grouped.setdefault(
                    metric.recorded_at,
                    {"download": 0.0, "upload": 0.0, "is_anomaly": False},
                )
                bucket["download"] = float(bucket["download"]) + metric.download_mbps
                bucket["upload"] = float(bucket["upload"]) + metric.upload_mbps
                bucket["is_anomaly"] = bool(bucket["is_anomaly"]) or metric.is_anomaly

            for ts in sorted(grouped.keys()):
                entry = grouped[ts]
                dl = round(float(entry["download"]), 2)
                ul = round(float(entry["upload"]), 2)
                throughput_series.append(
                    ThroughputPoint(
                        recorded_at=ts,
                        download_mbps=dl,
                        upload_mbps=ul,
                        total_mbps=round(dl + ul, 2),
                        is_anomaly=bool(entry["is_anomaly"]),
                    )
                )

    aggregate_bw = round(sum(d.current_bandwidth_mbps for d in devices), 2)
    if len(throughput_series) >= 2:
        avg_bw = sum(p.total_mbps for p in throughput_series) / len(throughput_series)
        latest_bw = throughput_series[-1].total_mbps
        if aggregate_bw == 0.0:
            aggregate_bw = latest_bw
        bw_change_mbps = round(latest_bw - avg_bw, 2)
        bw_change_pct = round((bw_change_mbps / avg_bw) * 100.0, 2) if avg_bw > 0 else 0.0
    else:
        bw_change_mbps = 0.0
        bw_change_pct = 0.0

    anomalies_count = 0
    if active_dataset and device_ids:
        anomalies_count = len(
            list(
                db.scalars(
                    select(Anomaly).where(
                        Anomaly.dataset_id == active_dataset.id,
                        Anomaly.device_id.in_(device_ids),
                    )
                )
            )
        )

    open_incidents = list(
        db.scalars(
            select(Incident).where(
                Incident.status != IncidentStatus.SELESAI,
                Incident.device_id.in_(device_ids) if device_ids else True,
            )
        )
    )

    watchlist_items: list[DeviceWatchlistItem] = []
    for dev in devices:
        dev_metrics = metrics_by_device.get(dev.id, [])
        tail = dev_metrics[-12:]
        sparkline = [round(m.download_mbps + m.upload_mbps, 2) for m in tail]
        if not sparkline:
            sparkline = [round(dev.current_bandwidth_mbps, 2)]
        peak_mbps = max(sparkline) if sparkline else 0.0
        has_anomaly = any(m.is_anomaly for m in dev_metrics)
        watchlist_items.append(
            DeviceWatchlistItem(
                id=dev.id,
                name=dev.name,
                device_type=dev.device_type,
                ip_address=dev.ip_address,
                location=dev.location,
                max_bandwidth_mbps=dev.max_bandwidth_mbps,
                current_bandwidth_mbps=dev.current_bandwidth_mbps,
                current_utilization_pct=dev.current_utilization_pct,
                latency_ms=dev.latency_ms,
                packet_loss_pct=dev.packet_loss_pct,
                status=dev.status,
                has_anomaly=has_anomaly,
                peak_mbps=peak_mbps,
                sparkline=sparkline,
            )
        )

    unread_notifications = len(
        list(
            db.scalars(
                select(Notification).where(
                    or_(Notification.user_id.is_(None), Notification.user_id == current_user.id),
                    Notification.is_read.is_(False),
                )
            )
        )
    )

    kpi = DashboardKpiSummary(
        total_devices=total_devices,
        aktif_devices=aktif_count,
        peringatan_devices=peringatan_count,
        terputus_devices=terputus_count,
        aggregate_bandwidth_mbps=aggregate_bw,
        bandwidth_change_mbps=bw_change_mbps,
        bandwidth_change_pct=bw_change_pct,
        anomalies_24h=anomalies_count,
        z_score_threshold=setting.z_score_threshold,
        open_incidents=len(open_incidents),
        critical_incidents=sum(1 for i in open_incidents if i.severity == IncidentSeverity.KRITIS),
        medium_incidents=sum(1 for i in open_incidents if i.severity == IncidentSeverity.SEDANG),
        low_incidents=sum(1 for i in open_incidents if i.severity == IncidentSeverity.RENDAH),
    )

    return DashboardSummaryResponse(
        kpi=kpi,
        throughput_series=throughput_series,
        critical_watchlist=watchlist_items[:3],
        secondary_devices=watchlist_items[3:7],
        active_dataset=(
            SimulationDatasetResponse.model_validate(active_dataset) if active_dataset else None
        ),
        uptime_pct=uptime_pct,
        unread_notifications=unread_notifications,
        clusters=clusters,
    )


@router.get("/search", response_model=GlobalSearchResponse)
def global_search(
    q: str = Query(..., min_length=1),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GlobalSearchResponse:
    pattern = f"%{q.strip()}%"
    devices = list(
        db.scalars(
            select(Device)
            .where(or_(Device.name.ilike(pattern), Device.ip_address.ilike(pattern)))
            .limit(8)
        )
    )
    incidents = list(
        db.scalars(
            select(Incident)
            .where(or_(Incident.ticket_code.ilike(pattern), Incident.title.ilike(pattern)))
            .limit(8)
        )
    )
    return GlobalSearchResponse(
        devices=[
            GlobalSearchDevice(
                id=d.id,
                name=d.name,
                ip_address=d.ip_address,
                status=d.status,
            )
            for d in devices
        ],
        incidents=[
            GlobalSearchIncident(
                id=i.id,
                ticket_code=i.ticket_code,
                title=i.title,
                severity=i.severity,
                status=i.status,
            )
            for i in incidents
        ],
    )
