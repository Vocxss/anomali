from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin
from app.core.database import get_db
from app.models.setting import SystemSetting
from app.models.user import User
from app.schemas.setting import SystemSettingResponse, SystemSettingUpdate

router = APIRouter(prefix="/settings", tags=["Settings"])


def get_or_create_settings(db: Session) -> SystemSetting:
    setting = db.scalar(select(SystemSetting).order_by(SystemSetting.id.asc()))
    if setting is None:
        setting = SystemSetting(
            z_score_threshold=2.5,
            utilization_warning_pct=85.0,
            packet_loss_critical_pct=5.0,
        )
        db.add(setting)
        db.commit()
        db.refresh(setting)
    return setting


@router.get("", response_model=SystemSettingResponse)
def get_settings(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SystemSettingResponse:
    setting = get_or_create_settings(db)
    return SystemSettingResponse.model_validate(setting)


@router.put("", response_model=SystemSettingResponse)
def update_settings(
    payload: SystemSettingUpdate,
    admin_user: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SystemSettingResponse:
    setting = get_or_create_settings(db)
    setting.z_score_threshold = payload.z_score_threshold
    setting.utilization_warning_pct = payload.utilization_warning_pct
    setting.packet_loss_critical_pct = payload.packet_loss_critical_pct
    setting.updated_by = admin_user.id
    db.commit()
    db.refresh(setting)
    return SystemSettingResponse.model_validate(setting)
