from datetime import datetime, timedelta, timezone
import math

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.core.security import hash_password
from app.models.device import Device
from app.models.enums import (
    DeviceStatus,
    DeviceType,
    IncidentSeverity,
    IncidentStatus,
    UserRole,
)
from app.models.incident import Incident, IncidentHistory
from app.models.setting import SystemSetting
from app.models.simulation import SimulationDataset, TrafficMetric
from app.models.user import User
from app.services.anomaly_detector import run_anomaly_detection


def seed_database(db: Session) -> None:
    existing_admin = db.scalar(select(User).where(User.username == "admin_noc"))
    if existing_admin is not None:
        return

    admin = User(
        username="admin_noc",
        full_name="Administrator Jaringan",
        email="admin.noc@netguard.sim",
        password_hash=hash_password("admin123"),
        role=UserRole.ADMIN,
        is_active=True,
    )
    operator = User(
        username="operator_noc",
        full_name="Operator Monitoring",
        email="operator.noc@netguard.sim",
        password_hash=hash_password("operator123"),
        role=UserRole.OPERATOR,
        is_active=True,
    )
    db.add_all([admin, operator])
    db.flush()

    setting = SystemSetting(
        z_score_threshold=2.5,
        utilization_warning_pct=85.0,
        packet_loss_critical_pct=5.0,
        updated_by=admin.id,
    )
    db.add(setting)

    devices = [
        Device(
            name="Core-Router-01",
            device_type=DeviceType.ROUTER,
            ip_address="10.10.1.1",
            location="Rak A1 - Data Center Pusat",
            cluster_name="Lab-Net-UNHAS",
            max_bandwidth_mbps=1000.0,
            status=DeviceStatus.PERINGATAN,
        ),
        Device(
            name="Dist-Switch-LabA",
            device_type=DeviceType.SWITCH,
            ip_address="10.10.2.14",
            location="Ruang Lab Jaringan A",
            cluster_name="Lab-Net-UNHAS",
            max_bandwidth_mbps=500.0,
            status=DeviceStatus.AKTIF,
        ),
        Device(
            name="Server-DB-Akademik",
            device_type=DeviceType.SERVER,
            ip_address="10.10.5.10",
            location="Rak B2 - Ruang Server",
            cluster_name="Lab-Net-UNHAS",
            max_bandwidth_mbps=500.0,
            status=DeviceStatus.PERINGATAN,
        ),
        Device(
            name="Dist-Switch-LabB",
            device_type=DeviceType.SWITCH,
            ip_address="10.10.2.15",
            location="Ruang Lab Jaringan B",
            cluster_name="Lab-Net-UNHAS",
            max_bandwidth_mbps=500.0,
            status=DeviceStatus.AKTIF,
        ),
        Device(
            name="AP-Gedung-Teknik",
            device_type=DeviceType.ACCESS_POINT,
            ip_address="10.10.8.21",
            location="Lantai 2 - Gedung Teknik",
            cluster_name="Lab-Net-UNHAS",
            max_bandwidth_mbps=300.0,
            status=DeviceStatus.AKTIF,
        ),
        Device(
            name="Core-Router-02",
            device_type=DeviceType.ROUTER,
            ip_address="10.20.1.1",
            location="Rak C1 - Core Campus",
            cluster_name="Core-Campus-Sim",
            max_bandwidth_mbps=1000.0,
            status=DeviceStatus.AKTIF,
        ),
        Device(
            name="AP-Perpustakaan",
            device_type=DeviceType.ACCESS_POINT,
            ip_address="10.20.8.12",
            location="Gedung Perpustakaan Pusat",
            cluster_name="Core-Campus-Sim",
            max_bandwidth_mbps=300.0,
            status=DeviceStatus.TERPUTUS,
        ),
    ]
    db.add_all(devices)
    db.flush()

    dataset = SimulationDataset(
        filename="sim_trafik_okt2026.csv",
        cluster_name="Lab-Net-UNHAS",
        row_count=len(devices) * 24,
        file_size_bytes=28640,
        is_active=True,
        uploaded_by=admin.id,
    )
    db.add(dataset)
    db.flush()

    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    metrics: list[TrafficMetric] = []
    base_profiles = [
        (210.0, 65.0, 12.0, 0.1),
        (145.0, 48.0, 9.5, 0.0),
        (125.0, 42.0, 18.0, 0.2),
        (110.0, 35.0, 10.2, 0.1),
        (75.0, 24.0, 14.0, 0.1),
        (190.0, 58.0, 11.0, 0.1),
        (45.0, 15.0, 16.0, 0.3),
    ]

    for idx, dev in enumerate(devices):
        base_dl, base_ul, base_lat, base_loss = base_profiles[idx]
        for hour in range(24):
            ts = now - timedelta(hours=23 - hour)
            wave = math.sin((hour / 24.0) * math.pi * 2.0) * 18.0
            dl = max(base_dl + wave, 10.0)
            ul = max(base_ul + wave * 0.35, 5.0)
            lat = base_lat + abs(wave) * 0.15
            loss = base_loss

            if dev.name == "Core-Router-01" and hour == 20:
                dl = 690.0
                ul = 215.0
                lat = 52.0
                loss = 1.6
            elif dev.name == "Server-DB-Akademik" and hour == 21:
                dl = 365.0
                ul = 98.0
                lat = 84.5
                loss = 6.4
            elif dev.name == "AP-Perpustakaan" and hour == 23:
                dl = 4.0
                ul = 1.0
                lat = 240.0
                loss = 28.0

            util = round(min(((dl + ul) / dev.max_bandwidth_mbps) * 100.0, 100.0), 2)
            metrics.append(
                TrafficMetric(
                    dataset_id=dataset.id,
                    device_id=dev.id,
                    recorded_at=ts,
                    download_mbps=round(dl, 2),
                    upload_mbps=round(ul, 2),
                    latency_ms=round(lat, 2),
                    packet_loss_pct=round(loss, 2),
                    utilization_pct=util,
                )
            )

    db.add_all(metrics)
    db.flush()

    run_anomaly_detection(
        db=db,
        dataset_id=dataset.id,
        z_score_threshold=setting.z_score_threshold,
        utilization_warning_pct=setting.utilization_warning_pct,
        packet_loss_critical_pct=setting.packet_loss_critical_pct,
        emit_notifications=True,
    )

    sample_incidents = [
        Incident(
            ticket_code="INC-001",
            device_id=devices[0].id,
            title="Lonjakan Bandwidth pada Core-Router-01",
            description="Utilisasi melebihi 85% dengan Z-Score tinggi pada jam sibuk simulasi.",
            severity=IncidentSeverity.KRITIS,
            status=IncidentStatus.TERBUKA,
            reported_by=admin.id,
            assigned_to=operator.id,
        ),
        Incident(
            ticket_code="INC-002",
            device_id=devices[2].id,
            title="Latensi dan Packet Loss Tinggi pada Server-DB-Akademik",
            description="Latensi mencapai 84.5 ms dengan packet loss di atas ambang 5%.",
            severity=IncidentSeverity.SEDANG,
            status=IncidentStatus.DALAM_PENANGANAN,
            reported_by=operator.id,
            assigned_to=admin.id,
        ),
        Incident(
            ticket_code="INC-003",
            device_id=devices[3].id,
            title="Fluktuasi Trafik Dist-Switch-LabB",
            description="Terjadi lonjakan singkat akibat uji beban laboratorium.",
            severity=IncidentSeverity.RENDAH,
            status=IncidentStatus.SELESAI,
            reported_by=operator.id,
            assigned_to=operator.id,
            resolution_notes="Trafik kembali normal setelah penjadwalan ulang backup.",
            resolved_at=now - timedelta(hours=3),
        ),
    ]
    db.add_all(sample_incidents)
    db.flush()

    for inc in sample_incidents:
        db.add(
            IncidentHistory(
                incident_id=inc.id,
                from_status=None,
                to_status=IncidentStatus.TERBUKA,
                note="Tiket gangguan dibuat",
                changed_by=inc.reported_by,
            )
        )
        if inc.status != IncidentStatus.TERBUKA:
            db.add(
                IncidentHistory(
                    incident_id=inc.id,
                    from_status=IncidentStatus.TERBUKA,
                    to_status=inc.status,
                    note=inc.resolution_notes or "Status diperbarui oleh tim NOC",
                    changed_by=inc.assigned_to,
                )
            )

    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed_database(session)
    print("Database seeding completed.")
