from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.notification import Notification
from app.models.user import User
from app.schemas.auth import MessageResponse
from app.schemas.notification import NotificationListResponse, NotificationResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=NotificationListResponse)
def list_notifications(
    limit: int = Query(default=20, ge=1, le=100),
    unread_only: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationListResponse:
    base_filter = or_(Notification.user_id.is_(None), Notification.user_id == current_user.id)
    stmt = select(Notification).where(base_filter)
    if unread_only:
        stmt = stmt.where(Notification.is_read.is_(False))

    items = list(db.scalars(stmt.order_by(Notification.created_at.desc()).limit(limit)))
    unread_items = list(
        db.scalars(
            select(Notification).where(base_filter, Notification.is_read.is_(False))
        )
    )
    return NotificationListResponse(
        items=[NotificationResponse.model_validate(item) for item in items],
        unread_count=len(unread_items),
    )


@router.patch("/read-all", response_model=MessageResponse)
def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    db.execute(
        update(Notification)
        .where(
            or_(Notification.user_id.is_(None), Notification.user_id == current_user.id),
            Notification.is_read.is_(False),
        )
        .values(is_read=True)
    )
    db.commit()
    return MessageResponse(message="Semua notifikasi ditandai telah dibaca")


@router.patch("/{notification_id}/read", response_model=NotificationResponse)
def mark_as_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    notif = db.get(Notification, notification_id)
    if not notif or (notif.user_id is not None and notif.user_id != current_user.id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notifikasi tidak ditemukan",
        )
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationResponse.model_validate(notif)
