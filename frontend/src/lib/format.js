export function formatMbps(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "0.00";
  }
  return Number(value).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

export function formatTimeShort(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  return date.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDateTime(isoString) {
  if (!isoString) return "-";
  const date = new Date(isoString);
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(isoString) {
  if (!isoString) return "-";
  const diffSec = Math.max(
    0,
    Math.floor((Date.now() - new Date(isoString).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} hari lalu`;
}

export function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DEVICE_TYPE_LABELS = {
  ROUTER: "Router",
  SWITCH: "Switch",
  SERVER: "Server",
  ACCESS_POINT: "Access Point",
};

export const ANOMALY_TYPE_LABELS = {
  BANDWIDTH_SPIKE: "Bandwidth Spike",
  PACKET_LOSS_HIGH: "Packet Loss Tinggi",
  UTILIZATION_HIGH: "Utilisasi Tinggi",
  LATENCY_HIGH: "Latensi Tinggi",
};

export const INCIDENT_STATUS_LABELS = {
  TERBUKA: "Terbuka",
  DALAM_PENANGANAN: "Dalam Penanganan",
  SELESAI: "Selesai",
};
