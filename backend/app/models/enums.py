import enum


class UserRole(str, enum.Enum):
    ADMIN = "ADMIN"
    OPERATOR = "OPERATOR"


class DeviceType(str, enum.Enum):
    ROUTER = "ROUTER"
    SWITCH = "SWITCH"
    SERVER = "SERVER"
    ACCESS_POINT = "ACCESS_POINT"


class DeviceStatus(str, enum.Enum):
    AKTIF = "AKTIF"
    PERINGATAN = "PERINGATAN"
    TERPUTUS = "TERPUTUS"


class AnomalyType(str, enum.Enum):
    BANDWIDTH_SPIKE = "BANDWIDTH_SPIKE"
    PACKET_LOSS_HIGH = "PACKET_LOSS_HIGH"
    UTILIZATION_HIGH = "UTILIZATION_HIGH"
    LATENCY_HIGH = "LATENCY_HIGH"


class IncidentSeverity(str, enum.Enum):
    KRITIS = "KRITIS"
    SEDANG = "SEDANG"
    RENDAH = "RENDAH"


class IncidentStatus(str, enum.Enum):
    TERBUKA = "TERBUKA"
    DALAM_PENANGANAN = "DALAM_PENANGANAN"
    SELESAI = "SELESAI"


class NotificationType(str, enum.Enum):
    BANDWIDTH_SPIKE = "BANDWIDTH_SPIKE"
    DEVICE_DOWN = "DEVICE_DOWN"
    PACKET_LOSS_HIGH = "PACKET_LOSS_HIGH"
    INCIDENT_CREATED = "INCIDENT_CREATED"
