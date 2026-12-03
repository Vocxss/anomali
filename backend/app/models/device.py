from datetime import datetime
from sqlalchemy import DateTime, Enum, Float, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import DeviceStatus, DeviceType


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    device_type: Mapped[DeviceType] = mapped_column(
        Enum(DeviceType, name="device_type_enum"),
        nullable=False,
    )
    ip_address: Mapped[str] = mapped_column(String(45), unique=True, nullable=False, index=True)
    location: Mapped[str] = mapped_column(String(150), nullable=False)
    cluster_name: Mapped[str] = mapped_column(String(80), nullable=False, default="Lab-Net-UNHAS")
    max_bandwidth_mbps: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[DeviceStatus] = mapped_column(
        Enum(DeviceStatus, name="device_status_enum"),
        nullable=False,
        default=DeviceStatus.AKTIF,
        index=True,
    )
    current_bandwidth_mbps: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    current_utilization_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    latency_ms: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    packet_loss_pct: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    last_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    traffic_metrics = relationship(
        "TrafficMetric",
        back_populates="device",
        cascade="all, delete-orphan",
    )
    anomalies = relationship(
        "Anomaly",
        back_populates="device",
        cascade="all, delete-orphan",
    )
    incidents = relationship(
        "Incident",
        back_populates="device",
        cascade="all, delete-orphan",
    )
