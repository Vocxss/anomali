from datetime import datetime
from sqlalchemy import DateTime, Float, ForeignKey, Integer, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SystemSetting(Base):
    __tablename__ = "system_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    z_score_threshold: Mapped[float] = mapped_column(Float, nullable=False, default=2.5)
    utilization_warning_pct: Mapped[float] = mapped_column(Float, nullable=False, default=85.0)
    packet_loss_critical_pct: Mapped[float] = mapped_column(Float, nullable=False, default=5.0)
    updated_by: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )
