from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.database import get_db
from app.models.device import Device
from app.models.enums import DeviceStatus, DeviceType, NotificationType
from app.models.notification import Notification
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.device import (
    DeviceCreate,
    DeviceListResponse,
    DeviceResponse,
    DeviceStatusUpdate,
    DeviceUpdate,
)

router = APIRouter(prefix="/devices", tags=["Devices"])


@router.get("", response_model=DeviceListResponse)
def list_devices(
    search: str | None = Query(default=None),
    device_type: DeviceType | None = Query(default=None),
    device_status: DeviceStatus | None = Query(default=None, alias="status"),
    cluster_name: str | None = Query(default=None),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeviceListResponse:
    stmt = select(Device)
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Device.name.ilike(pattern),
                Device.ip_address.ilike(pattern),
                Device.location.ilike(pattern),
            )
        )
    if device_type:
        stmt = stmt.where(Device.device_type == device_type)
    if device_status:
        stmt = stmt.where(Device.status == device_status)
    if cluster_name:
        stmt = stmt.where(Device.cluster_name == cluster_name)

    devices = list(db.scalars(stmt.order_by(Device.current_utilization_pct.desc(), Device.id.asc())))
    all_devices = list(db.scalars(select(Device)))

    return DeviceListResponse(
        items=[DeviceResponse.model_validate(item) for item in devices],
        total=len(devices),
        aktif_count=sum(1 for item in all_devices if item.status == DeviceStatus.AKTIF),
        peringatan_count=sum(1 for item in all_devices if item.status == DeviceStatus.PERINGATAN),
        terputus_count=sum(1 for item in all_devices if item.status == DeviceStatus.TERPUTUS),
    )


@router.get("/{device_id}", response_model=DeviceResponse)
def get_device(
    device_id: int,
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DeviceResponse:
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat tidak ditemukan",
        )
    return DeviceResponse.model_validate(device)


@router.post("", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
def create_device(
    payload: DeviceCreate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DeviceResponse:
    existing = db.scalar(select(Device).where(Device.ip_address == payload.ip_address))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Alamat IP {payload.ip_address} sudah terdaftar pada perangkat lain",
        )
    device = Device(
        name=payload.name.strip(),
        device_type=payload.device_type,
        ip_address=payload.ip_address,
        location=payload.location.strip(),
        cluster_name=payload.cluster_name.strip(),
        max_bandwidth_mbps=payload.max_bandwidth_mbps,
        status=payload.status,
    )
    db.add(device)
    db.commit()
    db.refresh(device)
    return DeviceResponse.model_validate(device)


@router.put("/{device_id}", response_model=DeviceResponse)
def update_device(
    device_id: int,
    payload: DeviceUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DeviceResponse:
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat tidak ditemukan",
        )
    update_data = payload.model_dump(exclude_unset=True)
    if "ip_address" in update_data and update_data["ip_address"] != device.ip_address:
        duplicate = db.scalar(
            select(Device).where(
                Device.ip_address == update_data["ip_address"],
                Device.id != device_id,
            )
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Alamat IP {update_data['ip_address']} sudah digunakan",
            )

    previous_status = device.status
    for field, value in update_data.items():
        setattr(device, field, value.strip() if isinstance(value, str) else value)
    device.last_updated_at = datetime.now(timezone.utc)

    if device.status == DeviceStatus.TERPUTUS and previous_status != DeviceStatus.TERPUTUS:
        db.add(
            Notification(
                device_id=device.id,
                notification_type=NotificationType.DEVICE_DOWN,
                title=f"Perangkat Terputus: {device.name}",
                message=f"Perangkat {device.name} ({device.ip_address}) berubah status menjadi TERPUTUS.",
            )
        )

    db.commit()
    db.refresh(device)
    return DeviceResponse.model_validate(device)


@router.patch("/{device_id}/status", response_model=DeviceResponse)
def update_device_status(
    device_id: int,
    payload: DeviceStatusUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> DeviceResponse:
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat tidak ditemukan",
        )
    previous_status = device.status
    device.status = payload.status
    device.last_updated_at = datetime.now(timezone.utc)

    if payload.status == DeviceStatus.TERPUTUS and previous_status != DeviceStatus.TERPUTUS:
        db.add(
            Notification(
                device_id=device.id,
                notification_type=NotificationType.DEVICE_DOWN,
                title=f"Perangkat Terputus: {device.name}",
                message=f"Perangkat {device.name} ({device.ip_address}) terdeteksi TERPUTUS.",
            )
        )

    db.commit()
    db.refresh(device)
    return DeviceResponse.model_validate(device)


@router.delete("/{device_id}", response_model=MessageResponse)
def delete_device(
    device_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    device = db.get(Device, device_id)
    if not device:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Perangkat tidak ditemukan",
        )
    db.delete(device)
    db.commit()
    return MessageResponse(message=f"Perangkat {device.name} berhasil dihapus")
