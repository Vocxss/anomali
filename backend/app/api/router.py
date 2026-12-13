from fastapi import APIRouter

from app.api.routes import (
    analytics,
    auth,
    dashboard,
    devices,
    incidents,
    notifications,
    reports,
    settings,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(devices.router)
api_router.include_router(analytics.router)
api_router.include_router(incidents.router)
api_router.include_router(notifications.router)
api_router.include_router(reports.router)
api_router.include_router(settings.router)
