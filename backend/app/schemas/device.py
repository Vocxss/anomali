from datetime import datetime
import ipaddress
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import DeviceStatus, DeviceType


class DeviceBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    device_type: DeviceType
    ip_address: str = Field(..., min_length=3, max_length=45)
    location: str = Field(..., min_length=2, max_length=150)
    cluster_name: str = Field(default="Lab-Net-UNHAS", min_length=2, max_length=80)
    max_bandwidth_mbps: float = Field(..., gt=0)

    @field_validator("ip_address")
    @classmethod
    def validate_ip_address(cls, value: str) -> str:
        cleaned = value.strip()
        ipaddress.ip_address(cleaned)
        return cleaned


class DeviceCreate(DeviceBase):
    status: DeviceStatus = DeviceStatus.AKTIF


class DeviceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    device_type: DeviceType | None = None
    ip_address: str | None = Field(default=None, min_length=3, max_length=45)
    location: str | None = Field(default=None, min_length=2, max_length=150)
    cluster_name: str | None = Field(default=None, min_length=2, max_length=80)
    max_bandwidth_mbps: float | None = Field(default=None, gt=0)
    status: DeviceStatus | None = None

    @field_validator("ip_address")
    @classmethod
    def validate_ip_address(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        ipaddress.ip_address(cleaned)
        return cleaned


class DeviceStatusUpdate(BaseModel):
    status: DeviceStatus


class DeviceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    device_type: DeviceType
    ip_address: str
    location: str
    cluster_name: str
    max_bandwidth_mbps: float
    status: DeviceStatus
    current_bandwidth_mbps: float
    current_utilization_pct: float
    latency_ms: float
    packet_loss_pct: float
    last_updated_at: datetime
    created_at: datetime
    updated_at: datetime


class DeviceListResponse(BaseModel):
    items: list[DeviceResponse]
    total: int
    aktif_count: int
    peringatan_count: int
    terputus_count: int
