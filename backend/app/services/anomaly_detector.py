from datetime import datetime, timezone
import io

import numpy as np
import pandas as pd
from fastapi import HTTPException, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session

from app.models.anomaly import Anomaly
from app.models.device import Device
from app.models.enums import AnomalyType, DeviceStatus, NotificationType
from app.models.notification import Notification
from app.models.setting import SystemSetting
from app.models.simulation import SimulationDataset, TrafficMetric


REQUIRED_CSV_COLUMNS = {"timestamp", "device_ip", "download_mbps", "upload_mbps"}


def get_active_settings(db: Session) -> SystemSetting:
    setting = db.scalar(select(SystemSetting).order_by(SystemSetting.id.asc()))
    if setting is None:
        setting = SystemSetting(
            z_score_threshold=2.5,
            utilization_warning_pct=85.0,
            packet_loss_critical_pct=5.0,
        )
        db.add(setting)
        db.flush()
    return setting


def next_anomaly_number(db: Session) -> int:
    max_id = db.scalar(select(func.max(Anomaly.id))) or 0
    return max_id + 1


def process_csv_simulation(
    db: Session,
    filename: str,
    raw_bytes: bytes,
    uploaded_by: int | None,
    cluster_name: str = "Lab-Net-UNHAS",
) -> tuple[SimulationDataset, int, int, list[str]]:
    try:
        df = pd.read_csv(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Berkas CSV tidak dapat dibaca: {exc}",
        )

    df.columns = [str(col).strip().lower() for col in df.columns]
    missing = sorted(REQUIRED_CSV_COLUMNS - set(df.columns))
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Kolom wajib CSV tidak ditemukan: {', '.join(missing)}",
        )

    if df.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Berkas CSV kosong dan tidak memiliki baris data",
        )

    if "latency_ms" not in df.columns:
        df["latency_ms"] = 0.0
    if "packet_loss_pct" not in df.columns:
        df["packet_loss_pct"] = 0.0

    df["timestamp"] = pd.to_datetime(df["timestamp"], utc=True, errors="coerce")
    for numeric_col in ("download_mbps", "upload_mbps", "latency_ms", "packet_loss_pct"):
        df[numeric_col] = pd.to_numeric(df[numeric_col], errors="coerce")

    if df["timestamp"].isna().any():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Terdapat format timestamp yang tidak valid pada CSV",
        )
    if df[["download_mbps", "upload_mbps"]].isna().any().any():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Kolom download_mbps atau upload_mbps mengandung nilai non-numerik",
        )

    df["latency_ms"] = df["latency_ms"].fillna(0.0).clip(lower=0.0)
    df["packet_loss_pct"] = df["packet_loss_pct"].fillna(0.0).clip(lower=0.0, upper=100.0)
    df["download_mbps"] = df["download_mbps"].clip(lower=0.0)
    df["upload_mbps"] = df["upload_mbps"].clip(lower=0.0)
    df["device_ip"] = df["device_ip"].astype(str).str.strip()

    devices = list(db.scalars(select(Device)))
    device_by_ip = {device.ip_address: device for device in devices}

    unknown_ips = sorted({ip for ip in df["device_ip"].unique() if ip not in device_by_ip})
    valid_df = df[df["device_ip"].isin(device_by_ip.keys())].copy()

    if valid_df.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak ada device_ip pada CSV yang cocok dengan perangkat terdaftar",
        )

    db.execute(update(SimulationDataset).values(is_active=False))
    dataset = SimulationDataset(
        filename=filename,
        cluster_name=cluster_name,
        row_count=int(len(valid_df)),
        file_size_bytes=len(raw_bytes),
        is_active=True,
        uploaded_by=uploaded_by,
    )
    db.add(dataset)
    db.flush()

    metrics_to_insert: list[TrafficMetric] = []
    for row in valid_df.itertuples(index=False):
        device = device_by_ip[row.device_ip]
        total_mbps = float(row.download_mbps) + float(row.upload_mbps)
        utilization_pct = round(min((total_mbps / device.max_bandwidth_mbps) * 100.0, 100.0), 2)
        recorded_at = row.timestamp.to_pydatetime()
        if recorded_at.tzinfo is None:
            recorded_at = recorded_at.replace(tzinfo=timezone.utc)

        metrics_to_insert.append(
            TrafficMetric(
                dataset_id=dataset.id,
                device_id=device.id,
                recorded_at=recorded_at,
                download_mbps=round(float(row.download_mbps), 2),
                upload_mbps=round(float(row.upload_mbps), 2),
                latency_ms=round(float(row.latency_ms), 2),
                packet_loss_pct=round(float(row.packet_loss_pct), 2),
                utilization_pct=utilization_pct,
                z_score=0.0,
                is_anomaly=False,
            )
        )

    db.add_all(metrics_to_insert)
    db.flush()

    setting = get_active_settings(db)
    _, anomaly_count = run_anomaly_detection(
        db=db,
        dataset_id=dataset.id,
        z_score_threshold=setting.z_score_threshold,
        utilization_warning_pct=setting.utilization_warning_pct,
        packet_loss_critical_pct=setting.packet_loss_critical_pct,
        device_id=None,
        emit_notifications=True,
    )

    db.commit()
    db.refresh(dataset)
    return dataset, len(metrics_to_insert), anomaly_count, unknown_ips


def run_anomaly_detection(
    db: Session,
    dataset_id: int,
    z_score_threshold: float,
    utilization_warning_pct: float,
    packet_loss_critical_pct: float,
    device_id: int | None = None,
    emit_notifications: bool = True,
) -> tuple[int, int]:
    stmt = select(TrafficMetric).where(TrafficMetric.dataset_id == dataset_id)
    if device_id is not None:
        stmt = stmt.where(TrafficMetric.device_id == device_id)
    metrics = list(db.scalars(stmt.order_by(TrafficMetric.recorded_at.asc())))

    if not metrics:
        return 0, 0

    delete_stmt = delete(Anomaly).where(Anomaly.dataset_id == dataset_id)
    if device_id is not None:
        delete_stmt = delete_stmt.where(Anomaly.device_id == device_id)
    db.execute(delete_stmt)
    db.flush()

    by_device: dict[int, list[TrafficMetric]] = {}
    for metric in metrics:
        by_device.setdefault(metric.device_id, []).append(metric)

    counter = next_anomaly_number(db)
    created_anomalies: list[Anomaly] = []
    notifications_to_add: list[Notification] = []

    for dev_id, dev_metrics in by_device.items():
        device = db.get(Device, dev_id)
        if device is None:
            continue

        totals = np.array([m.download_mbps + m.upload_mbps for m in dev_metrics], dtype=float)
        mean_val = float(np.mean(totals))
        std_val = float(np.std(totals))
        bw_threshold = mean_val + z_score_threshold * std_val

        device_has_anomaly = False
        device_has_critical_loss = False

        for metric, total_bw in zip(dev_metrics, totals):
            z_val = float((total_bw - mean_val) / std_val) if std_val > 1e-9 else 0.0
            metric.z_score = round(z_val, 3)

            anomaly_type: AnomalyType | None = None
            observed = float(total_bw)
            threshold = round(bw_threshold, 2)

            if z_val > z_score_threshold:
                anomaly_type = AnomalyType.BANDWIDTH_SPIKE
            elif metric.packet_loss_pct > packet_loss_critical_pct:
                anomaly_type = AnomalyType.PACKET_LOSS_HIGH
                observed = metric.packet_loss_pct
                threshold = packet_loss_critical_pct
                device_has_critical_loss = True
            elif metric.utilization_pct > utilization_warning_pct:
                anomaly_type = AnomalyType.UTILIZATION_HIGH
                observed = metric.utilization_pct
                threshold = utilization_warning_pct

            if anomaly_type is not None:
                metric.is_anomaly = True
                device_has_anomaly = True
                code = f"ANM-{counter:04d}"
                counter += 1
                anomaly = Anomaly(
                    code=code,
                    dataset_id=dataset_id,
                    device_id=dev_id,
                    traffic_metric_id=metric.id,
                    anomaly_type=anomaly_type,
                    observed_value=round(observed, 2),
                    threshold_value=round(threshold, 2),
                    z_score=round(z_val, 3),
                    detected_at=metric.recorded_at,
                    is_converted_to_incident=False,
                )
                created_anomalies.append(anomaly)
            else:
                metric.is_anomaly = False

        latest = dev_metrics[-1]
        device.current_bandwidth_mbps = round(latest.download_mbps + latest.upload_mbps, 2)
        device.current_utilization_pct = round(latest.utilization_pct, 2)
        device.latency_ms = round(latest.latency_ms, 2)
        device.packet_loss_pct = round(latest.packet_loss_pct, 2)
        device.last_updated_at = datetime.now(timezone.utc)

        if device_has_critical_loss and latest.packet_loss_pct >= 20.0:
            device.status = DeviceStatus.TERPUTUS
        elif device_has_anomaly or latest.utilization_pct >= utilization_warning_pct:
            device.status = DeviceStatus.PERINGATAN
        else:
            device.status = DeviceStatus.AKTIF

        if emit_notifications and device_has_anomaly:
            dev_anomalies = [a for a in created_anomalies if a.device_id == dev_id]
            peak_anomaly = max(dev_anomalies, key=lambda item: item.z_score)
            notif_type = (
                NotificationType.PACKET_LOSS_HIGH
                if peak_anomaly.anomaly_type == AnomalyType.PACKET_LOSS_HIGH
                else NotificationType.BANDWIDTH_SPIKE
            )
            notifications_to_add.append(
                Notification(
                    device_id=dev_id,
                    notification_type=notif_type,
                    title=f"Anomali Terdeteksi pada {device.name}",
                    message=(
                        f"{len(dev_anomalies)} titik anomali terdeteksi pada {device.name} "
                        f"({device.ip_address}), puncak Z-Score {peak_anomaly.z_score:.2f}."
                    ),
                )
            )

    db.add_all(created_anomalies)
    if notifications_to_add:
        db.add_all(notifications_to_add)
    db.flush()

    return len(metrics), len(created_anomalies)
