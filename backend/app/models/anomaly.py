from datetime import datetime
from sqlalchemy import Boolean, DateTime, Enum, Float, ForeignKey, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.enums import AnomalyType


class Anomaly(Base):
    __tablename__ = "anomalies"
    __table_args__ = (
        Index("ix_anomalies_device_detected_at", "device_id", "detected_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    dataset_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("simulation_datasets.id", ondelete="CASCADE"),
        nullable=False,
    )
    device_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("devices.id", ondelete="CASCADE"),
        nullable=False,
    )
    traffic_metric_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("traffic_metrics.id", ondelete="SET NULL"),
        nullable=True,
    )
    anomaly_type: Mapped[AnomalyType] = mapped_column(
        Enum(AnomalyType, name="anomaly_type_enum"),
        nullable=False,
    )
    observed_value: Mapped[float] = mapped_column(Float, nullable=False)
    threshold_value: Mapped[float] = mapped_column(Float, nullable=False)
    z_score: Mapped[float] = mapped_column(Float, nullable=False)
    detected_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        index=True,
    )
    is_converted_to_incident: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    dataset = relationship("SimulationDataset", back_populates="anomalies")
    device = relationship("Device", back_populates="anomalies")
