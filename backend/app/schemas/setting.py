from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SystemSettingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    z_score_threshold: float
    utilization_warning_pct: float
    packet_loss_critical_pct: float
    updated_by: int | None
    updated_at: datetime


class SystemSettingUpdate(BaseModel):
    z_score_threshold: float = Field(..., ge=1.0, le=5.0)
    utilization_warning_pct: float = Field(..., gt=0.0, le=100.0)
    packet_loss_critical_pct: float = Field(..., ge=0.0, le=100.0)
