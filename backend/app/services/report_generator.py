import csv
from datetime import datetime, timezone
import io

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.anomaly import Anomaly
from app.models.device import Device
from app.models.enums import IncidentStatus
from app.models.incident import Incident
from app.models.simulation import SimulationDataset, TrafficMetric
from app.schemas.report import (
    DevicePerformanceRow,
    ReportPreviewResponse,
    ReportSummaryStats,
)


def build_report_preview(
    db: Session,
    report_type: str = "FULL",
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    device_ids: list[int] | None = None,
) -> ReportPreviewResponse:
    dev_stmt = select(Device).order_by(Device.name.asc())
    if device_ids:
        dev_stmt = dev_stmt.where(Device.id.in_(device_ids))
    devices = list(db.scalars(dev_stmt))
    target_device_ids = [d.id for d in devices]

    active_dataset = db.scalar(select(SimulationDataset).where(SimulationDataset.is_active.is_(True)))

    metrics: list[TrafficMetric] = []
    if active_dataset and target_device_ids:
        m_stmt = select(TrafficMetric).where(
            TrafficMetric.dataset_id == active_dataset.id,
            TrafficMetric.device_id.in_(target_device_ids),
        )
        if start_date:
            m_stmt = m_stmt.where(TrafficMetric.recorded_at >= start_date)
        if end_date:
            m_stmt = m_stmt.where(TrafficMetric.recorded_at <= end_date)
        metrics = list(db.scalars(m_stmt))

    anomalies: list[Anomaly] = []
    if active_dataset and target_device_ids:
        a_stmt = select(Anomaly).where(
            Anomaly.dataset_id == active_dataset.id,
            Anomaly.device_id.in_(target_device_ids),
        )
        if start_date:
            a_stmt = a_stmt.where(Anomaly.detected_at >= start_date)
        if end_date:
            a_stmt = a_stmt.where(Anomaly.detected_at <= end_date)
        anomalies = list(db.scalars(a_stmt))

    incidents: list[Incident] = []
    if target_device_ids:
        i_stmt = select(Incident).where(Incident.device_id.in_(target_device_ids))
        if start_date:
            i_stmt = i_stmt.where(Incident.created_at >= start_date)
        if end_date:
            i_stmt = i_stmt.where(Incident.created_at <= end_date)
        incidents = list(db.scalars(i_stmt))

    avg_dl = round(sum(m.download_mbps for m in metrics) / len(metrics), 2) if metrics else 0.0
    avg_ul = round(sum(m.upload_mbps for m in metrics) / len(metrics), 2) if metrics else 0.0
    peak_util = round(max((m.utilization_pct for m in metrics), default=0.0), 2)

    resolved_durations: list[float] = []
    for inc in incidents:
        if inc.status == IncidentStatus.SELESAI and inc.resolved_at is not None:
            created = inc.created_at.replace(tzinfo=timezone.utc) if inc.created_at.tzinfo is None else inc.created_at
            resolved = inc.resolved_at.replace(tzinfo=timezone.utc) if inc.resolved_at.tzinfo is None else inc.resolved_at
            hours = max((resolved - created).total_seconds() / 3600.0, 0.0)
            resolved_durations.append(hours)

    mttr_hours = round(sum(resolved_durations) / len(resolved_durations), 2) if resolved_durations else 0.0

    device_rows: list[DevicePerformanceRow] = []
    for dev in devices:
        dev_metrics = [m for m in metrics if m.device_id == dev.id]
        dev_anomalies = [a for a in anomalies if a.device_id == dev.id]
        dev_incidents = [i for i in incidents if i.device_id == dev.id]

        d_dl = round(sum(m.download_mbps for m in dev_metrics) / len(dev_metrics), 2) if dev_metrics else 0.0
        d_ul = round(sum(m.upload_mbps for m in dev_metrics) / len(dev_metrics), 2) if dev_metrics else 0.0
        d_peak = round(max((m.utilization_pct for m in dev_metrics), default=dev.current_utilization_pct), 2)
        d_lat = round(sum(m.latency_ms for m in dev_metrics) / len(dev_metrics), 2) if dev_metrics else dev.latency_ms
        d_loss = round(sum(m.packet_loss_pct for m in dev_metrics) / len(dev_metrics), 2) if dev_metrics else dev.packet_loss_pct

        device_rows.append(
            DevicePerformanceRow(
                device_id=dev.id,
                device_name=dev.name,
                device_type=dev.device_type,
                ip_address=dev.ip_address,
                location=dev.location,
                status=dev.status,
                avg_download_mbps=d_dl,
                avg_upload_mbps=d_ul,
                avg_total_mbps=round(d_dl + d_ul, 2),
                peak_utilization_pct=d_peak,
                avg_latency_ms=d_lat,
                avg_packet_loss_pct=d_loss,
                anomaly_count=len(dev_anomalies),
                incident_count=len(dev_incidents),
            )
        )

    stats = ReportSummaryStats(
        avg_download_mbps=avg_dl,
        avg_upload_mbps=avg_ul,
        peak_utilization_pct=peak_util,
        total_anomalies=len(anomalies),
        total_incidents=len(incidents),
        resolved_incidents=len(resolved_durations),
        mttr_hours=mttr_hours,
    )

    return ReportPreviewResponse(
        generated_at=datetime.now(timezone.utc),
        report_type=report_type,
        start_date=start_date,
        end_date=end_date,
        stats=stats,
        device_rows=device_rows,
    )


def render_report_csv(report: ReportPreviewResponse) -> bytes:
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "Perangkat",
            "Tipe",
            "Alamat IP",
            "Lokasi",
            "Status",
            "Rata-rata Download (Mbps)",
            "Rata-rata Upload (Mbps)",
            "Total Rata-rata (Mbps)",
            "Puncak Utilisasi (%)",
            "Rata-rata Latensi (ms)",
            "Rata-rata Packet Loss (%)",
            "Jumlah Anomali",
            "Jumlah Insiden",
        ]
    )
    for row in report.device_rows:
        writer.writerow(
            [
                row.device_name,
                row.device_type.value,
                row.ip_address,
                row.location,
                row.status.value,
                row.avg_download_mbps,
                row.avg_upload_mbps,
                row.avg_total_mbps,
                row.peak_utilization_pct,
                row.avg_latency_ms,
                row.avg_packet_loss_pct,
                row.anomaly_count,
                row.incident_count,
            ]
        )
    return buffer.getvalue().encode("utf-8")


def render_report_pdf(report: ReportPreviewResponse) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=landscape(A4),
        leftMargin=28,
        rightMargin=28,
        topMargin=28,
        bottomMargin=28,
    )
    styles = getSampleStyleSheet()
    elements = [
        Paragraph("NetGuard Monitor - Laporan Performa Infrastruktur Jaringan", styles["Title"]),
        Paragraph(
            f"Jenis Laporan: {report.report_type} | Dibuat: {report.generated_at.strftime('%Y-%m-%d %H:%M UTC')}",
            styles["Normal"],
        ),
        Spacer(1, 12),
        Paragraph(
            (
                f"Rata-rata Download: {report.stats.avg_download_mbps} Mbps | "
                f"Rata-rata Upload: {report.stats.avg_upload_mbps} Mbps | "
                f"Puncak Utilisasi: {report.stats.peak_utilization_pct}% | "
                f"Total Anomali: {report.stats.total_anomalies} | "
                f"Total Insiden: {report.stats.total_incidents} | "
                f"MTTR: {report.stats.mttr_hours} jam"
            ),
            styles["Heading4"],
        ),
        Spacer(1, 12),
    ]

    table_data = [
        [
            "Perangkat",
            "Tipe",
            "IP",
            "Status",
            "Avg DL (Mbps)",
            "Avg UL (Mbps)",
            "Peak Util (%)",
            "Latensi (ms)",
            "Loss (%)",
            "Anomali",
            "Insiden",
        ]
    ]
    for row in report.device_rows:
        table_data.append(
            [
                row.device_name,
                row.device_type.value,
                row.ip_address,
                row.status.value,
                f"{row.avg_download_mbps:.2f}",
                f"{row.avg_upload_mbps:.2f}",
                f"{row.peak_utilization_pct:.1f}%",
                f"{row.avg_latency_ms:.1f}",
                f"{row.avg_packet_loss_pct:.2f}%",
                str(row.anomaly_count),
                str(row.incident_count),
            ]
        )

    table = Table(table_data, repeatRows=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1B212C")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.whitesmoke),
                ("ALIGN", (4, 0), (-1, -1), "RIGHT"),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 8),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
            ]
        )
    )
    elements.append(table)
    doc.build(elements)
    return buffer.getvalue()
